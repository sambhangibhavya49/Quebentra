"""Comprehensive regression tests for FINFORGE loan lifecycle on fix/member4-backend-lifecycle."""

from fastapi.testclient import TestClient
from app.main import app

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


def test_valid_full_lifecycle():
    loan_id = "loan_valid_flow_001"
    r1 = client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert r1.status_code == 200

    r2 = client.post(
        f"/loans/{loan_id}/decision",
        json={"decision": "APPROVED", "approved_amount_paise": 5000000, "apr_percent": "18.50", "tenure_months": 12, "emi_paise": 459600, "processing_fee_paise": 99900},
        headers={"x-demo-role": "lender"},
    )
    assert r2.status_code == 200

    r3 = client.post(
        f"/loans/{loan_id}/kfs",
        json={"version": 1, "principal_paise": 5000000, "apr_percent": "18.50", "tenure_months": 12, "emi_paise": 459600, "processing_fee_paise": 99900},
        headers={"x-demo-role": "lender"},
    )
    assert r3.status_code == 200
    kfs = r3.json()
    assert kfs["storage_mode"] in ("ipfs", "local_fallback")

    r4 = client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "accepted": True, "signature": "sig_b1"},
        headers={"x-demo-role": "borrower", "x-user-id": "b1"},
    )
    assert r4.status_code == 200

    r5 = client.post(
        f"/loans/{loan_id}/agreement",
        json={"principal_paise": 5000000, "apr_percent": "18.50", "tenure_months": 12, "emi_paise": 459600, "processing_fee_paise": 99900},
        headers={"x-demo-role": "lender"},
    )
    assert r5.status_code == 200

    r6 = client.post(f"/loans/{loan_id}/verify")
    assert r6.status_code == 200
    assert r6.json()["status"] == "PASS"

    r7 = client.post(f"/loans/{loan_id}/disburse", headers={"x-demo-role": "lender"})
    assert r7.status_code == 200
    assert r7.json()["status"] == "DISBURSED"

    r8 = client.post(f"/loans/{loan_id}/repay", json={"amount_paise": 459600}, headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert r8.status_code == 200
    assert r8.json()["remaining_balance_paise"] == (459600 * 12) - 459600

    r9 = client.get(f"/loans/{loan_id}/timeline")
    assert r9.status_code == 200
    assert len(r9.json()["events"]) >= 6

    r10 = client.get(f"/documents/{kfs['ipfs_cid']}")
    assert r10.status_code == 200
    assert r10.json()["integrity_verified"] is True


def test_tampered_apr_blocks_disbursement():
    loan_id = "loan_tampered_apr_002"
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "apr_percent": "18.50", "emi_paise": 459600}, headers={"x-demo-role": "lender"})
    kfs = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, "apr_percent": "18.50", "emi_paise": 459600}, headers={"x-demo-role": "lender"}).json()
    client.post(f"/loans/{loan_id}/acceptance", json={"kfs_id": kfs["kfs_id"], "signature": "sig"}, headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    client.post(f"/loans/{loan_id}/agreement", json={"principal_paise": 5000000, "apr_percent": "21.00", "tenure_months": 12, "emi_paise": 459600, "processing_fee_paise": 99900}, headers={"x-demo-role": "lender"})

    ver = client.post(f"/loans/{loan_id}/verify")
    assert ver.json()["status"] == "BLOCKED"
    assert client.post(f"/loans/{loan_id}/disburse", headers={"x-demo-role": "lender"}).status_code == 400


def test_wrong_role_and_cross_borrower_access():
    loan_id = "loan_auth_003"
    client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"})
    assert client.post(f"/loans/{loan_id}/decision", headers={"x-demo-role": "borrower"}).status_code == 403
    assert client.get(f"/applications/{loan_id}", headers={"x-demo-role": "borrower", "x-user-id": "b2"}).status_code == 403


def test_duplicate_loan_id_and_invalid_repayments():
    loan_id = "loan_dup_repay_004"
    assert client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"}).status_code == 200
    assert client.post("/applications", json=_app_payload(loan_id), headers={"x-demo-role": "borrower", "x-user-id": "b1"}).status_code == 409
    assert client.post(f"/loans/{loan_id}/disburse", headers={"x-demo-role": "lender"}).status_code == 400
    assert client.post(f"/loans/{loan_id}/repay", json={"amount_paise": 1000}, headers={"x-demo-role": "borrower", "x-user-id": "b1"}).status_code == 400
