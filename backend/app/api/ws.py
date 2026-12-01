"""WebSocket hub broadcasting live queue, pricing, coin pulses, and machine status."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


class LiveConnectionHub:
    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self._connections.discard(websocket)

    async def broadcast(self, event: str, payload: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        message = {"event": event, "payload": payload}
        for ws in list(self._connections):
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self._connections.discard(ws)


@router.websocket("/ws/live")
async def live_ws(websocket: WebSocket) -> None:
    hub: LiveConnectionHub = websocket.app.state.ws_hub
    repo = websocket.app.state.repo
    config = websocket.app.state.config
    await hub.connect(websocket)
    try:
        await websocket.send_json(
            {
                "event": "state_snapshot",
                "payload": {
                    "config": repo.get_settings(),
                    "queue": repo.get_public_queue(),
                    "health": repo.get_health_and_runtime(config.env),
                },
            }
        )
        while True:
            # Keep connection alive; ignore client ping payloads
            await websocket.receive_text()
    except WebSocketDisconnect:
        hub.disconnect(websocket)
    except Exception:
        hub.disconnect(websocket)
