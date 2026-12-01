"""Public & Customer API routes: health, config, PDF validation, My Jobs, PIN lookup, and sanitized Live Queue."""

from __future__ import annotations

import asyncio
import time
from collections import defaultdict
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

from ..core.pdf_builder import build_printable_pdf
from ..core.pdf_validator import PdfValidationError, validate_pdf_bytes
from ..db.repository import PrintonomiRepository, RepoError
from .deps import (
    get_config,
    get_optional_user,
    get_repo,
    get_ws_hub,
    require_authenticated_user,
)
from .ws import LiveConnectionHub

router = APIRouter(prefix="/api", tags=["public"])

# Simple per-IP PIN lookup rate limiter (10 failed lookups / 60s)
_PIN_LOOKUP_FAILS: dict[str, list[float]] = defaultdict(list)
_PIN_LOOKUP_WINDOW_S = 60.0
_PIN_LOOKUP_LIMIT = 10


def _check_pin_lookup_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    recent = [t for t in _PIN_LOOKUP_FAILS[client_ip] if now - t < _PIN_LOOKUP_WINDOW_S]
    _PIN_LOOKUP_FAILS[client_ip] = recent
    if len(recent) >= _PIN_LOOKUP_LIMIT:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "RATE_LIMITED",
                "message": "Too many PIN lookup attempts. Please wait 60 seconds.",
            },
        )


class StagePreviewBody(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    total_pdf_pages: int = Field(..., ge=1, le=1000)
    bw_pages: list[int] = Field(default_factory=list)
    color_pages: list[int] = Field(default_factory=list)
    copies: int = Field(1, ge=1, le=99)
    payment_method: Literal["cashless", "coins"] = "coins"
    ewallet_provider: str | None = None
    mark_paid: bool = False


class JobActionBody(BaseModel):
    action: Literal["cancel", "mark_received", "report_defect"]
    note: str | None = Field(default=None, max_length=500)


@router.get("/health")
def health(request: Request, repo: PrintonomiRepository = Depends(get_repo)):
    config = get_config(request)
    return repo.get_health_and_runtime(config.env)


@router.get("/config")
def get_public_config(repo: PrintonomiRepository = Depends(get_repo)):
    return repo.get_settings()


@router.post("/jobs/validate-pdf")
async def validate_pdf_endpoint(
    file: UploadFile = File(...),
    repo: PrintonomiRepository = Depends(get_repo),
):
    settings = repo.get_settings()
    content = await file.read()
    try:
        info = validate_pdf_bytes(
            filename=file.filename or "document.pdf",
            content=content,
            max_upload_mb=int(settings["max_upload_mb"]),
        )
    except PdfValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "INVALID_PDF", "message": str(exc)},
        ) from exc

    return {
        "valid": True,
        "filename": info.filename,
        "size_bytes": info.size_bytes,
        "total_pages": info.total_pages,
    }


