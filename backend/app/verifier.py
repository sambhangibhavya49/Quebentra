"""Deterministic normalizer (paise / Decimal) & 3-way comparison."""

from decimal import Decimal, InvalidOperation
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
        if None in vals:
            return "REVIEW_REQUIRED", [f"Missing required field: {field}"]
        if len(vals) > 1:
            mismatches.append(f"Mismatch in {field}: {vals}")

    raw_aprs = (approved.get("apr_percent"), kfs.get("apr_percent"), agreement.get("apr_percent"))
    parsed_aprs: set[Decimal] = set()
    for raw in raw_aprs:
        if raw is None or str(raw).strip() == "" or str(raw).strip().upper() == "MISSING":
            return "REVIEW_REQUIRED", ["Missing or unparseable required field: apr_percent"]
        try:
            parsed_aprs.add(normalize_apr(raw))
        except (InvalidOperation, ValueError):
            return "REVIEW_REQUIRED", [f"Unparseable apr_percent: {raw!r}"]

    if len(parsed_aprs) > 1:
        mismatches.append(f"Mismatch in apr_percent: {[str(a) for a in parsed_aprs]}")

    if mismatches:
        return "BLOCKED", mismatches
    return "PASS", []
