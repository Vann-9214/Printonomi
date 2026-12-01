"""Role-guarded Operator routes (PUT /api/config, /api/operator/*)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..db.repository import PrintonomiRepository, RepoError
from .deps import get_repo, get_ws_hub, require_operator_user
from .ws import LiveConnectionHub

router = APIRouter(tags=["operator"])


class UpdateConfigBody(BaseModel):
    bw_price_per_page: float | None = Field(default=None, ge=0.5, le=500.0)
    color_price_per_page: float | None = Field(default=None, ge=0.5, le=500.0)
    supports_color: bool | None = None
    max_upload_mb: int | None = Field(default=None, ge=1, le=100)
    pickup_timeout_minutes: int | None = Field(default=None, ge=5, le=240)
    local_wifi_ssid: str | None = Field(default=None, min_length=1, max_length=64)


class ResolveRefundBody(BaseModel):
    job_pin: str = Field(..., min_length=1, max_length=20)


class OperatorStatusBody(BaseModel):
    machine_status: str
    status_message: str | None = Field(default=None, max_length=200)


@router.put("/api/config")
async def update_config(
    body: UpdateConfigBody,
    _operator=Depends(require_operator_user),
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    updates = body.model_dump(exclude_none=True)
    try:
        updated = repo.update_settings(updates)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    await hub.broadcast("config_updated", updated)
    return updated


@router.get("/api/operator/overview")
def operator_overview(
    _operator=Depends(require_operator_user),
    repo: PrintonomiRepository = Depends(get_repo),
):
    return repo.get_operator_overview()


@router.post("/api/operator/refund")
async def resolve_refund(
    body: ResolveRefundBody,
    _operator=Depends(require_operator_user),
    repo: PrintonomiRepository = Depends(get_repo),
):
    try:
        return repo.resolve_refund_by_pin(body.job_pin)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc


@router.post("/api/operator/machine-status")
async def operator_set_status(
    body: OperatorStatusBody,
    _operator=Depends(require_operator_user),
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    try:
        result = repo.set_machine_status(body.machine_status, body.status_message)
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    await hub.broadcast("machine_status_changed", result)
    await hub.broadcast("queue_updated", repo.get_public_queue())
    return result
