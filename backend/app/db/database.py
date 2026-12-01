"""SQLite 3 WAL initializer and connection manager."""

from __future__ import annotations

import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from ..config import AppConfig
from ..core.auth import hash_password, utc_now_iso

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    bw_price_per_page REAL NOT NULL CHECK (bw_price_per_page >= 0.50 AND bw_price_per_page <= 500.00) DEFAULT 2.00,
    color_price_per_page REAL NOT NULL CHECK (color_price_per_page >= 0.50 AND color_price_per_page <= 500.00) DEFAULT 5.00,
    supports_color INTEGER NOT NULL CHECK (supports_color IN (0, 1)) DEFAULT 1,
    max_upload_mb INTEGER NOT NULL CHECK (max_upload_mb BETWEEN 1 AND 100) DEFAULT 25,
    pickup_timeout_minutes INTEGER NOT NULL CHECK (pickup_timeout_minutes BETWEEN 5 AND 240) DEFAULT 30,
    local_wifi_ssid TEXT NOT NULL DEFAULT 'Printonomi-Kiosk',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('customer', 'operator')) DEFAULT 'customer',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    user_mode TEXT NOT NULL CHECK (user_mode IN ('guest', 'registered')) DEFAULT 'guest',
    queue_id TEXT NOT NULL UNIQUE,
    job_pin TEXT NOT NULL UNIQUE,
    filename_redacted TEXT NOT NULL,
    total_pdf_pages INTEGER NOT NULL CHECK (total_pdf_pages >= 1 AND total_pdf_pages <= 1000),
    bw_pages_json TEXT NOT NULL,
    color_pages_json TEXT NOT NULL,
    copies INTEGER NOT NULL CHECK (copies BETWEEN 1 AND 99) DEFAULT 1,
    unit_bw_price REAL NOT NULL CHECK (unit_bw_price >= 0),
    unit_color_price REAL NOT NULL CHECK (unit_color_price >= 0),
    total_price REAL NOT NULL CHECK (total_price > 0),
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cashless', 'coins')),
    coins_inserted REAL NOT NULL DEFAULT 0.0 CHECK (coins_inserted >= 0),
    excess_credit REAL NOT NULL DEFAULT 0.0 CHECK (excess_credit >= 0),
    status TEXT NOT NULL CHECK (
        status IN (
            'unpaid_staged',
            'queued',
            'paused',
            'printing',
            'ready_for_pickup',
            'done',
            'failed',
            'cancelled',
            'expired'
        )
    ),
    expected_sheets INTEGER NOT NULL CHECK (expected_sheets >= 1),
    dispensed_sheets INTEGER NOT NULL DEFAULT 0 CHECK (dispensed_sheets >= 0),
    pdf_purged INTEGER NOT NULL CHECK (pdf_purged IN (0, 1)) DEFAULT 1,
    defect_report_note TEXT,
    coin_window_expires_at TEXT,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    completed_at TEXT
);

CREATE TABLE IF NOT EXISTS kiosk_runtime_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    machine_status TEXT NOT NULL CHECK (
        machine_status IN (
            'online_ready',
            'offline_coin_only',
            'paused_out_of_paper',
            'paused_paper_jam',
            'paused_printer_offline'
        )
    ) DEFAULT 'online_ready',
    status_message TEXT,
    failed_pin_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_pin_attempts >= 0),
    pin_locked_until TEXT,
    active_coin_job_id TEXT,
    coin_session_expires_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_jobs_user_created ON jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status_paid ON jobs(status, paid_at ASC);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
"""


class DatabaseManager:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=15.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self, config: AppConfig) -> None:
        config.staging_dir.mkdir(parents=True, exist_ok=True)
        now = utc_now_iso()
        with self.connect() as conn:
            conn.executescript(SCHEMA_SQL)

            conn.execute(
                """
                INSERT OR IGNORE INTO system_settings (
                    id, bw_price_per_page, color_price_per_page, supports_color,
                    max_upload_mb, pickup_timeout_minutes, local_wifi_ssid, updated_at
                ) VALUES (1, 2.00, 5.00, 1, 25, 30, 'Printonomi-Kiosk', ?)
                """,
                (now,),
            )

            conn.execute(
                """
                INSERT OR IGNORE INTO kiosk_runtime_state (
                    id, machine_status, status_message, failed_pin_attempts
                ) VALUES (1, 'online_ready', NULL, 0)
                """
            )

            existing_op = conn.execute(
                "SELECT id FROM users WHERE role = 'operator' LIMIT 1"
            ).fetchone()
            if existing_op is None:
                conn.execute(
                    """
                    INSERT INTO users (id, display_name, email, password_hash, role, created_at)
                    VALUES (?, ?, ?, ?, 'operator', ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        config.admin_display_name,
                        config.admin_email,
                        hash_password(config.admin_password),
                        now,
                    ),
                )
