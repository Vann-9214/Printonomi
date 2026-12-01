"""Abstract hardware adapter interfaces for Printer (CUPS), Coin Acceptor & Sheet Sensor."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class HardwareSnapshot:
    printer_connected: bool
    coin_acceptor_connected: bool
    sheet_sensor_connected: bool
    mode: str


@dataclass(frozen=True)
class PrintDispatchResult:
    accepted: bool
    cups_request_id: str | None = None
    message: str = ""


class HardwareAdapter(ABC):
    @abstractmethod
    def get_snapshot(self) -> HardwareSnapshot:
        """Return current hardware health flags."""

    @abstractmethod
    def dispatch_print_job(self, queue_id: str, expected_sheets: int) -> bool:
        """Dispatch a paid job to the print engine."""

    @abstractmethod
    def submit_pdf(
        self,
        *,
        job_id: str,
        queue_id: str,
        pdf_path: Path,
        copies: int,
        mono_only: bool,
    ) -> PrintDispatchResult:
        """Submit a staged PDF file to the printer backend."""

    @abstractmethod
    def is_cups_job_active(self, cups_request_id: str) -> bool:
        """Return True while the CUPS print job is still pending or printing."""

    @abstractmethod
    def simulate_coin_pulse(self, peso_value: int) -> int:
        """Validate and return accepted coin denomination in PHP."""
