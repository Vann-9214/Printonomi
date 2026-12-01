"""Loopback-only Kiosk POS endpoints (/api/kiosk/*)."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..db.repository import PrintonomiRepository, RepoError
from .deps import get_repo, get_ws_hub
from .ws import LiveConnectionHub

router = APIRouter(prefix="/api/kiosk", tags=["kiosk"])


class VerifyPinBody(BaseModel):
    job_pin: str = Field(..., min_length=1, max_length=20)
    mode: Literal["pay", "manage"] = "pay"


class CoinSessionActionBody(BaseModel):
    target_job_pin: str | None = Field(default=None, max_length=20)


@router.post("/verify-pin")
async def verify_pin(
    body: VerifyPinBody,
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    try:
        result = repo.verify_kiosk_pin(body.job_pin, mode=body.mode)
    except RepoError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, **exc.extra},
        ) from exc

    await hub.broadcast("coin_pulse", result)
    return result


@router.post("/coin-session/{action}")
async def coin_session_action(
    action: Literal["cancel", "apply-excess-credit", "log-excess-refund"],
    body: CoinSessionActionBody | None = None,
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    try:
        result = repo.coin_session_action(
            action=action,
            target_job_pin=body.target_job_pin if body else None,
        )
    except RepoError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": exc.message, **exc.extra},
        ) from exc

    await hub.broadcast("queue_updated", repo.get_public_queue())
    return result
