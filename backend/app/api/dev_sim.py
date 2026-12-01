"""Development-only hardware & queue simulator endpoints (/api/dev/simulate)."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from ..db.repository import PrintonomiRepository, RepoError
from ..hardware.simulator import SimHardwareAdapter
from .deps import get_config, get_repo, get_ws_hub
from .ws import LiveConnectionHub

router = APIRouter(prefix="/api/dev", tags=["dev"])


class SimulateBody(BaseModel):
    action: Literal[
        "insert_coin",
        "advance_print_sheet",
        "set_machine_status",
        "seed_demo_queue",
        "reset_demo",
    ]
    coin_value: int = 5
    sheets: int = 1
    machine_status: str = "online_ready"
    status_message: str | None = None


@router.post("/simulate")
async def simulate_event(
    body: SimulateBody,
    request: Request,
    repo: PrintonomiRepository = Depends(get_repo),
    hub: LiveConnectionHub = Depends(get_ws_hub),
):
    config = get_config(request)
    if config.env != "development":
        raise HTTPException(
            status_code=403,
            detail={"code": "DEV_ONLY", "message": "Simulator endpoints are disabled in production."},
        )

    hw: SimHardwareAdapter = request.app.state.hardware
    try:
        if body.action == "insert_coin":
            validated_coin = hw.simulate_coin_pulse(body.coin_value)
            res = repo.insert_coin(validated_coin)
            await hub.broadcast("coin_pulse", res)
            await hub.broadcast("queue_updated", repo.get_public_queue())
            return res

        if body.action == "advance_print_sheet":
            res = repo.advance_print_sheet(body.sheets)
            await hub.broadcast("queue_updated", repo.get_public_queue())
            return res

        if body.action == "set_machine_status":
            res = repo.set_machine_status(body.machine_status, body.status_message)
            await hub.broadcast("machine_status_changed", res)
            await hub.broadcast("queue_updated", repo.get_public_queue())
            return res

        if body.action == "seed_demo_queue":
            res = repo.seed_demo_queue()
            await hub.broadcast("queue_updated", repo.get_public_queue())
            return res

        if body.action == "reset_demo":
            res = repo.reset_demo()
            await hub.broadcast("queue_updated", repo.get_public_queue())
            return res
    except (RepoError, ValueError) as exc:
        if isinstance(exc, RepoError):
            raise HTTPException(
                status_code=exc.status_code,
                detail={"code": exc.code, "message": exc.message, **exc.extra},
            ) from exc
        raise HTTPException(status_code=422, detail={"code": "SIM_ERROR", "message": str(exc)}) from exc

    raise HTTPException(status_code=422, detail={"code": "UNKNOWN_ACTION", "message": "Unknown action."})
