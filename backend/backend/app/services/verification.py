"""Deterministic Three-Way Verification Engine for KFS, Acceptance, and Agreement."""

from typing import Any
from app.schemas import VerificationResult

MONETARY_FIELDS = ("principal", "processing_fee", "emi", "penal_charges")
APR_FIELDS = ("apr",)
TENURE_FIELDS = ("tenure",)


def _to_paise(value: Any) -> int:
    """Normalize monetary value to integer paise."""
    if value is None:
        raise ValueError("missing")
    return int(round(float(value) * 100))


def _to_apr(value: Any) -> float:
    """Normalize APR to fixed 4-decimal percentage."""
    if value is None:
        raise ValueError("missing")
    return round(float(value), 4)


def _to_months(value: Any) -> int:
    """Normalize tenure to explicit integer months."""
    if value is None:
        raise ValueError("missing")
    return int(value)


def normalize_terms(terms: dict[str, Any]) -> dict[str, Any]:
    """Normalize all material KFS/Agreement fields into canonical comparable types."""
    normalized: dict[str, Any] = {}
    lower_map = {k.lower(): v for k, v in terms.items()}

    for field in MONETARY_FIELDS:
        normalized[field] = _to_paise(lower_map.get(field))
    for field in APR_FIELDS:
        normalized[field] = _to_apr(lower_map.get(field))
    for field in TENURE_FIELDS:
        normalized[field] = _to_months(lower_map.get(field))
    return normalized


def run_three_way_verification(
    kfs_terms: dict[str, Any],
    agreement_terms: dict[str, Any],
    kfs_hash: str,
    accepted_hash: str,
    agreement_hash: str,
) -> tuple[VerificationResult, dict[str, Any]]:
    """Compare KFS, accepted hash, and executed agreement terms deterministically."""
    differences: dict[str, Any] = {}

    if kfs_hash != accepted_hash:
        differences["accepted_hash"] = {"expected": kfs_hash, "observed": accepted_hash}
    if kfs_hash != agreement_hash:
        differences["agreement_hash"] = {"expected": kfs_hash, "observed": agreement_hash}

    try:
        norm_kfs = normalize_terms(kfs_terms)
    except (ValueError, TypeError) as exc:
        differences["kfs_parse_error"] = {"expected": "valid_terms", "observed": str(exc)}
        return "BLOCKED", differences

    try:
        norm_agreement = normalize_terms(agreement_terms)
    except (ValueError, TypeError) as exc:
        differences["agreement_parse_error"] = {"expected": "valid_terms", "observed": str(exc)}
        return "BLOCKED", differences

    for field in (*MONETARY_FIELDS, *APR_FIELDS, *TENURE_FIELDS):
        if norm_kfs[field] != norm_agreement[field]:
            differences[field] = {
                "expected": norm_kfs[field],
                "observed": norm_agreement[field],
            }

    if differences:
        return "BLOCKED", differences
    return "PASS", {}