@router.post("/jobs/stage-preview", status_code=201)
async def stage_preview(
    body: StagePreviewBody,
    user=Depends(get_optional_user),
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    try:
        job = repo.create_staged_job(
            user=user,
            filename=body.filename,
            total_pdf_pages=body.total_pdf_pages,
            bw_pages=body.bw_pages,
            color_pages=body.color_pages,
            copies=body.copies,
            payment_method=body.payment_method,
            mark_paid=body.mark_paid,
        )
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    if body.mark_paid:
        await hub.broadcast("queue_updated", repo.get_public_queue())
    return job


async def _watch_cups_job(
    *,
    job_id: str,
    cups_request_id: str,
    staged_path: Path,
    hardware,
    repo: PrintonomiRepository,
    hub: LiveConnectionHub,
) -> None:
    """Poll CUPS until completion, then mark Ready for Pick-Up and purge staged PDF."""
    try:
        for _ in range(200):  # up to ~5 minutes
            await asyncio.sleep(1.5)
            active = await asyncio.to_thread(hardware.is_cups_job_active, cups_request_id)
            if not active:
                break
        repo.complete_printed_job(job_id)
        await hub.broadcast("queue_updated", repo.get_public_queue())
    except Exception as exc:
        repo.fail_printed_job(job_id, f"CUPS monitor error: {exc}")
        await hub.broadcast("queue_updated", repo.get_public_queue())
    finally:
        try:
            staged_path.unlink(missing_ok=True)
        except Exception:
            pass


@router.post("/jobs/{job_id}/dispatch-print")
async def dispatch_print(
    job_id: str,
    request: Request,
    file: UploadFile = File(...),
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    config = get_config(request)
    settings = repo.get_settings()
    try:
        job_info = repo.get_job_for_dispatch(job_id)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    content = await file.read()
    try:
        validate_pdf_bytes(
            filename=file.filename or "document.pdf",
            content=content,
            max_upload_mb=int(settings["max_upload_mb"]),
        )
    except PdfValidationError as exc:
        raise HTTPException(status_code=422, detail={"code": "INVALID_PDF", "message": str(exc)}) from exc

    selected_pages = sorted(set(job_info["bw_pages"] + job_info["color_pages"]))
    staged_path = config.staging_dir / f"{job_id}.pdf"
    try:
        build_printable_pdf(
            raw_pdf_bytes=content,
            selected_pages=selected_pages,
            output_path=staged_path,
        )
    except Exception as exc:
        staged_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=422,
            detail={"code": "PDF_BUILD_ERROR", "message": f"Failed to prepare printable pages: {exc}"},
        ) from exc

    hardware = request.app.state.hardware
    mono_only = len(job_info["color_pages"]) == 0
    result = await asyncio.to_thread(
        hardware.submit_pdf,
        job_id=job_id,
        queue_id=job_info["queue_id"],
        pdf_path=staged_path,
        copies=job_info["copies"],
        mono_only=mono_only,
    )

    if not result.accepted:
        staged_path.unlink(missing_ok=True)
        repo.fail_printed_job(job_id, result.message or "Printer rejected job.")
        await hub.broadcast("queue_updated", repo.get_public_queue())
        raise HTTPException(
            status_code=503,
            detail={"code": "PRINTER_ERROR", "message": result.message or "CUPS print failed."},
        )

    if config.printer_backend != "cups":
        # Simulator mode: remove temporary PDF immediately
        staged_path.unlink(missing_ok=True)
        return {
            "dispatched": True,
            "backend": "sim",
            "cups_request_id": result.cups_request_id,
            "message": result.message,
        }

    asyncio.create_task(
        _watch_cups_job(
            job_id=job_id,
            cups_request_id=result.cups_request_id or "",
            staged_path=staged_path,
            hardware=hardware,
            repo=repo,
            hub=hub,
        )
    )
    return {
        "dispatched": True,
        "backend": "cups",
        "cups_request_id": result.cups_request_id,
        "message": result.message,
    }


@router.post("/jobs/{job_pin}/start-coin-window")
async def start_coin_window(
    job_pin: str,
    repo: PrintonomiRepository = Depends(get_repo),
):
    try:
        return repo.start_walkin_coin_window(job_pin)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc


@router.get("/jobs/mine")
def get_my_jobs(
    user=Depends(require_authenticated_user),
    repo: PrintonomiRepository = Depends(get_repo),
):
    return repo.get_my_jobs(user["id"])


@router.get("/jobs/by-pin/{job_pin}")
def get_job_by_pin(
    job_pin: str,
    request: Request,
    repo: PrintonomiRepository = Depends(get_repo),
):
    client_ip = request.client.host if request.client else "unknown"
    _check_pin_lookup_rate_limit(client_ip)
    try:
        return repo.get_job_by_pin(job_pin)
    except RepoError as exc:
        if exc.status_code in (400, 404):
            _PIN_LOOKUP_FAILS[client_ip].append(time.monotonic())
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc


@router.post("/jobs/{job_pin}/action")
async def job_action(
    job_pin: str,
    body: JobActionBody,
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    try:
        updated = repo.perform_job_action(job_pin, body.action, body.note)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    await hub.broadcast("queue_updated", repo.get_public_queue())
    return updated


@router.get("/queue/public")
def public_queue(repo: PrintonomiRepository = Depends(get_repo)):
    return repo.get_public_queue()
