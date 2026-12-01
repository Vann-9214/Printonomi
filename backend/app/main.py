"""Printonomi FastAPI entrypoint: loopback guard, captive portal probes, APIs, WS hub, and static SPA mounts."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .api import auth, dev_sim, kiosk, operator, public, ws
from .config import AppConfig, load_config
from .db.database import DatabaseManager
from .db.repository import PrintonomiRepository
from .hardware.cups_adapter import CupsHardwareAdapter
from .hardware.simulator import SimHardwareAdapter


def _is_loopback_request(request: Request, allowed_hosts: tuple[str, ...]) -> bool:
    client_host = request.client.host if request.client else ""
    if client_host not in allowed_hosts:
        return False

    # Defense-in-depth behind nginx: if a reverse proxy forwarded an external IP, block it.
    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip not in allowed_hosts:
            return False
    return True


def create_app(custom_config: AppConfig | None = None, *, init_immediately: bool = True) -> FastAPI:
    config = custom_config or load_config()
    db = DatabaseManager(config.db_path)
    repo = PrintonomiRepository(db)
    ws_hub = ws.LiveConnectionHub()
    hardware = (
        CupsHardwareAdapter(config.cups_printer_name)
        if config.printer_backend == "cups"
        else SimHardwareAdapter()
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        db.init_db(config)
        yield

    app = FastAPI(
        title="Printonomi Authoritative Local Server",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.state.config = config
    app.state.db = db
    app.state.repo = repo
    app.state.ws_hub = ws_hub
    app.state.hardware = hardware

    if init_immediately:
        db.init_db(config)

    # Local dev Vite servers (:5173 Web UI, :5174 Kiosk POS)
    if config.env == "development":
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "http://localhost:5174",
                "http://127.0.0.1:5174",
            ],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    # Loopback-only security boundary for /kiosk and /api/kiosk/*
    @app.middleware("http")
    async def loopback_guard_middleware(request: Request, call_next):
        path = request.url.path
        if path == "/kiosk" or path.startswith("/kiosk/") or path.startswith("/api/kiosk"):
            if not _is_loopback_request(request, config.loopback_hosts):
                return JSONResponse(
                    status_code=403,
                    content={
                        "detail": {
                            "code": "KIOSK_LOOPBACK_ONLY",
                            "message": "Kiosk POS routes are restricted to the local kiosk display (127.0.0.1).",
                        }
                    },
                )
        return await call_next(request)

    # Register API & WebSocket routers
    app.include_router(auth.router)
    app.include_router(public.router)
    app.include_router(kiosk.router)
    app.include_router(operator.router)
    app.include_router(dev_sim.router)
    app.include_router(ws.router)

    # Captive-portal OS detection endpoints (Android / iOS / macOS / Windows)
    @app.get("/generate_204", include_in_schema=False)
    @app.get("/gen_204", include_in_schema=False)
    @app.get("/hotspot-detect.html", include_in_schema=False)
    @app.get("/library/test/success.html", include_in_schema=False)
    @app.get("/ncsi.txt", include_in_schema=False)
    @app.get("/connecttest.txt", include_in_schema=False)
    @app.get("/redirect", include_in_schema=False)
    def captive_portal_redirect():
        return RedirectResponse(url="/", status_code=302)

    # Static SPA serving for compiled /kiosk-ui and /web-ui bundles
    kiosk_dir: Path = config.static_kiosk_dir
    if (kiosk_dir / "assets").is_dir():
        app.mount("/kiosk/assets", StaticFiles(directory=str(kiosk_dir / "assets")), name="kiosk-assets")

    @app.get("/kiosk", include_in_schema=False)
    @app.get("/kiosk/{full_path:path}", include_in_schema=False)
    def serve_kiosk_spa(full_path: str = ""):
        index_file = kiosk_dir / "index.html"
        if not index_file.is_file():
            return JSONResponse(
                status_code=503,
                content={"message": "Kiosk UI bundle not built yet. Run `npm run build` in kiosk-ui/."},
            )
        candidate = (kiosk_dir / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(kiosk_dir.resolve())):
            return FileResponse(str(candidate))
        return FileResponse(str(index_file))

    web_dir: Path = config.static_web_dir
    if (web_dir / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=str(web_dir / "assets")), name="web-assets")

    @app.get("/", include_in_schema=False)
    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_web_spa(full_path: str = ""):
        if full_path.startswith("api/") or full_path.startswith("ws/"):
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        index_file = web_dir / "index.html"
        if not index_file.is_file():
            return JSONResponse(
                status_code=200,
                content={
                    "service": "Printonomi Local Server",
                    "status": "running",
                    "hint": "Build web-ui (`npm run build`) to serve the static website at `/`.",
                },
            )
        candidate = (web_dir / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(web_dir.resolve())):
            return FileResponse(str(candidate))
        return FileResponse(str(index_file))

    return app


app = create_app(init_immediately=False)
