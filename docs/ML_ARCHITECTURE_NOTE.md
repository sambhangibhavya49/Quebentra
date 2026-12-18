# ML Architecture & Data-Flow Note (`ML_ARCHITECTURE_NOTE.md`)

## Data Flow (Member 3 -> Team Stack)
```text
Borrower (Next.js)
  └─> POST /applications (FastAPI, borrower role)
        └─> risk_service.evaluate_and_persist_risk()
              ├─> scikit-learn Pipeline (StandardScaler + LogisticRegression)
              ├─> Persist row -> Supabase `risk_assessments`
              │     (loan_id, model_version, risk_probability,
              │      risk_band, explanation_json, evaluated_at)
              └─> POST /risk/predict (FastAPI, lender role)
                    └─> Next.js Lender Review UI
                          (advisory risk indication; lender decides)
```
