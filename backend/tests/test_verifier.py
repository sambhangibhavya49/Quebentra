"""Pytest stub for deterministic verification and tamper-detection tests."""

from app.verifier import verify_three_way_terms


def test_matching_terms_pass():
    terms = {
        "principal_paise": 50000000,
        "apr_percent": "12.50",
        "tenure_months": 24,
        "emi_paise": 2365370,
        "processing_fee_paise": 500000,
    }
    status, mismatches = verify_three_way_terms(terms, terms, terms)
    assert status == "PASS"
    assert mismatches == []


def test_tampered_apr_blocked():
    base = {
        "principal_paise": 50000000,
        "apr_percent": "12.50",
        "tenure_months": 24,
        "emi_paise": 2365370,
        "processing_fee_paise": 500000,
    }
    tampered = {**base, "apr_percent": "14.50"}
    status, mismatches = verify_three_way_terms(base, base, tampered)
    assert status == "BLOCKED"
    assert len(mismatches) == 1
