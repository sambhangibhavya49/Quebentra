"""Pre-freeze compliance & integrity check for FINFORGE AI/ML module."""

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
ML_DIR = ROOT_DIR / "ml"

for p in (str(BACKEND_DIR), str(ML_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.main import app  # noqa: E402
from generate_data import FEATURES, generate_synthetic_data  # noqa: E402
from train_model import MODEL_PATH, train_and_save  # noqa: E402

FORBIDDEN_TERMS = {
    "aadhaar",
    "pan",
    "caste",
    "religion",
    "gender",
    "bank_account",
    "ifsc",
    "ssn",
    "phone",
    "email",
}

EXPECTED_RISK_ASSESSMENT_KEYS = {
    "loan_id",
    "model_version",
    "risk_probability",
    "risk_band",
    "explanation_json",
    "evaluated_at",
}


def check_no_sensitive_features() -> None:
    df = generate_synthetic_data(n_rows=800, seed=42)
    cols = {c.lower() for c in df.columns}
    for term in FORBIDDEN_TERMS:
        assert all(term not in col for col in cols), f"Forbidden term found: {term}"
    assert set(FEATURES).issubset(set(df.columns))


def check_deterministic_training() -> None:
    m1 = train_and_save(n_rows=800, seed=42)
    m2 = train_and_save(n_rows=800, seed=42)
    assert MODEL_PATH.exists(), "Saved model artifact missing"
    assert m1["metrics"] == m2["metrics"], "Training is not deterministic"


def check_endpoint_auth_and_schema() -> None:
    client = TestClient(app)
    payload = {
        "loan_id": "loan_readiness_001",
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }

    # Wrong role must be rejected
    res_forbidden = client.post(
        "/risk/predict", json=payload, headers={"x-demo-role": "borrower"}
    )
    assert res_forbidden.status_code == 403, "Expected 403 for borrower role"

    # Valid lender role succeeds and matches risk_assessments schema
    res_ok = client.post(
        "/risk/predict", json=payload, headers={"x-demo-role": "lender"}
    )
    assert res_ok.status_code == 200
    data = res_ok.json()
    assert set(data["risk_assessment"].keys()) == EXPECTED_RISK_ASSESSMENT_KEYS


def main() -> None:
    check_no_sensitive_features()
    check_deterministic_training()
    check_endpoint_auth_and_schema()
    print("ALL ML READINESS CHECKS PASSED.")


if __name__ == "__main__":
    main()
