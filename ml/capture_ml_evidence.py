"""Read-only evidence capture script for FINFORGE AI/ML submission."""

import json
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
ML_DIR = ROOT_DIR / "ml"
EVIDENCE_PATH = ROOT_DIR / "docs" / "ML_EVIDENCE.md"

for p in (str(BACKEND_DIR), str(ML_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.main import app  # noqa: E402
from generate_data import FEATURES, generate_synthetic_data  # noqa: E402


def main() -> None:
    # 1. Run ML & integration tests (read-only)
    ml_test = subprocess.run(
        [sys.executable, "-m", "pytest", "test_ml.py", "-v"],
        cwd=ML_DIR,
        capture_output=True,
        text=True,
        check=True,
    )
    int_test = subprocess.run(
        [sys.executable, "-m", "pytest", "tests/test_integration_ml.py", "-v"],
        cwd=BACKEND_DIR,
        capture_output=True,
        text=True,
        check=True,
    )

    # 2. Inspect synthetic dataset shape & features
    df = generate_synthetic_data(n_rows=800, seed=42)

    # 3. Capture sample POST /risk/predict request & response
    client = TestClient(app)
    sample_req = {
        "loan_id": "loan_demo_50k_12m",
        "requested_amount": 50000,
        "tenure_months": 12,
        "monthly_income": 120000,
        "monthly_obligations": 24000,
        "repayment_history_ratio": 0.95,
    }
    res = client.post(
        "/risk/predict",
        json=sample_req,
        headers={"x-demo-role": "lender"},
    )
    res.raise_for_status()
    sample_resp = res.json()

    md = f"""# FINFORGE AI/ML Submission Evidence (`ML_EVIDENCE.md`)

## 1. Synthetic Dataset Summary
- **Shape:** `{df.shape[0]} rows x {df.shape[1]} columns`
- **Features (non-sensitive only):** `{", ".join(FEATURES)}`
- **PII / Protected Attributes:** None

## 2. Sample `POST /risk/predict` Request & Response
### Request
```json
{json.dumps(sample_req, indent=2)}
```

### Response
```json
{json.dumps(sample_resp, indent=2)}
```

## 3. Test Suite Output
### `ml/test_ml.py`
```text
{ml_test.stdout.strip()}
```

### `backend/tests/test_integration_ml.py`
```text
{int_test.stdout.strip()}
```
"""
    EVIDENCE_PATH.write_text(md, encoding="utf-8")
    print(f"Evidence saved to {EVIDENCE_PATH}")
    print(f"Dataset shape: {df.shape}, Test metric: {sample_resp['test_metric']}")


if __name__ == "__main__":
    main()
