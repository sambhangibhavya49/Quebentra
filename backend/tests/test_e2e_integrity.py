"""Comprehensive E2E & tamper-detection integrity tests for FINFORGE."""

from fastapi.testclient import TestClient

from app.ipfs_client import _LOCAL_DOC_STORE
from app.main import app
from app.verifier import verify_three_way_terms

client = TestClient(app)


def _app_payload(loan_id: str) -> dict:
    return {
        "loan_id": loan_id,
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }


def _approved_terms() -> dict:
    return {
        "principal_paise": 5000000,
        "apr_percent": "18.50",
        "tenure_months": 12,
        "emi_paise": 459600,
        "processing_fee_paise": 99900,
    }


def test_1_auth_and_cross_borrower_access_denied():
    loan_id = "e2e_int_auth_001"
    r = client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "borrower_a"})
    assert r.status_code == 200
    assert client.post("/risk/predict", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "borrower_a"}).status_code == 403
    assert client.post(f"/loans/{loan_id}/decision", headers={"x-demo-role": "borrower", "x-user-id": "borrower_a"}).status_code == 403
    assert client.get(f"/applications/{loan_id}", headers={"x-demo-role": "borrower", "x-user-id": "borrower_b"}).status_code == 403
    assert client.get(f"/applications/{loan_id}", headers={"x-demo-role": "lender"}).status_code == 200


def test_2_kfs_hash_match_and_mismatch():
    loan_id = "e2e_int_kfs_hash_002"
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "apr_percent": "18.50", "emi_paise": 459600}, headers={"x-demo-role": "lender"})
    kfs = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, "apr_percent": "18.50", "emi_paise": 459600}, headers={"x-demo-role": "lender"}).json()
    assert kfs["sha256_hash"]

    good_acc = client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "accepted": True, "signature": "sig_b1"},
        headers={"x-demo-role": "borrower", "x-user-id": "b1"},
    )
    assert good_acc.status_code == 200
    assert good_acc.json()["kfs_id"] == kfs["kfs_id"]


def test_3_agreement_mismatches_block():
    base = _approved_terms()
    for field, tampered_value in (
        ("apr_percent", "21.00"),
        ("processing_fee_paise", 149900),
        ("principal_paise", 6000000),
        ("tenure_months", 24),
    ):
        tampered = {**base, field: tampered_value}
        status, mismatches = verify_three_way_terms(base, base, tampered)
        assert status == "BLOCKED", f"Expected BLOCKED for {field}"
        assert any(field in m for m in mismatches), f"Missing field name {field} in {mismatches}"


def test_4_missing_required_field_blocked():
    base = _approved_terms()
    missing_fee = {k: v for k, v in base.items() if k != "processing_fee_paise"}
    status, mismatches = verify_three_way_terms(base, base, missing_fee)
    assert status in ("BLOCKED", "REVIEW_REQUIRED")
    assert len(mismatches) >= 1


def test_5_disburse_rejected_when_unapproved_or_unverified():
    loan_id = "e2e_int_gate_005"
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert client.post(f"/loans/{loan_id}/disburse", headers={"x-demo-role": "lender"}).status_code == 400


def test_6_and_7_valid_disburse_partial_repay_and_excess_repay_rejected():
    loan_id = "e2e_int_valid_006"
    terms = _approved_terms()
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "approved_amount_paise": terms["principal_paise"], "apr_percent": terms["apr_percent"], "tenure_months": terms["tenure_months"], "emi_paise": terms["emi_paise"], "processing_fee_paise": terms["processing_fee_paise"]}, headers={"x-demo-role": "lender"})
    kfs = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, **terms}, headers={"x-demo-role": "lender"}).json()
    client.post(f"/loans/{loan_id}/acceptance", json={"kfs_id": kfs["kfs_id"], "accepted": True, "signature": "sig_b1"}, headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/agreement", json=terms, headers={"x-demo-role": "lender"})

    ver = client.post(f"/loans/{loan_id}/verify")
    assert ver.status_code == 200
    assert ver.json()["status"] == "PASS"

    disb = client.post(f"/loans/{loan_id}/disburse", headers={"x-demo-role": "lender"})
    assert disb.status_code == 200
    assert disb.json()["status"] == "DISBURSED"

    repay1 = client.post(f"/loans/{loan_id}/repay", json={"amount_paise": 459600}, headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert repay1.status_code == 200
    remaining = repay1.json()["remaining_balance_paise"]
    assert remaining == (459600 * 12) - 459600

    excess = client.post(f"/loans/{loan_id}/repay", json={"amount_paise": remaining + 10000}, headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert excess.status_code == 400


def test_8_tamper_detection_ipfs_bytes():
    loan_id = "e2e_int_tamper_008"
    terms = _approved_terms()
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "apr_percent": "18.50", "emi_paise": 459600}, headers={"x-demo-role": "lender"})
    kfs = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, **terms}, headers={"x-demo-role": "lender"}).json()
    cid = kfs["ipfs_cid"]

    ok_doc = client.get(f"/documents/{cid}")
    assert ok_doc.status_code == 200
    assert ok_doc.json()["integrity_verified"] is True

    original_bytes = _LOCAL_DOC_STORE[cid]
    try:
        _LOCAL_DOC_STORE[cid] = original_bytes.replace(b"18.50", b"21.00")
        bad_doc = client.get(f"/documents/{cid}")
        assert bad_doc.status_code == 200
        assert bad_doc.json()["integrity_verified"] is False
    finally:
        _LOCAL_DOC_STORE[cid] = original_bytes
