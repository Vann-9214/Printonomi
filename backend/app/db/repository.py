"""Repository layer separating private My Jobs projections from sanitized Public Queue."""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import timedelta
from typing import Any

from ..core.auth import (
    generate_session_token,
    hash_password,
    hash_session_token,
    parse_iso,
    session_expiry_iso,
    utc_now,
    utc_now_iso,
    verify_password,
)
from ..core.identifiers import (
    LOCKOUT_MAX_ATTEMPTS,
    LOCKOUT_SECONDS,
    WALKIN_COIN_WINDOW_SECONDS,
    format_queue_id,
    generate_job_pin,
    is_queue_id_input,
    is_valid_job_pin_format,
    normalize_pin_input,
)
from ..core.pricing import calculate_job_pricing
from .database import DatabaseManager

ACTIVE_JOB_STATUSES = ("unpaid_staged", "queued", "paused", "printing", "ready_for_pickup")
HISTORY_JOB_STATUSES = ("done", "failed", "cancelled", "expired")
OPERATIONAL_MACHINE_STATUSES = ("online_ready", "offline_coin_only")


class RepoError(Exception):
    def __init__(self, status_code: int, code: str, message: str, extra: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.extra = extra or {}


class PrintonomiRepository:
    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    # ------------------------------------------------------------------
    # Maintenance Sweeps (Expired Walk-In Coin Windows & Lockout Reset)
    # ------------------------------------------------------------------
    def _sweep_expirations(self, conn: sqlite3.Connection) -> None:
        now = utc_now()
        now_iso = now.isoformat().replace("+00:00", "Z")

        # Expire unpaid_staged walk-in jobs past their 2-minute window & purge PDF flag
        staged_rows = conn.execute(
            """
            SELECT id, coin_window_expires_at
            FROM jobs
            WHERE status = 'unpaid_staged' AND coin_window_expires_at IS NOT NULL
            """
        ).fetchall()
        expired_ids: list[str] = []
        for row in staged_rows:
            exp = parse_iso(row["coin_window_expires_at"])
            if exp and exp <= now:
                expired_ids.append(row["id"])
        for job_id in expired_ids:
            conn.execute(
                """
                UPDATE jobs
                SET status = 'expired', pdf_purged = 1, coin_window_expires_at = NULL
                WHERE id = ?
                """,
                (job_id,),
            )

        # Check runtime state lockouts and active coin session expiry
        runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
        if runtime:
            if runtime["pin_locked_until"]:
                locked_until = parse_iso(runtime["pin_locked_until"])
                if locked_until and locked_until <= now:
                    conn.execute(
                        """
                        UPDATE kiosk_runtime_state
                        SET failed_pin_attempts = 0, pin_locked_until = NULL
                        WHERE id = 1
                        """
                    )
            if runtime["active_coin_job_id"] and runtime["coin_session_expires_at"]:
                sess_exp = parse_iso(runtime["coin_session_expires_at"])
                if sess_exp and sess_exp <= now:
                    job_id = runtime["active_coin_job_id"]
                    conn.execute(
                        """
                        UPDATE jobs
                        SET status = CASE WHEN status = 'unpaid_staged' THEN 'expired' ELSE status END,
                            pdf_purged = 1,
                            coin_window_expires_at = NULL
                        WHERE id = ?
                        """,
                        (job_id,),
                    )
                    conn.execute(
                        """
                        UPDATE kiosk_runtime_state
                        SET active_coin_job_id = NULL, coin_session_expires_at = NULL
                        WHERE id = 1
                        """
                    )

        # Clean up expired user sessions lazily
        conn.execute("DELETE FROM user_sessions WHERE expires_at <= ?", (now_iso,))

    def _promote_next_queued_job(self, conn: sqlite3.Connection) -> None:
        runtime = conn.execute(
            "SELECT machine_status FROM kiosk_runtime_state WHERE id = 1"
        ).fetchone()
        if not runtime or runtime["machine_status"] not in OPERATIONAL_MACHINE_STATUSES:
            return
        active = conn.execute(
            "SELECT id FROM jobs WHERE status IN ('printing', 'paused') LIMIT 1"
        ).fetchone()
        if active is not None:
            return
        next_job = conn.execute(
            """
            SELECT id FROM jobs
            WHERE status = 'queued'
            ORDER BY paid_at ASC, created_at ASC
            LIMIT 1
            """
        ).fetchone()
        if next_job is not None:
            conn.execute("UPDATE jobs SET status = 'printing' WHERE id = ?", (next_job["id"],))

    def _next_queue_id(self, conn: sqlite3.Connection) -> str:
        rows = conn.execute("SELECT queue_id FROM jobs").fetchall()
        max_num = 100
        for row in rows:
            qid = str(row["queue_id"])
            if qid.startswith("Q-"):
                try:
                    num = int(qid.split("-", 1)[1])
                    if num > max_num:
                        max_num = num
                except ValueError:
                    continue
        return format_queue_id(max_num + 1)

    def _existing_pins(self, conn: sqlite3.Connection) -> set[str]:
        rows = conn.execute("SELECT job_pin FROM jobs").fetchall()
        return {str(r["job_pin"]) for r in rows}

    # ------------------------------------------------------------------
    # Users & Offline Local Sessions
    # ------------------------------------------------------------------
    def register_user(self, *, display_name: str, email: str, password: str, ttl_days: int = 7) -> tuple[dict[str, Any], str]:
        clean_name = display_name.strip()
        clean_email = email.strip().lower()
        if not clean_name or len(clean_name) > 80:
            raise RepoError(422, "INVALID_NAME", "Display name must be between 1 and 80 characters.")
        if len(password) < 8:
            raise RepoError(422, "WEAK_PASSWORD", "Password must be at least 8 characters.")

        now = utc_now_iso()
        user_id = str(uuid.uuid4())
        pw_hash = hash_password(password)
        raw_token, token_hash = generate_session_token()
        expires_at = session_expiry_iso(ttl_days)

        with self.db.connect() as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE email = ?", (clean_email,)
            ).fetchone()
            if existing:
                raise RepoError(409, "EMAIL_EXISTS", "An account with this email already exists.")

            conn.execute(
                """
                INSERT INTO users (id, display_name, email, password_hash, role, created_at)
                VALUES (?, ?, ?, ?, 'customer', ?)
                """,
                (user_id, clean_name, clean_email, pw_hash, now),
            )
            conn.execute(
                """
                INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (token_hash, user_id, now, expires_at),
            )

        user_dto = {
            "id": user_id,
            "display_name": clean_name,
            "email": clean_email,
            "role": "customer",
            "created_at": now,
        }
        return user_dto, raw_token

    def login_user(self, *, email: str, password: str, ttl_days: int = 7) -> tuple[dict[str, Any], str]:
        clean_email = email.strip().lower()
        now = utc_now_iso()
        with self.db.connect() as conn:
            row = conn.execute(
                "SELECT id, display_name, email, password_hash, role, created_at FROM users WHERE email = ?",
                (clean_email,),
            ).fetchone()
            if not row or not verify_password(password, row["password_hash"]):
                raise RepoError(401, "INVALID_CREDENTIALS", "Invalid email address or password.")

            raw_token, token_hash = generate_session_token()
            expires_at = session_expiry_iso(ttl_days)
            conn.execute(
                """
                INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (token_hash, row["id"], now, expires_at),
            )

            user_dto = {
                "id": row["id"],
                "display_name": row["display_name"],
                "email": row["email"],
                "role": row["role"],
                "created_at": row["created_at"],
            }
            return user_dto, raw_token

    def get_user_by_session_token(self, raw_token: str | None) -> dict[str, Any] | None:
        if not raw_token:
            return None
        token_hash = hash_session_token(raw_token)
        now_iso = utc_now_iso()
        with self.db.connect() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.display_name, u.email, u.role, u.created_at
                FROM user_sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ? AND s.expires_at > ?
                """,
                (token_hash, now_iso),
            ).fetchone()
            if not row:
                return None
            return {
                "id": row["id"],
                "display_name": row["display_name"],
                "email": row["email"],
                "role": row["role"],
                "created_at": row["created_at"],
            }

    def logout_session(self, raw_token: str | None) -> None:
        if not raw_token:
            return
        token_hash = hash_session_token(raw_token)
        with self.db.connect() as conn:
            conn.execute("DELETE FROM user_sessions WHERE token_hash = ?", (token_hash,))

    # ------------------------------------------------------------------
    # Settings & Machine Health
    # ------------------------------------------------------------------
    def get_settings(self) -> dict[str, Any]:
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()
            return self._serialize_settings(row)

    def update_settings(self, updates: dict[str, Any]) -> dict[str, Any]:
        now = utc_now_iso()
        with self.db.connect() as conn:
            current = conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()
            bw_price = float(updates.get("bw_price_per_page", current["bw_price_per_page"]))
            color_price = float(updates.get("color_price_per_page", current["color_price_per_page"]))
            supports_color = 1 if bool(updates.get("supports_color", bool(current["supports_color"]))) else 0
            max_upload = int(updates.get("max_upload_mb", current["max_upload_mb"]))
            pickup_timeout = int(updates.get("pickup_timeout_minutes", current["pickup_timeout_minutes"]))
            wifi_ssid = str(updates.get("local_wifi_ssid", current["local_wifi_ssid"])).strip() or "Printonomi-Kiosk"

            if not (0.5 <= bw_price <= 500.0) or not (0.5 <= color_price <= 500.0):
                raise RepoError(422, "INVALID_PRICE", "Per-page prices must be between ₱0.50 and ₱500.00.")
            if not (1 <= max_upload <= 100):
                raise RepoError(422, "INVALID_MAX_UPLOAD", "max_upload_mb must be between 1 and 100.")
            if not (5 <= pickup_timeout <= 240):
                raise RepoError(422, "INVALID_TIMEOUT", "pickup_timeout_minutes must be between 5 and 240.")

            conn.execute(
                """
                UPDATE system_settings
                SET bw_price_per_page = ?,
                    color_price_per_page = ?,
                    supports_color = ?,
                    max_upload_mb = ?,
                    pickup_timeout_minutes = ?,
                    local_wifi_ssid = ?,
                    updated_at = ?
                WHERE id = 1
                """,
                (bw_price, color_price, supports_color, max_upload, pickup_timeout, wifi_ssid, now),
            )
            row = conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()
            return self._serialize_settings(row)

    def get_health_and_runtime(self, env: str) -> dict[str, Any]:
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            active_session = self._serialize_active_coin_session(conn, runtime)
            lockout_seconds = self._lockout_seconds_remaining(runtime)
            return {
                "status": "ok",
                "machine_status": runtime["machine_status"],
                "status_message": runtime["status_message"],
                "env": env,
                "active_coin_session": active_session,
                "pin_lockout_seconds": lockout_seconds,
            }

    # ------------------------------------------------------------------
    # Jobs: Staging, Private My Jobs, PIN Lookup & Sanitized Public Queue
    # ------------------------------------------------------------------
    def create_staged_job(
        self,
        *,
        user: dict[str, Any] | None,
        filename: str,
        total_pdf_pages: int,
        bw_pages: list[int],
        color_pages: list[int],
        copies: int,
        payment_method: str,
        mark_paid: bool = False,
    ) -> dict[str, Any]:
        if payment_method not in ("cashless", "coins"):
            raise RepoError(422, "INVALID_PAYMENT_METHOD", "payment_method must be 'cashless' or 'coins'.")

        now = utc_now_iso()
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            settings = conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()

            try:
                breakdown = calculate_job_pricing(
                    total_pdf_pages=total_pdf_pages,
                    bw_pages=bw_pages,
                    color_pages=color_pages,
                    copies=copies,
                    unit_bw_price=settings["bw_price_per_page"],
                    unit_color_price=settings["color_price_per_page"],
                    supports_color=bool(settings["supports_color"]),
                    payment_method=payment_method,
                )
            except Exception as exc:
                raise RepoError(422, "PRICING_ERROR", str(exc)) from exc

            job_id = str(uuid.uuid4())
            queue_id = self._next_queue_id(conn)
            job_pin = generate_job_pin(self._existing_pins(conn))
            user_id = user["id"] if user else None
            user_mode = "registered" if user else "guest"

            is_paid = bool(mark_paid and payment_method == "cashless")
            status = "queued" if is_paid else "unpaid_staged"
            paid_at = now if is_paid else None
            pdf_purged = 0  # Staged until completed/cancelled/expired

            conn.execute(
                """
                INSERT INTO jobs (
                    id, user_id, user_mode, queue_id, job_pin, filename_redacted,
                    total_pdf_pages, bw_pages_json, color_pages_json, copies,
                    unit_bw_price, unit_color_price, total_price, payment_method,
                    coins_inserted, excess_credit, status, expected_sheets,
                    dispensed_sheets, pdf_purged, coin_window_expires_at,
                    created_at, paid_at, completed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.0, 0.0, ?, ?, 0, ?, NULL, ?, ?, NULL)
                """,
                (
                    job_id,
                    user_id,
                    user_mode,
                    queue_id,
                    job_pin,
                    filename.strip()[:255] or "document.pdf",
                    total_pdf_pages,
                    json.dumps(breakdown.bw_pages),
                    json.dumps(breakdown.color_pages),
                    breakdown.copies,
                    breakdown.unit_bw_price,
                    breakdown.unit_color_price,
                    breakdown.total_price,
                    payment_method,
                    status,
                    breakdown.expected_sheets,
                    pdf_purged,
                    now,
                    paid_at,
                ),
            )
            if is_paid:
                self._promote_next_queued_job(conn)

            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            return self._serialize_owned_job(conn, row, include_pin=True)

    def start_walkin_coin_window(self, job_pin: str) -> dict[str, Any]:
        pin = self._validate_pin_format_or_raise(job_pin)
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            row = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (pin,)).fetchone()
            if not row:
                raise RepoError(404, "JOB_NOT_FOUND", "No print job found for that PIN.")
            if row["status"] != "unpaid_staged" or row["payment_method"] != "coins":
                return {
                    "coin_window_expires_at": row["coin_window_expires_at"],
                    "seconds_left": 0,
                    "status": row["status"],
                }

            expires_at = (
                utc_now() + timedelta(seconds=WALKIN_COIN_WINDOW_SECONDS)
            ).isoformat().replace("+00:00", "Z")
            if not row["coin_window_expires_at"]:
                conn.execute(
                    "UPDATE jobs SET coin_window_expires_at = ? WHERE id = ?",
                    (expires_at, row["id"]),
                )
                target_iso = expires_at
            else:
                target_iso = row["coin_window_expires_at"]

            target_dt = parse_iso(target_iso)
            secs = max(0, int((target_dt - utc_now()).total_seconds())) if target_dt else WALKIN_COIN_WINDOW_SECONDS
            return {
                "coin_window_expires_at": target_iso,
                "seconds_left": secs,
                "status": "unpaid_staged",
            }

    def get_my_jobs(self, user_id: str) -> dict[str, Any]:
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            rows = conn.execute(
                """
                SELECT * FROM jobs
                WHERE user_id = ?
                ORDER BY created_at DESC
                """,
                (user_id,),
            ).fetchall()

            active: list[dict[str, Any]] = []
            history: list[dict[str, Any]] = []
            for row in rows:
                is_active = row["status"] in ACTIVE_JOB_STATUSES
                dto = self._serialize_owned_job(conn, row, include_pin=is_active)
                if is_active:
                    active.append(dto)
                else:
                    history.append(dto)
            return {"active_jobs": active, "history_jobs": history}

    def get_job_by_pin(self, raw_pin: str) -> dict[str, Any]:
        pin = self._validate_pin_format_or_raise(raw_pin)
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            row = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (pin,)).fetchone()
            if not row:
                raise RepoError(404, "JOB_NOT_FOUND", "No job matched that 6-character Job PIN.")
            return self._serialize_owned_job(conn, row, include_pin=True)

    def perform_job_action(self, raw_pin: str, action: str, note: str | None = None) -> dict[str, Any]:
        pin = self._validate_pin_format_or_raise(raw_pin)
        now = utc_now_iso()
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            row = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (pin,)).fetchone()
            if not row:
                raise RepoError(404, "JOB_NOT_FOUND", "No job matched that 6-character Job PIN.")

            if action == "cancel":
                if row["status"] not in ("unpaid_staged", "queued"):
                    raise RepoError(
                        409,
                        "CANCEL_LOCKED",
                        "Cancellation is locked once printing has started or completed.",
                    )
                conn.execute(
                    """
                    UPDATE jobs
                    SET status = 'cancelled', pdf_purged = 1, coin_window_expires_at = NULL, completed_at = ?
                    WHERE id = ?
                    """,
                    (now, row["id"]),
                )
                # Clear if it was the active kiosk coin session
                conn.execute(
                    """
                    UPDATE kiosk_runtime_state
                    SET active_coin_job_id = NULL, coin_session_expires_at = NULL
                    WHERE id = 1 AND active_coin_job_id = ?
                    """,
                    (row["id"],),
                )
            elif action == "mark_received":
                if row["status"] != "ready_for_pickup":
                    raise RepoError(
                        409,
                        "INVALID_STATE",
                        "Only jobs that are Ready for Pick-Up can be marked received.",
                    )
                conn.execute(
                    """
                    UPDATE jobs
                    SET status = 'done', pdf_purged = 1, completed_at = COALESCE(completed_at, ?)
                    WHERE id = ?
                    """,
                    (now, row["id"]),
                )
            elif action == "report_defect":
                clean_note = (note or "Customer reported a print defect.").strip()[:500]
                conn.execute(
                    "UPDATE jobs SET defect_report_note = ? WHERE id = ?",
                    (clean_note, row["id"]),
                )
            else:
                raise RepoError(422, "INVALID_ACTION", "Action must be cancel, mark_received, or report_defect.")

            updated = conn.execute("SELECT * FROM jobs WHERE id = ?", (row["id"],)).fetchone()
            return self._serialize_owned_job(conn, updated, include_pin=True)

    def get_public_queue(self) -> dict[str, Any]:
        """Strictly sanitized projection — ZERO filenames, ZERO user emails, ZERO job_pins."""
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            self._promote_next_queued_job(conn)

            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            settings = conn.execute("SELECT pickup_timeout_minutes FROM system_settings WHERE id = 1").fetchone()
            pickup_cutoff = utc_now() - timedelta(minutes=int(settings["pickup_timeout_minutes"]))

            printing_row = conn.execute(
                """
                SELECT queue_id, status, dispensed_sheets, expected_sheets
                FROM jobs
                WHERE status IN ('printing', 'paused')
                ORDER BY paid_at ASC, created_at ASC
                LIMIT 1
                """
            ).fetchone()

            queued_rows = conn.execute(
                """
                SELECT queue_id, status, expected_sheets
                FROM jobs
                WHERE status = 'queued'
                ORDER BY paid_at ASC, created_at ASC
                """
            ).fetchall()

            pickup_rows = conn.execute(
                """
                SELECT queue_id, completed_at
                FROM jobs
                WHERE status = 'ready_for_pickup'
                ORDER BY completed_at DESC
                """
            ).fetchall()

            now_printing = (
                {
                    "queue_id": printing_row["queue_id"],
                    "status": printing_row["status"],
                    "dispensed_sheets": int(printing_row["dispensed_sheets"]),
                    "expected_sheets": int(printing_row["expected_sheets"]),
                }
                if printing_row
                else None
            )

            queued = [
                {
                    "queue_id": r["queue_id"],
                    "status": "queued",
                    "expected_sheets": int(r["expected_sheets"]),
                    "position": idx + 1,
                }
                for idx, r in enumerate(queued_rows)
            ]

            ready_for_pickup: list[dict[str, Any]] = []
            for r in pickup_rows:
                comp_dt = parse_iso(r["completed_at"])
                if comp_dt is None or comp_dt >= pickup_cutoff:
                    ready_for_pickup.append(
                        {
                            "queue_id": r["queue_id"],
                            "completed_at": r["completed_at"] or utc_now_iso(),
                        }
                    )

            total_sheets_pending = (
                (now_printing["expected_sheets"] - now_printing["dispensed_sheets"])
                if now_printing
                else 0
            ) + sum(item["expected_sheets"] for item in queued)
            est_wait = max(1, (total_sheets_pending + 7) // 8) if total_sheets_pending > 0 else 0

            return {
                "machine_status": runtime["machine_status"],
                "status_message": runtime["status_message"],
                "summary": {
                    "active_jobs_count": (1 if now_printing else 0) + len(queued),
                    "ready_pickup_count": len(ready_for_pickup),
                    "estimated_wait_minutes": est_wait,
                },
                "now_printing": now_printing,
                "queued": queued,
                "ready_for_pickup": ready_for_pickup,
            }

    # ------------------------------------------------------------------
    # Kiosk PIN Verification, 5-Try Lockout & 2-Minute Coin Sessions
    # ------------------------------------------------------------------
    def verify_kiosk_pin(self, raw_pin: str, mode: str = "pay") -> dict[str, Any]:
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()

            lock_secs = self._lockout_seconds_remaining(runtime)
            if lock_secs > 0:
                raise RepoError(
                    429,
                    "PIN_LOCKED_OUT",
                    f"Too many failed attempts. Keypad locked for {lock_secs}s.",
                    {"lockout_seconds": lock_secs},
                )

            if is_queue_id_input(raw_pin):
                raise RepoError(
                    400,
                    "QUEUE_ID_REJECTED",
                    "Please enter your private 6-character Job PIN — not your public Queue ID (Q-XXX).",
                )

            pin = normalize_pin_input(raw_pin)
            if not is_valid_job_pin_format(pin):
                return self._record_failed_pin_attempt(conn, runtime)

            row = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (pin,)).fetchone()
            if not row:
                return self._record_failed_pin_attempt(conn, runtime)

            # Reset failed attempts on valid PIN
            conn.execute(
                "UPDATE kiosk_runtime_state SET failed_pin_attempts = 0, pin_locked_until = NULL WHERE id = 1"
            )

            if mode == "manage":
                return {
                    "mode": "manage",
                    "job": self._serialize_kiosk_safe_job(row),
                }

            if row["status"] != "unpaid_staged":
                raise RepoError(
                    409,
                    "JOB_ALREADY_PROCESSED",
                    f"Job {row['queue_id']} is already '{row['status']}' and does not need coin payment.",
                )

            expires_at = (
                utc_now() + timedelta(seconds=WALKIN_COIN_WINDOW_SECONDS)
            ).isoformat().replace("+00:00", "Z")
            conn.execute(
                "UPDATE jobs SET coin_window_expires_at = ? WHERE id = ?",
                (expires_at, row["id"]),
            )
            conn.execute(
                """
                UPDATE kiosk_runtime_state
                SET active_coin_job_id = ?, coin_session_expires_at = ?
                WHERE id = 1
                """,
                (row["id"], expires_at),
            )
            updated_runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            return {
                "mode": "pay",
                "session": self._serialize_active_coin_session(conn, updated_runtime),
            }

    def insert_coin(self, peso_value: int) -> dict[str, Any]:
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            if not runtime["active_coin_job_id"]:
                raise RepoError(409, "NO_ACTIVE_COIN_SESSION", "No active coin session. Verify a Job PIN first.")

            job = conn.execute(
                "SELECT * FROM jobs WHERE id = ?", (runtime["active_coin_job_id"],)
            ).fetchone()
            if not job or job["status"] != "unpaid_staged":
                conn.execute(
                    "UPDATE kiosk_runtime_state SET active_coin_job_id = NULL, coin_session_expires_at = NULL WHERE id = 1"
                )
                raise RepoError(409, "NO_ACTIVE_COIN_SESSION", "The active coin job is no longer unpaid.")

            new_inserted = round(float(job["coins_inserted"]) + float(peso_value), 2)
            total_price = float(job["total_price"])
            now_iso = utc_now_iso()
            reset_expires = (
                utc_now() + timedelta(seconds=WALKIN_COIN_WINDOW_SECONDS)
            ).isoformat().replace("+00:00", "Z")

            if new_inserted >= total_price:
                excess = round(max(0.0, new_inserted - total_price), 2)
                conn.execute(
                    """
                    UPDATE jobs
                    SET coins_inserted = ?,
                        excess_credit = ?,
                        status = 'queued',
                        paid_at = ?,
                        coin_window_expires_at = NULL
                    WHERE id = ?
                    """,
                    (new_inserted, excess, now_iso, job["id"]),
                )
                self._promote_next_queued_job(conn)
                if excess > 0:
                    # Keep active_coin_job_id momentarily so Kiosk displays POS-05 Excess Credit screen
                    conn.execute(
                        "UPDATE kiosk_runtime_state SET coin_session_expires_at = ? WHERE id = 1",
                        (reset_expires,),
                    )
                else:
                    conn.execute(
                        "UPDATE kiosk_runtime_state SET active_coin_job_id = NULL, coin_session_expires_at = NULL WHERE id = 1"
                    )
            else:
                conn.execute(
                    """
                    UPDATE jobs
                    SET coins_inserted = ?, coin_window_expires_at = ?
                    WHERE id = ?
                    """,
                    (new_inserted, reset_expires, job["id"]),
                )
                conn.execute(
                    "UPDATE kiosk_runtime_state SET coin_session_expires_at = ? WHERE id = 1",
                    (reset_expires,),
                )

            updated_runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            updated_job = conn.execute("SELECT * FROM jobs WHERE id = ?", (job["id"],)).fetchone()
            return {
                "job_id": updated_job["id"],
                "queue_id": updated_job["queue_id"],
                "status": updated_job["status"],
                "total_price": float(updated_job["total_price"]),
                "coins_inserted": float(updated_job["coins_inserted"]),
                "remaining_due": round(max(0.0, float(updated_job["total_price"]) - float(updated_job["coins_inserted"])), 2),
                "excess_credit": float(updated_job["excess_credit"]),
                "session": self._serialize_active_coin_session(conn, updated_runtime),
            }

    def coin_session_action(self, action: str, target_job_pin: str | None = None) -> dict[str, Any]:
        now_iso = utc_now_iso()
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
            active_id = runtime["active_coin_job_id"]
            if not active_id:
                raise RepoError(409, "NO_ACTIVE_COIN_SESSION", "No active coin session found.")
            job = conn.execute("SELECT * FROM jobs WHERE id = ?", (active_id,)).fetchone()

            if action == "cancel":
                if job and job["status"] == "unpaid_staged":
                    conn.execute(
                        """
                        UPDATE jobs
                        SET status = 'cancelled', pdf_purged = 1, coin_window_expires_at = NULL, completed_at = ?
                        WHERE id = ?
                        """,
                        (now_iso, job["id"]),
                    )
                conn.execute(
                    "UPDATE kiosk_runtime_state SET active_coin_job_id = NULL, coin_session_expires_at = NULL WHERE id = 1"
                )
                return {"ok": True, "action": "cancel"}

            if action == "log-excess-refund":
                conn.execute(
                    "UPDATE kiosk_runtime_state SET active_coin_job_id = NULL, coin_session_expires_at = NULL WHERE id = 1"
                )
                return {
                    "ok": True,
                    "action": "log-excess-refund",
                    "excess_credit": float(job["excess_credit"]) if job else 0.0,
                    "queue_id": job["queue_id"] if job else None,
                }

            if action == "apply-excess-credit":
                if not job or float(job["excess_credit"]) <= 0:
                    raise RepoError(409, "NO_EXCESS_CREDIT", "No excess credit available to apply.")
                if not target_job_pin:
                    raise RepoError(422, "MISSING_TARGET_PIN", "Provide target_job_pin to apply excess credit.")
                target_pin = self._validate_pin_format_or_raise(target_job_pin)
                target = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (target_pin,)).fetchone()
                if not target or target["status"] != "unpaid_staged":
                    raise RepoError(404, "TARGET_JOB_NOT_FOUND", "Target unpaid staged job not found.")

                credit = float(job["excess_credit"])
                new_target_inserted = round(float(target["coins_inserted"]) + credit, 2)
                target_total = float(target["total_price"])
                conn.execute("UPDATE jobs SET excess_credit = 0.0 WHERE id = ?", (job["id"],))

                reset_expires = (
                    utc_now() + timedelta(seconds=WALKIN_COIN_WINDOW_SECONDS)
                ).isoformat().replace("+00:00", "Z")

                if new_target_inserted >= target_total:
                    new_excess = round(max(0.0, new_target_inserted - target_total), 2)
                    conn.execute(
                        """
                        UPDATE jobs
                        SET coins_inserted = ?, excess_credit = ?, status = 'queued', paid_at = ?, coin_window_expires_at = NULL
                        WHERE id = ?
                        """,
                        (new_target_inserted, new_excess, now_iso, target["id"]),
                    )
                    self._promote_next_queued_job(conn)
                    if new_excess > 0:
                        conn.execute(
                            "UPDATE kiosk_runtime_state SET active_coin_job_id = ?, coin_session_expires_at = ? WHERE id = 1",
                            (target["id"], reset_expires),
                        )
                    else:
                        conn.execute(
                            "UPDATE kiosk_runtime_state SET active_coin_job_id = NULL, coin_session_expires_at = NULL WHERE id = 1"
                        )
                else:
                    conn.execute(
                        "UPDATE jobs SET coins_inserted = ?, coin_window_expires_at = ? WHERE id = ?",
                        (new_target_inserted, reset_expires, target["id"]),
                    )
                    conn.execute(
                        "UPDATE kiosk_runtime_state SET active_coin_job_id = ?, coin_session_expires_at = ? WHERE id = 1",
                        (target["id"], reset_expires),
                    )
                updated_runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()
                return {
                    "ok": True,
                    "action": "apply-excess-credit",
                    "target_queue_id": target["queue_id"],
                    "session": self._serialize_active_coin_session(conn, updated_runtime),
                }

            raise RepoError(422, "INVALID_COIN_ACTION", "Unknown coin session action.")

    # ------------------------------------------------------------------
    # Operator Overview & Dev Simulation
    # ------------------------------------------------------------------
    def get_operator_overview(self) -> dict[str, Any]:
        with self.db.connect() as conn:
            self._sweep_expirations(conn)
            settings = self._serialize_settings(
                conn.execute("SELECT * FROM system_settings WHERE id = 1").fetchone()
            )
            runtime = conn.execute("SELECT * FROM kiosk_runtime_state WHERE id = 1").fetchone()

            stats_row = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_jobs,
                    COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN total_price ELSE 0 END), 0) AS revenue,
                    SUM(CASE WHEN status IN ('queued', 'printing', 'paused') THEN 1 ELSE 0 END) AS active_q
                FROM jobs
                """
            ).fetchone()

            refund_rows = conn.execute(
                """
                SELECT id, queue_id, job_pin, excess_credit, status, created_at
                FROM jobs
                WHERE excess_credit > 0
                ORDER BY created_at DESC
                """
            ).fetchall()

            return {
                "settings": settings,
                "machine_status": runtime["machine_status"],
                "status_message": runtime["status_message"],
                "stats": {
                    "total_jobs_today": int(stats_row["total_jobs"] or 0),
                    "paid_revenue_php": round(float(stats_row["revenue"] or 0.0), 2),
                    "active_queue_count": int(stats_row["active_q"] or 0),
                    "pending_refunds_count": len(refund_rows),
                },
                "pending_refunds": [
                    {
                        "job_id": r["id"],
                        "queue_id": r["queue_id"],
                        "job_pin": r["job_pin"],
                        "excess_credit": float(r["excess_credit"]),
                        "status": r["status"],
                        "created_at": r["created_at"],
                    }
                    for r in refund_rows
                ],
            }

    def resolve_refund_by_pin(self, raw_pin: str) -> dict[str, Any]:
        pin = self._validate_pin_format_or_raise(raw_pin)
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE job_pin = ?", (pin,)).fetchone()
            if not row:
                raise RepoError(404, "JOB_NOT_FOUND", "No job found for that PIN.")
            refunded_amount = float(row["excess_credit"])
            conn.execute("UPDATE jobs SET excess_credit = 0.0 WHERE id = ?", (row["id"],))
            return {"ok": True, "queue_id": row["queue_id"], "refunded_amount": refunded_amount}

    def set_machine_status(self, machine_status: str, status_message: str | None = None) -> dict[str, Any]:
        valid = (
            "online_ready",
            "offline_coin_only",
            "paused_out_of_paper",
            "paused_paper_jam",
            "paused_printer_offline",
        )
        if machine_status not in valid:
            raise RepoError(422, "INVALID_STATUS", f"machine_status must be one of {valid}.")
        with self.db.connect() as conn:
            conn.execute(
                "UPDATE kiosk_runtime_state SET machine_status = ?, status_message = ? WHERE id = 1",
                (machine_status, status_message),
            )
            if machine_status.startswith("paused_"):
                conn.execute("UPDATE jobs SET status = 'paused' WHERE status = 'printing'")
            else:
                conn.execute("UPDATE jobs SET status = 'printing' WHERE status = 'paused'")
                self._promote_next_queued_job(conn)
        return {"machine_status": machine_status, "status_message": status_message}

    def advance_print_sheet(self, sheets: int = 1) -> dict[str, Any]:
        now_iso = utc_now_iso()
        with self.db.connect() as conn:
            self._promote_next_queued_job(conn)
            job = conn.execute(
                "SELECT * FROM jobs WHERE status = 'printing' ORDER BY paid_at ASC LIMIT 1"
            ).fetchone()
            if not job:
                return {"advanced": False, "message": "No job currently printing."}

            new_dispensed = min(int(job["expected_sheets"]), int(job["dispensed_sheets"]) + max(1, sheets))
            if new_dispensed >= int(job["expected_sheets"]):
                conn.execute(
                    """
                    UPDATE jobs
                    SET dispensed_sheets = ?, status = 'ready_for_pickup', pdf_purged = 1, completed_at = ?
                    WHERE id = ?
                    """,
                    (new_dispensed, now_iso, job["id"]),
                )
                self._promote_next_queued_job(conn)
            else:
                conn.execute(
                    "UPDATE jobs SET dispensed_sheets = ? WHERE id = ?",
                    (new_dispensed, job["id"]),
                )
            return {"advanced": True, "queue_id": job["queue_id"], "dispensed_sheets": new_dispensed}

    def seed_demo_queue(self) -> dict[str, Any]:
        now = utc_now()
        with self.db.connect() as conn:
            existing_count = conn.execute("SELECT COUNT(*) FROM jobs").fetchone()[0]
            if existing_count > 0:
                return {"seeded": False, "message": "Jobs already exist; use reset_demo first if needed."}

            demo_entries = [
                ("Q-101", "R2K8M4", "Lab_Manual_Week1.pdf", [1, 2, 3, 4], [], 1, "coins", "ready_for_pickup", 4, 4, -10),
                ("Q-102", "V9P3N7", "ECE_Circuit_Diagram.pdf", [1, 2], [3], 1, "cashless", "ready_for_pickup", 4, 4, -7),
                ("Q-103", "T5W2H8", "Resume_2026.pdf", [], [1, 2], 1, "cashless", "ready_for_pickup", 3, 3, -5),
                ("Q-104", "M4D6X9", "CpE481_Chapter2.pdf", [1, 2, 3, 4, 5, 6, 7], [], 1, "cashless", "printing", 8, 3, -3),
                ("Q-105", "7K3M9P", "Thesis_Chapter1_Final.pdf", [1, 2, 3, 4, 5], [6], 2, "cashless", "queued", 13, 0, -2),
                ("Q-106", "N8C4F2", "Quiz_Reviewer.pdf", [1, 2, 3, 4], [], 1, "coins", "queued", 4, 0, -1),
            ]
            for qid, pin, fname, bw, col, copies, method, status, exp_s, disp_s, mins_ago in demo_entries:
                ts = (now + timedelta(minutes=mins_ago)).isoformat().replace("+00:00", "Z")
                total_p = len(bw) + len(col)
                total_price = round(((len(bw) * 2.0) + (len(col) * 5.0)) * copies, 2)
                comp_at = ts if status == "ready_for_pickup" else None
                conn.execute(
                    """
                    INSERT INTO jobs (
                        id, user_id, user_mode, queue_id, job_pin, filename_redacted,
                        total_pdf_pages, bw_pages_json, color_pages_json, copies,
                        unit_bw_price, unit_color_price, total_price, payment_method,
                        coins_inserted, excess_credit, status, expected_sheets,
                        dispensed_sheets, pdf_purged, coin_window_expires_at,
                        created_at, paid_at, completed_at
                    ) VALUES (?, NULL, 'guest', ?, ?, ?, ?, ?, ?, ?, 2.0, 5.0, ?, ?, ?, 0.0, ?, ?, ?, 1, NULL, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        qid,
                        pin,
                        fname,
                        total_p,
                        json.dumps(bw),
                        json.dumps(col),
                        copies,
                        total_price,
                        method,
                        total_price if method == "coins" else 0.0,
                        status,
                        exp_s,
                        disp_s,
                        ts,
                        ts,
                        comp_at,
                    ),
                )
        return {"seeded": True, "count": 6}

    def reset_demo(self) -> dict[str, Any]:
        with self.db.connect() as conn:
            conn.execute("DELETE FROM jobs")
            conn.execute(
                """
                UPDATE kiosk_runtime_state
                SET machine_status = 'online_ready',
                    status_message = NULL,
                    failed_pin_attempts = 0,
                    pin_locked_until = NULL,
                    active_coin_job_id = NULL,
                    coin_session_expires_at = NULL
                WHERE id = 1
                """
            )
        return {"reset": True}

    # ------------------------------------------------------------------
    # Hardware Print Dispatch Lifecycle (CUPS / Sim)
    # ------------------------------------------------------------------
    def get_job_for_dispatch(self, job_id: str) -> dict[str, Any]:
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            if not row:
                raise RepoError(404, "JOB_NOT_FOUND", "Print job not found.")
            if row["status"] not in ("queued", "printing"):
                raise RepoError(
                    409,
                    "JOB_NOT_DISPATCHABLE",
                    f"Job {row['queue_id']} has status '{row['status']}' and cannot be dispatched.",
                )
            bw_pages = json.loads(row["bw_pages_json"])
            color_pages = json.loads(row["color_pages_json"])
            return {
                "job_id": row["id"],
                "queue_id": row["queue_id"],
                "bw_pages": bw_pages,
                "color_pages": color_pages,
                "copies": int(row["copies"]),
                "expected_sheets": int(row["expected_sheets"]),
            }

    def complete_printed_job(self, job_id: str) -> None:
        now_iso = utc_now_iso()
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            if not row or row["status"] in ("cancelled", "expired", "done"):
                return
            conn.execute(
                """
                UPDATE jobs
                SET status = 'ready_for_pickup',
                    dispensed_sheets = expected_sheets,
                    pdf_purged = 1,
                    completed_at = COALESCE(completed_at, ?)
                WHERE id = ?
                """,
                (now_iso, job_id),
            )
            self._promote_next_queued_job(conn)

    def fail_printed_job(self, job_id: str, reason: str) -> None:
        now_iso = utc_now_iso()
        with self.db.connect() as conn:
            conn.execute(
                """
                UPDATE jobs
                SET status = 'failed',
                    pdf_purged = 1,
                    defect_report_note = ?,
                    completed_at = COALESCE(completed_at, ?)
                WHERE id = ?
                """,
                (reason[:500], now_iso, job_id),
            )
            self._promote_next_queued_job(conn)

    # ------------------------------------------------------------------
    # Internal Helpers & Serializers
    # ------------------------------------------------------------------
    def _validate_pin_format_or_raise(self, raw_pin: str) -> str:
        if is_queue_id_input(raw_pin):
            raise RepoError(
                400,
                "QUEUE_ID_REJECTED",
                "Queue IDs (e.g., Q-104) are public display codes. Enter your 6-character Job PIN.",
            )
        pin = normalize_pin_input(raw_pin)
        if not is_valid_job_pin_format(pin):
            raise RepoError(
                400,
                "INVALID_PIN_FORMAT",
                "Job PIN must be 6 characters using 2-9 and A-Z (excluding 0, O, 1, I, L).",
            )
        return pin

    def _record_failed_pin_attempt(self, conn: sqlite3.Connection, runtime: sqlite3.Row) -> dict[str, Any]:
        attempts = int(runtime["failed_pin_attempts"]) + 1
        if attempts >= LOCKOUT_MAX_ATTEMPTS:
            locked_until = (
                utc_now() + timedelta(seconds=LOCKOUT_SECONDS)
            ).isoformat().replace("+00:00", "Z")
            conn.execute(
                """
                UPDATE kiosk_runtime_state
                SET failed_pin_attempts = ?, pin_locked_until = ?
                WHERE id = 1
                """,
                (attempts, locked_until),
            )
            conn.commit()
            raise RepoError(
                429,
                "PIN_LOCKED_OUT",
                f"5 consecutive failed PIN attempts. Keypad locked for {LOCKOUT_SECONDS} seconds.",
                {"lockout_seconds": LOCKOUT_SECONDS, "failed_attempts": attempts},
            )
        conn.execute(
            "UPDATE kiosk_runtime_state SET failed_pin_attempts = ? WHERE id = 1",
            (attempts,),
        )
        conn.commit()
        remaining = LOCKOUT_MAX_ATTEMPTS - attempts
        raise RepoError(
            404,
            "INVALID_PIN",
            f"Incorrect Job PIN. {remaining} attempt(s) left before 60-second lockout.",
            {"failed_attempts": attempts, "attempts_remaining": remaining},
        )

    def _lockout_seconds_remaining(self, runtime: sqlite3.Row) -> int:
        if not runtime["pin_locked_until"]:
            return 0
        locked_dt = parse_iso(runtime["pin_locked_until"])
        if not locked_dt:
            return 0
        diff = int((locked_dt - utc_now()).total_seconds())
        return max(0, diff)

    def _serialize_settings(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "bw_price_per_page": float(row["bw_price_per_page"]),
            "color_price_per_page": float(row["color_price_per_page"]),
            "supports_color": bool(row["supports_color"]),
            "max_upload_mb": int(row["max_upload_mb"]),
            "pickup_timeout_minutes": int(row["pickup_timeout_minutes"]),
            "local_wifi_ssid": str(row["local_wifi_ssid"]),
            "updated_at": str(row["updated_at"]),
        }

    def _serialize_active_coin_session(
        self, conn: sqlite3.Connection, runtime: sqlite3.Row
    ) -> dict[str, Any] | None:
        if not runtime["active_coin_job_id"]:
            return None
        job = conn.execute(
            "SELECT * FROM jobs WHERE id = ?", (runtime["active_coin_job_id"],)
        ).fetchone()
        if not job:
            return None
        exp_dt = parse_iso(runtime["coin_session_expires_at"])
        secs_left = max(0, int((exp_dt - utc_now()).total_seconds())) if exp_dt else 0
        return {
            "job_id": job["id"],
            "queue_id": job["queue_id"],
            "total_price": float(job["total_price"]),
            "coins_inserted": float(job["coins_inserted"]),
            "remaining_due": round(max(0.0, float(job["total_price"]) - float(job["coins_inserted"])), 2),
            "excess_credit": float(job["excess_credit"]),
            "expires_at": runtime["coin_session_expires_at"],
            "seconds_left": secs_left,
            "status": job["status"],
        }

    def _serialize_kiosk_safe_job(self, row: sqlite3.Row) -> dict[str, Any]:
        """Job summary safe for the Kiosk POS screen (zero filename, zero email, zero PIN)."""
        return {
            "job_id": row["id"],
            "queue_id": row["queue_id"],
            "status": row["status"],
            "total_price": float(row["total_price"]),
            "coins_inserted": float(row["coins_inserted"]),
            "excess_credit": float(row["excess_credit"]),
            "expected_sheets": int(row["expected_sheets"]),
            "dispensed_sheets": int(row["dispensed_sheets"]),
            "payment_method": row["payment_method"],
        }

    def _serialize_owned_job(
        self, conn: sqlite3.Connection, row: sqlite3.Row, *, include_pin: bool
    ) -> dict[str, Any]:
        bw_pages = json.loads(row["bw_pages_json"])
        color_pages = json.loads(row["color_pages_json"])
        queue_pos: int | None = None
        if row["status"] == "queued":
            queued_ids = [
                r["id"]
                for r in conn.execute(
                    "SELECT id FROM jobs WHERE status = 'queued' ORDER BY paid_at ASC, created_at ASC"
                ).fetchall()
            ]
            if row["id"] in queued_ids:
                queue_pos = queued_ids.index(row["id"]) + 1

        payload: dict[str, Any] = {
            "job_id": row["id"],
            "queue_id": row["queue_id"],
            "filename": row["filename_redacted"],
            "status": row["status"],
            "queue_position": queue_pos,
            "total_pdf_pages": int(row["total_pdf_pages"]),
            "bw_pages": bw_pages,
            "color_pages": color_pages,
            "bw_pages_count": len(bw_pages),
            "color_pages_count": len(color_pages),
            "copies": int(row["copies"]),
            "unit_bw_price": float(row["unit_bw_price"]),
            "unit_color_price": float(row["unit_color_price"]),
            "total_price": float(row["total_price"]),
            "payment_method": row["payment_method"],
            "coins_inserted": float(row["coins_inserted"]),
            "excess_credit": float(row["excess_credit"]),
            "dispensed_sheets": int(row["dispensed_sheets"]),
            "expected_sheets": int(row["expected_sheets"]),
            "pdf_purged": bool(row["pdf_purged"]),
            "defect_report_note": row["defect_report_note"],
            "coin_window_expires_at": row["coin_window_expires_at"],
            "created_at": row["created_at"],
            "paid_at": row["paid_at"],
            "completed_at": row["completed_at"],
        }
        if include_pin:
            payload["job_pin"] = row["job_pin"]
        return payload
