"""Two-code privacy identifiers: sequential Queue ID + 31-char unambiguous Job PIN."""

from __future__ import annotations

import re
import secrets

PIN_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
PIN_LENGTH = 6
LOCKOUT_MAX_ATTEMPTS = 5
LOCKOUT_SECONDS = 60
WALKIN_COIN_WINDOW_SECONDS = 120

QUEUE_ID_RE = re.compile(r"^Q-?\d{1,5}$", re.IGNORECASE)
PIN_VALID_RE = re.compile(r"^[2-9A-HJ-KM-NP-Z]{6}$")


def normalize_pin_input(raw: str) -> str:
    return raw.strip().upper().replace(" ", "")


def is_queue_id_input(raw: str) -> bool:
    cleaned = raw.strip().upper().replace(" ", "")
    return bool(QUEUE_ID_RE.match(cleaned))


def is_valid_job_pin_format(raw: str) -> bool:
    cleaned = normalize_pin_input(raw)
    return bool(PIN_VALID_RE.match(cleaned))


def generate_job_pin(existing_pins: set[str] | None = None) -> str:
    existing = existing_pins or set()
    for _ in range(100):
        candidate = "".join(secrets.choice(PIN_ALPHABET) for _ in range(PIN_LENGTH))
        if candidate not in existing:
            return candidate
    raise RuntimeError("Unable to generate a unique 6-character Job PIN.")


def format_queue_id(sequence_number: int) -> str:
    return f"Q-{sequence_number:03d}"
