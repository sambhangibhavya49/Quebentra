## AI/ML Risk Scoring (`ml/`)

### Commands
```bash
cd ml
python generate_data.py
python train_model.py
python seed_demo_ml.py
python verify_ml_readiness.py
pytest test_ml.py -v
```

### Model & Dataset Summary
- **Dataset:** 800 synthetic rows (`seed=42`) using only non-sensitive financial features (`monthly_income`, `monthly_obligations`, `requested_emi_to_income_ratio`, `repayment_history_ratio`, `existing_debt_to_income_ratio`).
- **Pipeline:** `StandardScaler` + `LogisticRegression(random_state=42)` on an 80/20 stratified split.
- **Test Metrics:** `accuracy: 0.8875`, `roc_auc: 0.9649`, `f1: 0.9032`.

### Sample `POST /risk/predict`
**Request:**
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
**Response (excerpt):**
```json
{
  "loan_id": "loan_demo_50k_12m",
  "model_version": "v1.0.0-synthetic-logreg",
  "risk_probability": 0.0152,
  "risk_band": "Low",
  "test_metric": { "accuracy": 0.8875, "roc_auc": 0.9649, "f1": 0.9032 },
  "disclaimer": "Outputs use synthetic demo data only and are not real credit policy. The lender remains the sole decision-maker."
}
```

### Known Limitations
- Synthetic labels are for hackathon demonstration only—not a real credit decision or validated lending policy.
- The lender remains the sole decision-maker.
