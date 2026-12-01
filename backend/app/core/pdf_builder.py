"""Builds the exact A4 printable PDF subset inside the RAM staging directory."""

from __future__ import annotations

import io
from pathlib import Path

from pypdf import PdfReader, PdfWriter


def build_printable_pdf(
    *,
    raw_pdf_bytes: bytes,
    selected_pages: list[int],
    output_path: Path,
) -> Path:
    """Extract only the requested 1-based page numbers into a clean temporary PDF."""
    reader = PdfReader(io.BytesIO(raw_pdf_bytes))
    writer = PdfWriter()

    total = len(reader.pages)
    for page_num in sorted(set(selected_pages)):
        if 1 <= page_num <= total:
            writer.add_page(reader.pages[page_num - 1])

    if len(writer.pages) == 0:
        raise ValueError("No valid pages found to print.")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("wb") as fh:
        writer.write(fh)
    return output_path
