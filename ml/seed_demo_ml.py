"""Idempotent demo seed & reset script for FINFORGE 5-minute judge demo."""

import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.risk_service import RiskPredictRequest, evaluate_and_persist_risk  # noqa: E402

DEMO_APPLICATION = RiskPredictRequest(
    loan_id="loan_demo_50k_12m",
    requested_amount=50000.0,
    tenure_months=12,
    monthly_income=120000.0,
    monthly_obligations=24000.0,
    repayment_history_ratio=0.95,
)


def main() -> None:
    result = evaluate_and_persist_risk(DEMO_APPLICATION)
    print("=== FINFORGE Demo ML Seed (₹50,000 / 12 Months) ===")
    print(f"loan_id         : {result['loan_id']}")
    print(f"model_version   : {result['model_version']}")
    print(f"risk_probability: {result['risk_probability']}")
    print(f"risk_band       : {result['risk_band']}")
    print(f"test_metric     : {json.dumps(result['test_metric'])}")
    print("top_factors     :")
    for factor in result["explanation"]:
        print(f"  - {factor['feature']}: {factor['impact']} ({factor['direction']})")


if __name__ == "__main__":
    main()
