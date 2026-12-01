"""Environment configuration for Printonomi local PC and Raspberry Pi server."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BASE_DIR.parent


@dataclass(frozen=True)
class AppConfig:
    env: str
    db_path: Path
    staging_dir: Path
    static_web_dir: Path
    static_kiosk_dir: Path
    admin_email: str
    admin_password: str
    admin_display_name: str
    session_cookie_name: str
    session_ttl_days: int
    loopback_hosts: tuple[str, ...]
    captive_portal_url: str
    printer_backend: str = "sim"
    cups_printer_name: str = ""
    prepend_cover_sheet: bool = False


def load_config() -> AppConfig:
    env = os.getenv("PRINTONOMI_ENV", "development").strip().lower()
    db_path = Path(os.getenv("PRINTONOMI_DB_PATH", str(BASE_DIR / "data" / "printonomi.db")))
    staging_dir = Path(os.getenv("PRINTONOMI_STAGING_DIR", str(BASE_DIR / "data" / "staging")))

    default_web_dist = REPO_ROOT / "web-ui" / "dist"
    default_kiosk_dist = REPO_ROOT / "kiosk-ui" / "dist"
    static_web_dir = Path(os.getenv("PRINTONOMI_STATIC_WEB_DIR", str(default_web_dist)))
    static_kiosk_dir = Path(os.getenv("PRINTONOMI_STATIC_KIOSK_DIR", str(default_kiosk_dist)))

    raw_hosts = os.getenv("PRINTONOMI_LOOPBACK_HOSTS", "127.0.0.1,::1,localhost,testclient")
    loopback_hosts = tuple(h.strip() for h in raw_hosts.split(",") if h.strip())

    return AppConfig(
        env=env,
        db_path=db_path,
        staging_dir=staging_dir,
        static_web_dir=static_web_dir,
        static_kiosk_dir=static_kiosk_dir,
        admin_email=os.getenv("PRINTONOMI_ADMIN_EMAIL", "admin@printonomi.local").strip().lower(),
        admin_password=os.getenv("PRINTONOMI_ADMIN_PASSWORD", "admin1234"),
        admin_display_name=os.getenv("PRINTONOMI_ADMIN_NAME", "Shop Admin"),
        session_cookie_name="printonomi_session",
        session_ttl_days=int(os.getenv("PRINTONOMI_SESSION_TTL_DAYS", "7")),
        loopback_hosts=loopback_hosts,
        captive_portal_url=os.getenv("PRINTONOMI_PORTAL_URL", "http://192.168.4.1/"),
        printer_backend=os.getenv("PRINTONOMI_PRINTER_BACKEND", "sim").strip().lower(),
        cups_printer_name=os.getenv("PRINTONOMI_CUPS_PRINTER", "").strip(),
        prepend_cover_sheet=os.getenv("PRINTONOMI_COVER_SHEET", "false").strip().lower() == "true",
    )
