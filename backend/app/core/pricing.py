"""Disjoint page-set validation and centavo-accurate Printonomi pricing formula."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


class PricingValidationError(ValueError):
    """Raised when page selections, copies, or color support constraints are invalid."""


@dataclass(frozen=True)
class PricingBreakdown:
    bw_pages: list[int]
    color_pages: list[int]
    copies: int
    unit_bw_price: float
    unit_color_price: float
    total_price: float
    expected_sheets: int


def calculate_job_pricing(
    *,
    total_pdf_pages: int,
    bw_pages: list[int],
    color_pages: list[int],
    copies: int,
    unit_bw_price: float,
    unit_color_price: float,
    supports_color: bool,
    payment_method: str,
) -> PricingBreakdown:
    if total_pdf_pages < 1 or total_pdf_pages > 1000:
        raise PricingValidationError("total_pdf_pages must be between 1 and 1000.")
    if copies < 1 or copies > 99:
        raise PricingValidationError("copies must be between 1 and 99.")

    bw_set = sorted(set(bw_pages))
    color_set = sorted(set(color_pages))

    if not supports_color and color_set:
        raise PricingValidationError("Color printing is currently disabled by the Operator.")

    if not bw_set and not color_set:
        raise PricingValidationError("At least one page must be selected to print.")

    if set(bw_set) & set(color_set):
        raise PricingValidationError("Pages cannot be assigned to both B&W and Color simultaneously.")

    for page in bw_set + color_set:
        if page < 1 or page > total_pdf_pages:
            raise PricingValidationError(
                f"Page {page} is out of bounds for a {total_pdf_pages}-page document."
            )

    bw_cost = Decimal(len(bw_set)) * Decimal(str(unit_bw_price))
    color_cost = Decimal(len(color_set)) * Decimal(str(unit_color_price))
    total = ((bw_cost + color_cost) * Decimal(copies)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    if total <= Decimal("0.00"):
        raise PricingValidationError("Calculated total price must be greater than zero.")

    # Remote e-wallet jobs prepend 1 Queue ID cover sheet; walk-in coin jobs skip it.
    cover_sheet = 1 if payment_method == "cashless" else 0
    expected_sheets = (len(bw_set) + len(color_set)) * copies + cover_sheet

    return PricingBreakdown(
        bw_pages=bw_set,
        color_pages=color_set,
        copies=copies,
        unit_bw_price=float(Decimal(str(unit_bw_price)).quantize(Decimal("0.01"))),
        unit_color_price=float(Decimal(str(unit_color_price)).quantize(Decimal("0.01"))),
        total_price=float(total),
        expected_sheets=expected_sheets,
    )
