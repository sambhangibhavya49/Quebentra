"""Deterministic normalizer (paise / Decimal) & 3-way comparison stub."""

from decimal import Decimal
from typing import Literal


def normalize_apr(apr: str | float | Decimal) -> Decimal:
    return Decimal(str(apr)).quantize(Decimal("0.01"))


def verify_three_way_terms(
    approved: dict,
    kfs: dict,
    agreement: dict,
) -> tuple[Literal["PASS", "BLOCKED", "REVIEW_REQUIRED"], list[str]]:
    """Compare Approved Terms, KFS, and Final Agreement deterministically."""
    mismatches: list[str] = []

    for field in ("principal_paise", "tenure_months", "emi_paise", "processing_fee_paise"):
        vals = {approved.get(field), kfs.get(field), agreement.get(field)}
        if len(vals) > 1:
            mismatches.append(f"Mismatch in {field}: {vals}")

    aprs = {
        normalize_apr(approved.get("apr_percent", "0")),
        normalize_apr(kfs.get("apr_percent", "0")),
        normalize_apr(agreement.get("apr_percent", "0")),
    }
    if len(aprs) > 1:
        mismatches.append(f"Mismatch in apr_percent: {[str(a) for a in aprs]}")

    if mismatches:
        return "BLOCKED", mismatches
    return "PASS", []
