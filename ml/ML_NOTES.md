# FINFORGE AI/ML Notes (`ml/`)

## 1. Synthetic Dataset (`generate_data.py`)
- **Rows:** 800 synthetic rows generated with fixed seed `42`.
- **Features (non-sensitive only):**
  - `monthly_income`
  - `monthly_obligations`
  - `requested_emi_to_income_ratio`
  - `repayment_history_ratio`
  - `existing_debt_to_income_ratio`
- **Excluded:** No caste, religion, gender, Aadhaar, PAN, or real bank data.

## 2. Model & Training (`train_model.py`)
- **Pipeline:** `StandardScaler` + `LogisticRegression(random_state=42)`
- **Split:** 80/20 stratified train/test split (`random_state=42`)
- **Artifact:** `ml/artifacts/risk_model.joblib` + `ml/artifacts/model_metadata.json`
- **Test Metrics:** Accuracy, ROC-AUC, and F1 computed on the held-out test set.

## 3. Sample Input & Output (`POST /risk/predict`)
**Input:**
```json
{
  "loan_id": "loan_low_001",
  "requested_amount": 50000,
  "tenure_months": 24,
  "monthly_income": 150000,
  "monthly_obligations": 15000,
  "repayment_history_ratio": 0.98
}
```
**Output:**
Returns `model_version`, `risk_probability`, `risk_band` (`Low` / `Medium` / `High`), `test_metric`, top 3 `explanation` factors, `disclaimer`, and a `risk_assessment` object ready for `risk_assessments`.

## 4. Limitations
- Labels are **synthetic demo labels** for hackathon demonstration only—not real credit policy.
- The lender remains the sole decision-maker.
- AI is never used for deterministic term-equality checks.
