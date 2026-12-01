"""Development and Increment 1 hardware simulator adapter."""

from __future__ import annotations

from .base import HardwareAdapter, HardwareSnapshot

ACCEPTED_COINS_PHP = frozenset({1, 5, 10, 20})


class SimHardwareAdapter(HardwareAdapter):
    def __init__(self) -> None:
        self.last_dispatched_queue_id: str | None = None

    def get_snapshot(self) -> HardwareSnapshot:
        return HardwareSnapshot(
            printer_connected=True,
            coin_acceptor_connected=True,
            sheet_sensor_connected=True,
            mode="simulated",
        )

    def dispatch_print_job(self, queue_id: str, expected_sheets: int) -> bool:
        self.last_dispatched_queue_id = queue_id
        return expected_sheets >= 1

    def simulate_coin_pulse(self, peso_value: int) -> int:
        if peso_value not in ACCEPTED_COINS_PHP:
            raise ValueError("Accepted Philippine coins are ₱1, ₱5, ₱10, or ₱20.")
        return peso_value
