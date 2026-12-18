# FINFORGE AI/ML Model Notes (`ml/MODEL_NOTES.md`)

## 1. Synthetic Dataset Generation (`ml/generate_data.py`)
- **Size:** 150,000 synthetic rows (configurable between 100,000 and 200,000) generated with vectorized NumPy and fixed seed `42`, saved to `ml/data/synthetic_loans.csv` (gitignored; reproduce with `python ml/generate_data.py`).
- **Non-Sensitive Features Only:** `monthly_income`, `monthly_obligations`, `requested_emi_to_income_ratio`, `repayment_history_ratio`, `existing_debt_to_income_ratio`.
- **Zero PII / Protected Attributes:** No caste, religion, gender, Aadhaar, PAN, or real bank data.

## 2. Training Pipeline (`ml/train.py`)
- **Pipeline:** `StandardScaler` + `LogisticRegression(random_state=42, max_iter=1000)` on an 80/20 stratified split (`random_state=42`).
- **Artifacts:** `ml/artifacts/risk_pipeline.joblib` and `ml/artifacts/model_metadata.json`.

## 3. Limitations
- **Demonstration Labels Only:** Synthetic labels (`LOW`, `MEDIUM`, `HIGH`) are illustrative only—not validated lending policy.
- **Human Decision-Maker:** The lender remains the human decision-maker.
- **Deterministic Integrity:** AI is strictly for risk indication and is never used for three-way terms equality checks.
