"""Unit tests for Printonomi pricing formula, disjoint pages, 31-char Job PINs, and Queue ID rejection."""

from __future__ import annotations

import pytest

from app.core.identifiers import (
    PIN_ALPHABET,
    generate_job_pin,
    is_queue_id_input,
    is_valid_job_pin_format,
)
from app.core.pricing import PricingValidationError, calculate_job_pricing


def test_pricing_formula_spec_example():
    # Default rates: ₱2.00 B&W, ₱5.00 Color; Pages 1-5 B&W, Page 6 Color, Copies = 2 -> ₱30.00
    result = calculate_job_pricing(
        total_pdf_pages=6,
        bw_pages=[1, 2, 3, 4, 5],
        color_pages=[6],
        copies=2,
        unit_bw_price=2.0,
        unit_color_price=5.0,
        supports_color=True,
        payment_method="coins",
    )
    assert result.total_price == 30.0
    assert result.expected_sheets == 12

    cashless = calculate_job_pricing(
        total_pdf_pages=6,
        bw_pages=[1, 2, 3, 4, 5],
        color_pages=[6],
        copies=2,
        unit_bw_price=2.0,
        unit_color_price=5.0,
        supports_color=True,
        payment_method="cashless",
    )
    assert cashless.total_price == 30.0
    assert cashless.expected_sheets == 13  # +1 Queue ID cover sheet


def test_pricing_rejects_overlap_oob_and_disabled_color():
    with pytest.raises(PricingValidationError):
        calculate_job_pricing(
            total_pdf_pages=5,
            bw_pages=[1, 2],
            color_pages=[2, 3],
            copies=1,
            unit_bw_price=2.0,
            unit_color_price=5.0,
            supports_color=True,
            payment_method="coins",
        )

    with pytest.raises(PricingValidationError):
        calculate_job_pricing(
            total_pdf_pages=5,
            bw_pages=[1],
            color_pages=[2],
            copies=1,
            unit_bw_price=2.0,
            unit_color_price=5.0,
            supports_color=False,
            payment_method="coins",
        )


def test_pin_alphabet_and_queue_id_rejection():
    assert len(PIN_ALPHABET) == 31
    for forbidden in ("0", "O", "1", "I", "L"):
        assert forbidden not in PIN_ALPHABET

    for _ in range(100):
        pin = generate_job_pin()
        assert len(pin) == 6
        assert is_valid_job_pin_format(pin)

    assert is_queue_id_input("Q-104") is True
    assert is_queue_id_input("q105") is True
    assert is_queue_id_input("7K3M9P") is False
