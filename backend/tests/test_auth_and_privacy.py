"""Tests for offline local auth, privacy separation (My Jobs vs Live Queue), and loopback guard."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import AppConfig
from app.main import create_app


def make_test_app(tmp_path: Path):
    cfg = AppConfig(
        env="development",
        db_path=tmp_path / "test.db",
        staging_dir=tmp_path / "staging",
        static_web_dir=tmp_path / "web_dist",
        static_kiosk_dir=tmp_path / "kiosk_dist",
        admin_email="admin@printonomi.local",
        admin_password="admin1234",
        admin_display_name="Shop Admin",
        session_cookie_name="printonomi_session",
        session_ttl_days=7,
        loopback_hosts=("127.0.0.1", "::1", "localhost", "testclient"),
        captive_portal_url="http://192.168.4.1/",
    )
    return create_app(cfg)


def test_offline_register_login_logout_and_operator_guard(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    # Initially unauthenticated
    me = client.get("/api/auth/me").json()
    assert me == {"authenticated": False, "user": None}

    # Register student account
    reg = client.post(
        "/api/auth/register",
        json={
            "display_name": "Juan Dela Cruz",
            "email": "juan@student.edu.ph",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "customer"

    # Customer cannot update operator config
    forbidden = client.put("/api/config", json={"bw_price_per_page": 3.0})
    assert forbidden.status_code == 403

    # Logout clears session
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").json()["authenticated"] is False

    # Seeded operator can login and update rates
    op_login = client.post(
        "/api/auth/login",
        json={"email": "admin@printonomi.local", "password": "admin1234"},
    )
    assert op_login.status_code == 200
    assert op_login.json()["user"]["role"] == "operator"

    updated = client.put("/api/config", json={"bw_price_per_page": 2.5, "supports_color": False})
    assert updated.status_code == 200
    assert updated.json()["bw_price_per_page"] == 2.5
    assert updated.json()["supports_color"] is False


def test_public_queue_has_zero_pii_and_excludes_unpaid(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    client.post(
        "/api/auth/register",
        json={
            "display_name": "Maria Clara",
            "email": "maria@student.edu.ph",
            "password": "password123",
        },
    )

    # Create an unpaid walk-in job (must NOT appear on public queue)
    unpaid = client.post(
        "/api/jobs/stage-preview",
        json={
            "filename": "Secret_Thesis_Draft.pdf",
            "total_pdf_pages": 6,
            "bw_pages": [1, 2, 3, 4, 5],
            "color_pages": [6],
            "copies": 2,
            "payment_method": "coins",
            "mark_paid": False,
        },
    )
    assert unpaid.status_code == 201
    unpaid_data = unpaid.json()
    assert unpaid_data["total_price"] == 30.0
    assert unpaid_data["expected_sheets"] == 12  # No cover sheet for coins

    # Create a paid online job (MUST appear on public queue, sanitized)
    paid = client.post(
        "/api/jobs/stage-preview",
        json={
            "filename": "Confidential_Grades.pdf",
            "total_pdf_pages": 4,
            "bw_pages": [1, 2, 3, 4],
            "color_pages": [],
            "copies": 1,
            "payment_method": "cashless",
            "mark_paid": True,
        },
    )
    assert paid.status_code == 201
    paid_data = paid.json()
    assert paid_data["expected_sheets"] == 5  # +1 cover sheet for cashless

    pub = client.get("/api/queue/public")
    assert pub.status_code == 200
    raw_text = pub.text
    assert "Secret_Thesis_Draft.pdf" not in raw_text
    assert "Confidential_Grades.pdf" not in raw_text
    assert "maria@student.edu.ph" not in raw_text
    assert unpaid_data["job_pin"] not in raw_text
    assert paid_data["job_pin"] not in raw_text
    assert unpaid_data["queue_id"] not in raw_text
    assert paid_data["queue_id"] in raw_text

    # Owner's private My Jobs DOES include both jobs with filenames and PINs
    mine = client.get("/api/jobs/mine").json()
    assert len(mine["active_jobs"]) == 2
    filenames = {j["filename"] for j in mine["active_jobs"]}
    assert filenames == {"Secret_Thesis_Draft.pdf", "Confidential_Grades.pdf"}


def test_loopback_guard_blocks_forwarded_external_ip(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    blocked = client.post(
        "/api/kiosk/verify-pin",
        json={"job_pin": "7K3M9P"},
        headers={"X-Forwarded-For": "192.168.4.25"},
    )
    assert blocked.status_code == 403
    assert blocked.json()["detail"]["code"] == "KIOSK_LOOPBACK_ONLY"
