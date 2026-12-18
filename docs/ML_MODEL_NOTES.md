# FINFORGE — AI/ML Model Notes (`ML_MODEL_NOTES.md`)

## 1. Synthetic Dataset Generation (`ml/generate_data.py`)
- **Size & Reproducibility:** 800 synthetic rows generated with fixed random seed `42`.
- **Non-Sensitive Financial Features Only:**
  - `monthly_income`
  - `monthly_obligations`
  - `requested_emi_to_income_ratio`
  - `repayment_history_ratio`
  - `existing_debt_to_income_ratio`
- **Privacy Guarantee:** Zero protected or sensitive attributes (no caste, religion, gender, Aadhaar, PAN, or real bank data).

## 2. Model, Pipeline & Evaluation (`ml/train_model.py`)
- **Model Type:** `StandardScaler` + `LogisticRegression(random_state=42, max_iter=1000)`
- **Train/Test Split:** 80/20 stratified split with `random_state=42`
- **Saved Artifact:** `ml/artifacts/risk_model.joblib` + `ml/artifacts/model_metadata.json`
- **Test-Set Metrics:**
  - Accuracy: `0.8875`
  - ROC-AUC: `0.9649`
  - F1 Score: `0.9032`

## 3. Sample `POST /risk/predict` Request & Response

### Request
```json
{
  "loan_id": "loan_demo_low_001",
  "requested_amount": 50000,
  "tenure_months": 24,
  "monthly_income": 150000,
  "monthly_obligations": 15000,
  "repayment_history_ratio": 0.98
}
```

### Response
```json
{
  "loan_id": "loan_demo_low_001",
  "model_version": "v1.0.0-synthetic-logreg",
  "model_type": "StandardScaler + LogisticRegression",
  "risk_probability": 0.0214,
  "risk_band": "Low",
  "test_metric": {
    "accuracy": 0.8875,
    "roc_auc": 0.9649,
    "f1": 0.9032
  },
  "explanation": [
    {
      "feature": "repayment_history_ratio",
      "impact": -1.42,
      "direction": "decreases_risk"
    }
  ],
  "disclaimer": "Outputs use synthetic demo data only and are not real credit policy. The lender remains the sole decision-maker.",
  "risk_assessment": {
    "loan_id": "loan_demo_low_001",
    "model_version": "v1.0.0-synthetic-logreg",
    "risk_probability": 0.0214,
    "risk_band": "Low",
    "explanation_json": [],
    "evaluated_at": "2026-12-18T07:50:00+00:00"
  }
}
```

## 4. Explicit Limitations
- **Demonstration Labels Only:** Synthetic risk labels are illustrative only and do **not** represent a real credit decision or validated lending policy.
- **Human Decision-Maker:** The lender remains the sole decision-maker.
- **Deterministic Integrity:** AI is never used for loan-term equality checks; all KFS vs. Final Agreement comparisons are strictly deterministic.
