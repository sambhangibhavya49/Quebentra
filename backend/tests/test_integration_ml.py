"""Integration tests for ML risk scoring inside FastAPI backend."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

EXPECTED_RISK_ASSESSMENT_KEYS = {
    "loan_id",
    "model_version",
    "risk_probability",
    "risk_band",
    "explanation_json",
    "evaluated_at",
}


def test_borrower_application_triggers_risk_assessment():
    payload = {
        "loan_id": "loan_demo_low_001",
        "requested_amount": 50000,
        "tenure_months": 24,
        "monthly_income": 150000,
        "monthly_obligations": 15000,
        "repayment_history_ratio": 0.98,
    }
    res = client.post(
        "/applications",
        json=payload,
        headers={"x-demo-role": "borrower"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "submitted"
    assert set(body["risk_assessment"].keys()) == EXPECTED_RISK_ASSESSMENT_KEYS
    assert body["risk_assessment"]["risk_band"] == "Low"


def test_lender_risk_predict_low_and_high_risk():
    low_payload = {
        "loan_id": "loan_demo_low_002",
        "requested_amount": 50000,
        "tenure_months": 24,
        "monthly_income": 150000,
        "monthly_obligations": 15000,
        "repayment_history_ratio": 0.98,
    }
    high_payload = {
        "loan_id": "loan_demo_high_002",
        "requested_amount": 200000,
        "tenure_months": 6,
        "monthly_income": 40000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.55,
    }

    res_low = client.post(
        "/risk/predict",
        json=low_payload,
        headers={"x-demo-role": "lender"},
    )
    res_high = client.post(
        "/risk/predict",
        json=high_payload,
        headers={"x-demo-role": "lender"},
    )

    assert res_low.status_code == 200
    assert res_high.status_code == 200

    low_data = res_low.json()
    high_data = res_high.json()

    assert low_data["risk_band"] == "Low"
    assert high_data["risk_band"] == "High"
    assert high_data["risk_probability"] > low_data["risk_probability"]
    assert "model_type" in low_data
    assert "test_metric" in low_data
    assert "synthetic demo data" in low_data["disclaimer"].lower()
    assert set(low_data["risk_assessment"].keys()) == EXPECTED_RISK_ASSESSMENT_KEYS


def test_role_enforcement_rejects_wrong_role():
    payload = {
        "loan_id": "loan_demo_auth_001",
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 100000,
        "monthly_obligations": 20000,
        "repayment_history_ratio": 0.90,
    }
    res = client.post(
        "/risk/predict",
        json=payload,
        headers={"x-demo-role": "borrower"},
    )
    assert res.status_code == 403
