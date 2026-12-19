"""Repeatable 5-minute judge demo seed & reset script for FINFORGE.

Uses synthetic data ONLY (zero real Aadhaar, PAN, or bank data):
  ₹50,000 principal | 12 months | 18.50% APR | ₹999 processing fee
"""

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

DEMO_LOAN_ID = "loan_judge_demo_50k"
DEMO_APPLICATION = {
    "loan_id": DEMO_LOAN_ID,
    "requested_amount": 50000,
    "tenure_months": 12,
    "monthly_income": 120000,
    "monthly_obligations": 24000,
    "repayment_history_ratio": 0.95,
}
DEMO_TERMS = {
    "principal_paise": 5000000,
    "apr_percent": "18.50",
    "tenure_months": 12,
    "emi_paise": 459600,
    "processing_fee_paise": 99900,
}


def main() -> None:
    client = TestClient(app)

    r_app = client.post(
        "/applications",
        json=DEMO_APPLICATION,
        headers={"x-demo-role": "borrower", "x-user-id": "usr_demo_borrower"},
    )
    r_risk = client.post(
        "/risk/predict",
        json=DEMO_APPLICATION,
        headers={"x-demo-role": "lender"},
    )
    r_dec = client.post(
        f"/loans/{DEMO_LOAN_ID}/decision",
        json={
            "decision": "APPROVED",
            "reason": "Synthetic demo approval: strong repayment history and low DTI.",
            "approved_amount_paise": DEMO_TERMS["principal_paise"],
            "apr_percent": DEMO_TERMS["apr_percent"],
            "tenure_months": DEMO_TERMS["tenure_months"],
            "emi_paise": DEMO_TERMS["emi_paise"],
            "processing_fee_paise": DEMO_TERMS["processing_fee_paise"],
        },
        headers={"x-demo-role": "lender"},
    )
    r_kfs = client.post(
        f"/loans/{DEMO_LOAN_ID}/kfs",
        json={"version": 1, **DEMO_TERMS},
        headers={"x-demo-role": "lender"},
    )

    print("=== FINFORGE 5-Minute Judge Demo Seed ===")
    print(f"Loan ID       : {DEMO_LOAN_ID}")
    print(f"Application   : HTTP {r_app.status_code}")
    print(f"ML Risk       : HTTP {r_risk.status_code} -> {r_risk.json().get('risk_band')} ({r_risk.json().get('risk_probability')})")
    print(f"Decision      : HTTP {r_dec.status_code}")
    print(f"KFS v1        : HTTP {r_kfs.status_code}")
    print(f"KFS Payload   : {json.dumps(r_kfs.json(), indent=2)}")


if __name__ == "__main__":
    main()

