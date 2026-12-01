"""Integration tests for Kiosk PIN lockout, 2-minute coin sessions, excess credit, cancel lock, and PDF validation."""

from __future__ import annotations

import io
from pathlib import Path

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from test_auth_and_privacy import make_test_app


def make_sample_pdf_bytes(num_pages: int = 3) -> bytes:
    writer = PdfWriter()
    for _ in range(num_pages):
        writer.add_blank_page(width=595, height=842)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def test_pdf_validation_endpoint(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    good = client.post(
        "/api/jobs/validate-pdf",
        files={"file": ("sample.pdf", make_sample_pdf_bytes(4), "application/pdf")},
    )
    assert good.status_code == 200
    assert good.json()["total_pages"] == 4

    bad_ext = client.post(
        "/api/jobs/validate-pdf",
        files={"file": ("notes.docx", b"not a pdf", "application/octet-stream")},
    )
    assert bad_ext.status_code == 422

    bad_magic = client.post(
        "/api/jobs/validate-pdf",
        files={"file": ("fake.pdf", b"not actually pdf bytes", "application/pdf")},
    )
    assert bad_magic.status_code == 422


def test_kiosk_pin_queue_id_rejection_lockout_and_excess_credit(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    # Queue ID input is rejected with 400
    qid_err = client.post("/api/kiosk/verify-pin", json={"job_pin": "Q-104"})
    assert qid_err.status_code == 400
    assert qid_err.json()["detail"]["code"] == "QUEUE_ID_REJECTED"

    # 5 consecutive wrong PINs trigger 60s lockout (429)
    for _ in range(4):
        res = client.post("/api/kiosk/verify-pin", json={"job_pin": "222222"})
        assert res.status_code == 404
    fifth = client.post("/api/kiosk/verify-pin", json={"job_pin": "222222"})
    assert fifth.status_code == 429
    assert fifth.json()["detail"]["code"] == "PIN_LOCKED_OUT"

    # Reset demo clears lockout
    assert client.post("/api/dev/simulate", json={"action": "reset_demo"}).status_code == 200

    # Stage a ₱10.00 walk-in coin job (5 B&W pages * ₱2)
    staged = client.post(
        "/api/jobs/stage-preview",
        json={
            "filename": "Handout.pdf",
            "total_pdf_pages": 5,
            "bw_pages": [1, 2, 3, 4, 5],
            "color_pages": [],
            "copies": 1,
            "payment_method": "coins",
            "mark_paid": False,
        },
    ).json()
    pin = staged["job_pin"]

    # Start 2-min walk-in timer
    timer = client.post(f"/api/jobs/{pin}/start-coin-window")
    assert timer.status_code == 200
    assert 110 <= timer.json()["seconds_left"] <= 120

    # Verify PIN at Kiosk and insert ₱20 -> ₱10 excess credit, job becomes printing
    verified = client.post("/api/kiosk/verify-pin", json={"job_pin": pin})
    assert verified.status_code == 200
    coin = client.post("/api/dev/simulate", json={"action": "insert_coin", "coin_value": 20})
    assert coin.status_code == 200
    assert coin.json()["excess_credit"] == 10.0
    assert coin.json()["status"] in ("queued", "printing")

    # Cancellation is now locked once printing
    cancel_res = client.post(f"/api/jobs/{pin}/action", json={"action": "cancel"})
    assert cancel_res.status_code == 409
    assert cancel_res.json()["detail"]["code"] == "CANCEL_LOCKED"

    # Log excess credit for manual refund
    refund_log = client.post("/api/kiosk/coin-session/log-excess-refund")
    assert refund_log.status_code == 200
    assert refund_log.json()["excess_credit"] == 10.0


def test_dispatch_print_builds_selected_pages_and_purges_staging(tmp_path: Path):
    app = make_test_app(tmp_path)
    client = TestClient(app)

    paid = client.post(
        "/api/jobs/stage-preview",
        json={
            "filename": "OnePageOnly.pdf",
            "total_pdf_pages": 3,
            "bw_pages": [2],
            "color_pages": [],
            "copies": 1,
            "payment_method": "cashless",
            "mark_paid": True,
        },
    ).json()

    res = client.post(
        f"/api/jobs/{paid['job_id']}/dispatch-print",
        files={"file": ("OnePageOnly.pdf", make_sample_pdf_bytes(3), "application/pdf")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["dispatched"] is True
    assert body["backend"] == "sim"
    assert not (tmp_path / "staging" / f"{paid['job_id']}.pdf").exists()
