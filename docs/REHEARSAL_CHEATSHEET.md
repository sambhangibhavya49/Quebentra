# Live Demo Rehearsal & Judge Q&A Cheat Sheet (`REHEARSAL_CHEATSHEET.md`)

## 3-Bullet Cue Card (Steps 1–3)
1. **Borrower Submits Synthetic Application:** ₹50,000 over 12 months with 5 non-sensitive financial ratios (zero PII).
2. **Real-Time ML Risk Indication:** FastAPI runs our pre-loaded `scikit-learn` `LogisticRegression` pipeline (`v1.0.0-synthetic-logreg`), returning **Low** risk (`0.0` probability), `88.75%` test accuracy (`0.9649` ROC-AUC), and the top 3 contributing factors.
3. **Lender Remains Decision-Maker:** The score is strictly an advisory synthetic indication; the lender reviews it and approves with a documented reason to trigger KFS generation.

---

## Short, Honest Judge Q&A
- **Why synthetic data?**
  To avoid handling real PII, Aadhaar, PAN, or bank data in a hackathon prototype while keeping the pipeline 100% reproducible (`seed=42`, 800 rows).
- **Why AI only for risk indication, not KFS/agreement verification?**
  Risk scoring is probabilistic, whereas loan-term integrity (Approved vs. KFS vs. Final Agreement) must be 100% deterministic—we use exact integer-paise and `Decimal` checks for verification.
- **What are the model's limitations?**
  Labels are synthetic demonstration labels only—not real credit policy, not a real credit decision, and no claims of production fairness are made.
