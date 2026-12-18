"""One-command live demo backup script for FINFORGE AI/ML."""

import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

DEMO_PAYLOAD = {
    "loan_id": "loan_demo_50k_12m",
    "requested_amount": 50000,
    "tenure_months": 12,
    "monthly_income": 120000,
    "monthly_obligations": 24000,
    "repayment_history_ratio": 0.95,
}


def main() -> None:
    client = TestClient(app)
    res = client.post(
        "/risk/predict",
        json=DEMO_PAYLOAD,
        headers={"x-demo-role": "lender"},
    )
    res.raise_for_status()
    data = res.json()

    print("============================================================")
    print("  FINFORGE AI/ML LIVE DEMO BACKUP OUTPUT")
    print("============================================================")
    print(f"Loan ID          : {data['loan_id']}")
    print(f"Risk Band        : {data['risk_band']}")
    print(f"Risk Probability : {data['risk_probability']}")
    print(f"Model Type       : {data['model_type']} ({data['model_version']})")
    print(f"Test Metrics     : {json.dumps(data['test_metric'])}")
    print("Top Contributing Factors:")
    for f in data["explanation"]:
        print(f"  - {f['feature']}: {f['impact']} ({f['direction']})")
    print(f"Disclaimer       : {data['disclaimer']}")
    print("============================================================")


if __name__ == "__main__":
    main()
