"""End-to-end 5-minute demo flow smoke test for FINFORGE."""

from fastapi.testclient import TestClient

from app.main import app
from app.verifier import verify_three_way_terms

client = TestClient(app)


def test_e2e_demo_flow():
    loan_id = "loan_demo_50k_12m"
    app_payload = {
        "loan_id": loan_id,
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }

    # 1. Borrower submits synthetic application
    res_app = client.post(
        "/applications",
        json=app_payload,
        headers={"x-demo-role": "borrower"},
    )
    assert res_app.status_code == 200
    assert res_app.json()["status"] == "submitted"

    # 2. Lender runs ML risk prediction
    res_risk = client.post(
        "/risk/predict",
        json=app_payload,
        headers={"x-demo-role": "lender"},
    )
    assert res_risk.status_code == 200
    risk_data = res_risk.json()
    assert risk_data["risk_band"] == "Low"
    assert "model_type" in risk_data
    assert "test_metric" in risk_data
    assert len(risk_data["explanation"]) == 3

    # 3. Lender approves & generates KFS v1
    assert client.post(f"/loans/{loan_id}/decision").status_code == 200
    assert client.post(f"/loans/{loan_id}/kfs").status_code == 200

    # 4. Borrower accepts KFS v1
    assert client.post(f"/loans/{loan_id}/acceptance").status_code == 200

    # 5. Deterministic 3-way verification: tampered vs matching
    approved_terms = {
        "principal_paise": 5000000,
        "apr_percent": "18.50",
        "tenure_months": 12,
        "emi_paise": 459600,
        "processing_fee_paise": 99900,
    }
    kfs_terms = {**approved_terms}
    tampered_agreement = {
        **approved_terms,
        "apr_percent": "21.00",
        "processing_fee_paise": 149900,
    }

    status_blocked, mismatches = verify_three_way_terms(
        approved_terms, kfs_terms, tampered_agreement
    )
    assert status_blocked == "BLOCKED"
    assert len(mismatches) == 2

    status_pass, mismatches_pass = verify_three_way_terms(
        approved_terms, kfs_terms, approved_terms
    )
    assert status_pass == "PASS"
    assert mismatches_pass == []

    # 6. Simulated disbursement after PASS
    res_disburse = client.post(f"/loans/{loan_id}/disburse")
    assert res_disburse.status_code == 200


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
