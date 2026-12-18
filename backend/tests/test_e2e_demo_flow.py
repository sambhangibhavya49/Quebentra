"""End-to-end demo flow smoke test for FINFORGE."""

from fastapi.testclient import TestClient

from app.main import app
from app.verifier import verify_three_way_terms

client = TestClient(app)


def test_e2e_demo_flow():
    loan_id = "loan_demo_50k_12m"

    borrower = {
        "x-demo-role": "borrower",
        "x-user-id": "demo_borrower",
    }
    lender = {"x-demo-role": "lender"}

    app_payload = {
        "loan_id": loan_id,
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }

    # 1. Borrower application
    res_app = client.post(
        "/applications",
        json=app_payload,
        headers=borrower,
    )
    assert res_app.status_code == 200, res_app.text
    assert res_app.json()["status"] == "submitted"

    # 2. ML risk prediction
    res_risk = client.post(
        "/risk/predict",
        json=app_payload,
        headers=lender,
    )
    assert res_risk.status_code == 200, res_risk.text

    risk_data = res_risk.json()
    assert risk_data["risk_band"] == "LOW"
    assert "model_type" in risk_data
    assert "test_metric" in risk_data
    assert len(risk_data["explanation"]) == 3

    approved_terms = {
        "principal_paise": 5000000,
        "apr_percent": "18.50",
        "tenure_months": 12,
        "emi_paise": 459600,
        "processing_fee_paise": 99900,
    }

    # 3. Lender approval
    decision = client.post(
        f"/loans/{loan_id}/decision",
        json={
            "decision": "APPROVED",
            "approved_amount_paise": 5000000,
            "apr_percent": "18.50",
            "tenure_months": 12,
            "emi_paise": 459600,
            "processing_fee_paise": 99900,
        },
        headers=lender,
    )
    assert decision.status_code == 200, decision.text

    # 4. KFS generation
    kfs_response = client.post(
        f"/loans/{loan_id}/kfs",
        json={"version": 1, **approved_terms},
        headers=lender,
    )
    assert kfs_response.status_code == 200, kfs_response.text
    kfs = kfs_response.json()

    # 5. Borrower acceptance
    acceptance = client.post(
        f"/loans/{loan_id}/acceptance",
        json={
            "kfs_id": kfs["kfs_id"],
            "accepted": True,
            "signature": "demo_signature",
        },
        headers=borrower,
    )
    assert acceptance.status_code == 200, acceptance.text

    # 6. Deterministic tampering test
    tampered_agreement = {
        **approved_terms,
        "apr_percent": "21.00",
        "processing_fee_paise": 149900,
    }

    status, mismatches = verify_three_way_terms(
        approved_terms,
        approved_terms,
        tampered_agreement,
    )
    assert status == "BLOCKED"
    assert len(mismatches) == 2

    status, mismatches = verify_three_way_terms(
        approved_terms,
        approved_terms,
        approved_terms,
    )
    assert status == "PASS"
    assert mismatches == []

    # 7. Block disbursement before API verification
    blocked = client.post(
        f"/loans/{loan_id}/disburse",
        headers=lender,
    )
    assert blocked.status_code == 400

    # 8. Upload matching final agreement
    agreement = client.post(
        f"/loans/{loan_id}/agreement",
        json=approved_terms,
        headers=lender,
    )
    assert agreement.status_code == 200, agreement.text

    # 9. Run actual verification API
    verification = client.post(
        f"/loans/{loan_id}/verify",
        headers=lender,
    )
    assert verification.status_code == 200, verification.text
    assert verification.json()["status"] == "PASS"

    # 10. Disbursement after successful verification
    disbursement = client.post(
        f"/loans/{loan_id}/disburse",
        headers=lender,
    )
    assert disbursement.status_code == 200, disbursement.text
    assert disbursement.json()["status"] == "DISBURSED"


def test_negative_authorization_borrower_denied_lender_endpoint():
    payload = {
        "loan_id": "loan_other_borrower_999",
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }

    res = client.post(
        "/risk/predict",
        json=payload,
        headers={"x-demo-role": "borrower"},
    )
    assert res.status_code == 403