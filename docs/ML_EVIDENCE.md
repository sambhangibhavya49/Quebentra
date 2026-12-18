# FINFORGE AI/ML Submission Evidence (`ML_EVIDENCE.md`)

## 1. Synthetic Dataset Summary
- **Shape:** `800 rows x 6 columns`
- **Features (non-sensitive only):** `monthly_income, monthly_obligations, requested_emi_to_income_ratio, repayment_history_ratio, existing_debt_to_income_ratio`
- **PII / Protected Attributes:** None

## 2. Sample `POST /risk/predict` Request & Response
### Request
```json
{
  "loan_id": "loan_demo_50k_12m",
  "requested_amount": 50000,
  "tenure_months": 12,
  "monthly_income": 120000,
  "monthly_obligations": 24000,
  "repayment_history_ratio": 0.95
}
```

### Response
```json
{
  "loan_id": "loan_demo_50k_12m",
  "model_version": "v1.0.0-synthetic-logreg",
  "model_type": "StandardScaler + LogisticRegression",
  "risk_probability": 0.0,
  "risk_band": "Low",
  "test_metric": {
    "accuracy": 0.8875,
    "roc_auc": 0.9649,
    "f1": 0.9032
  },
  "explanation": [
    {
      "feature": "requested_emi_to_income_ratio",
      "impact": -5.4485,
      "direction": "decreases_risk"
    },
    {
      "feature": "repayment_history_ratio",
      "impact": -4.7281,
      "direction": "decreases_risk"
    },
    {
      "feature": "existing_debt_to_income_ratio",
      "impact": -1.8445,
      "direction": "decreases_risk"
    }
  ],
  "disclaimer": "Outputs use synthetic demo data only and are not real credit policy. The lender remains the sole decision-maker.",
  "risk_assessment": {
    "loan_id": "loan_demo_50k_12m",
    "model_version": "v1.0.0-synthetic-logreg",
    "risk_probability": 0.0,
    "risk_band": "Low",
    "explanation_json": [
      {
        "feature": "requested_emi_to_income_ratio",
        "impact": -5.4485,
        "direction": "decreases_risk"
      },
      {
        "feature": "repayment_history_ratio",
        "impact": -4.7281,
        "direction": "decreases_risk"
      },
      {
        "feature": "existing_debt_to_income_ratio",
        "impact": -1.8445,
        "direction": "decreases_risk"
      }
    ],
    "evaluated_at": "2026-12-18T08:13:05.828670+00:00"
  }
}
```

## 3. Test Suite Output
### `ml/test_ml.py`
```text
============================= test session starts =============================
platform win32 -- Python 3.13.6, pytest-9.2.0, pluggy-1.7.0 -- C:\Users\bhavy\AppData\Local\Programs\Python\Python313\python.exe
cachedir: .pytest_cache
rootdir: C:\Users\bhavy\OneDrive\Desktop\24hours hackthon\ml
plugins: anyio-4.14.2, platformdirs-4.16.0
collecting ... collected 2 items

test_ml.py::test_training_and_artifact_load PASSED                       [ 50%]
test_ml.py::test_predict_low_risk_and_high_risk PASSED                   [100%]

============================== warnings summary ===============================
..\..\..\..\AppData\Local\Programs\Python\Python313\Lib\site-packages\anyio\pytest_plugin.py:14
  C:\Users\bhavy\AppData\Local\Programs\Python\Python313\Lib\site-packages\anyio\pytest_plugin.py:14: PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec.
  The CallSpec2 alias will be removed in pytest 10.
  Update imports to use CallSpec instead.
  See https://docs.pytest.org/en/stable/deprecations.html#callspec2-renamed
    from _pytest.python import CallSpec2

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
======================== 2 passed, 1 warning in 7.56s =========================
```

### `backend/tests/test_integration_ml.py`
```text
============================= test session starts =============================
platform win32 -- Python 3.13.6, pytest-9.2.0, pluggy-1.7.0 -- C:\Users\bhavy\AppData\Local\Programs\Python\Python313\python.exe
cachedir: .pytest_cache
rootdir: C:\Users\bhavy\OneDrive\Desktop\24hours hackthon\backend
plugins: anyio-4.14.2, platformdirs-4.16.0
collecting ... collected 3 items

tests/test_integration_ml.py::test_borrower_application_triggers_risk_assessment PASSED [ 33%]
tests/test_integration_ml.py::test_lender_risk_predict_low_and_high_risk PASSED [ 66%]
tests/test_integration_ml.py::test_role_enforcement_rejects_wrong_role PASSED [100%]

============================== warnings summary ===============================
..\..\..\..\AppData\Local\Programs\Python\Python313\Lib\site-packages\anyio\pytest_plugin.py:14
  C:\Users\bhavy\AppData\Local\Programs\Python\Python313\Lib\site-packages\anyio\pytest_plugin.py:14: PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec.
  The CallSpec2 alias will be removed in pytest 10.
  Update imports to use CallSpec instead.
  See https://docs.pytest.org/en/stable/deprecations.html#callspec2-renamed
    from _pytest.python import CallSpec2

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
======================== 3 passed, 1 warning in 6.84s =========================
```
