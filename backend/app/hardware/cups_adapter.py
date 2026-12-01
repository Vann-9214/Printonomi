"""CUPS hardware adapter for Raspberry Pi USB printers (e.g., Epson L3210 via lp / lpstat)."""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

from .base import HardwareAdapter, HardwareSnapshot, PrintDispatchResult
from .simulator import ACCEPTED_COINS_PHP

REQUEST_ID_RE = re.compile(r"request id is\s+(\S+)", re.IGNORECASE)


class CupsHardwareAdapter(HardwareAdapter):
    def __init__(self, printer_name: str = "") -> None:
        self.printer_name = printer_name.strip()

    def _printer_flag(self) -> list[str]:
        if self.printer_name and self.printer_name.lower() not in ("auto", "default"):
            return ["-d", self.printer_name]
        return []

    def get_snapshot(self) -> HardwareSnapshot:
        has_lp = shutil.which("lp") is not None
        printer_ok = False
        if has_lp:
            try:
                proc = subprocess.run(
                    ["lpstat", "-p", *([self.printer_name] if self._printer_flag() else [])],
                    capture_output=True,
                    text=True,
                    timeout=5,
                )
                printer_ok = proc.returncode == 0 and bool(proc.stdout.strip())
            except Exception:
                printer_ok = False
        return HardwareSnapshot(
            printer_connected=printer_ok,
            coin_acceptor_connected=False,
            sheet_sensor_connected=False,
            mode="cups",
        )

    def dispatch_print_job(self, queue_id: str, expected_sheets: int) -> bool:
        return expected_sheets >= 1

    def submit_pdf(
        self,
        *,
        job_id: str,
        queue_id: str,
        pdf_path: Path,
        copies: int,
        mono_only: bool,
    ) -> PrintDispatchResult:
        if shutil.which("lp") is None:
            return PrintDispatchResult(
                accepted=False,
                message="CUPS 'lp' command not found. Run setup-cups-epson.sh on the Pi.",
            )

        cmd = [
            "lp",
            *self._printer_flag(),
            "-n",
            str(max(1, copies)),
            "-t",
            f"Printonomi-{queue_id}",
            "-o",
            "media=A4",
            "-o",
            "fit-to-page",
        ]
        if mono_only:
            cmd.extend(["-o", "ColorModel=Gray", "-o", "print-color-mode=monochrome"])
        cmd.append(str(pdf_path))

        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        except Exception as exc:
            return PrintDispatchResult(accepted=False, message=f"Failed to invoke lp: {exc}")

        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "Unknown CUPS error").strip()
            return PrintDispatchResult(accepted=False, message=err)

        match = REQUEST_ID_RE.search(proc.stdout or "")
        req_id = match.group(1) if match else f"CUPS-{queue_id}"
        return PrintDispatchResult(
            accepted=True,
            cups_request_id=req_id,
            message=(proc.stdout or "").strip(),
        )

    def is_cups_job_active(self, cups_request_id: str) -> bool:
        if shutil.which("lpstat") is None:
            return False
        try:
            proc = subprocess.run(
                ["lpstat", "-W", "not-completed", "-o"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if proc.returncode != 0:
                return False
            return cups_request_id in proc.stdout
        except Exception:
            return False

    def simulate_coin_pulse(self, peso_value: int) -> int:
        if peso_value not in ACCEPTED_COINS_PHP:
            raise ValueError("Accepted Philippine coins are ₱1, ₱5, ₱10, or ₱20.")
        return peso_value
