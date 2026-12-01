"""Server-side PDF magic-byte, size, and readable page count validator."""

from __future__ import annotations

import io
from dataclasses import dataclass

from pypdf import PdfReader


class PdfValidationError(ValueError):
    """Raised when an uploaded file fails PDF validation."""


@dataclass(frozen=True)
class ValidatedPdfInfo:
    filename: str
    size_bytes: int
    total_pages: int


def validate_pdf_bytes(
    *,
    filename: str,
    content: bytes,
    max_upload_mb: int,
) -> ValidatedPdfInfo:
    clean_name = (filename or "document.pdf").strip()
    if not clean_name.lower().endswith(".pdf"):
        raise PdfValidationError("Only PDF (.pdf) documents are supported.")

    size_bytes = len(content)
    if size_bytes == 0:
        raise PdfValidationError("The uploaded PDF file is empty (0 bytes).")

    max_bytes = max_upload_mb * 1024 * 1024
    if size_bytes > max_bytes:
        raise PdfValidationError(f"PDF exceeds the {max_upload_mb} MB upload limit.")

    if not content.startswith(b"%PDF-"):
        raise PdfValidationError("Invalid file signature: missing %PDF- header.")

    try:
        reader = PdfReader(io.BytesIO(content))
        if reader.is_encrypted:
            raise PdfValidationError("Password-protected or encrypted PDFs cannot be printed.")
        total_pages = len(reader.pages)
    except PdfValidationError:
        raise
    except Exception as exc:  # pragma: no cover - defensive parse handling
        raise PdfValidationError(f"Corrupted or unreadable PDF file: {exc}") from exc

    if total_pages < 1 or total_pages > 1000:
        raise PdfValidationError("PDF must contain between 1 and 1000 pages.")

    return ValidatedPdfInfo(
        filename=clean_name[:255],
        size_bytes=size_bytes,
        total_pages=total_pages,
    )
