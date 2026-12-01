"""Abstract hardware adapter interfaces for Printer (CUPS), Coin Acceptor & Sheet Sensor."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class HardwareSnapshot:
    printer_connected: bool
    coin_acceptor_connected: bool
    sheet_sensor_connected: bool
    mode: str


class HardwareAdapter(ABC):
    @abstractmethod
    def get_snapshot(self) -> HardwareSnapshot:
        """Return current hardware health flags."""

    @abstractmethod
    def dispatch_print_job(self, queue_id: str, expected_sheets: int) -> bool:
        """Dispatch a paid job to the print engine."""

    @abstractmethod
    def simulate_coin_pulse(self, peso_value: int) -> int:
        """Validate and return accepted coin denomination in PHP."""
