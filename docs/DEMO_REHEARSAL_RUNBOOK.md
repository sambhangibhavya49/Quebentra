# 5-Minute Live Demo Rehearsal Runbook (`DEMO_REHEARSAL_RUNBOOK.md`)

## Pre-Demo Reset (Run Before Every Dry Run)
```bash
cd ml
python seed_demo_ml.py
```

## Timed Checklist (Steps 1–3, ~45 seconds)
1. **0:00–0:15 — Borrower Application (`POST /applications`):**
   - **Input:** `loan_id: "loan_demo_50k_12m"`, `requested_amount: 50000`, `tenure_months: 12`, `monthly_income: 120000`, `monthly_obligations: 24000`, `repayment_history_ratio: 0.95`.
2. **0:15–0:35 — ML Risk Indication (`POST /risk/predict`):**
   - **Expected Output:** `risk_band: "Low"`, `risk_probability: 0.0`, `model_type: "StandardScaler + LogisticRegression"`, `test_metric: {"accuracy": 0.8875, "roc_auc": 0.9649, "f1": 0.9032}`, top 3 contributing factors.
3. **0:35–0:45 — Lender Approval:**
   - Lender reviews the advisory score and approves with a documented reason, triggering KFS generation.

## Quick Fallback Plan (If Live UI Glitches)
- Run `python ml/seed_demo_ml.py` in terminal to show live `POST /risk/predict` output, or open [docs/ML_EVIDENCE.md](file:///c:/Users/bhavy/OneDrive/Desktop/24hours%20hackthon/docs/ML_EVIDENCE.md) to show captured JSON and passing test results.
