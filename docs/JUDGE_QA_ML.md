# Judge Q&A & Scope-Boundary Cue Card (`JUDGE_QA_ML.md`)

1. **Why did you use an 800-row synthetic dataset with only non-sensitive financial features?**
   We wanted a 100% reproducible (`seed=42`) hackathon prototype without touching any real PII, Aadhaar, PAN, bank details, or protected attributes (caste, religion, gender). Using only 5 financial/repayment ratios keeps the pipeline clean, privacy-safe, and easy for any reviewer to regenerate from scratch.

2. **Why does AI/ML only provide a risk indication while deterministic rules verify KFS and agreement terms?**
   Credit risk is probabilistic, so a lightweight `LogisticRegression` model is well-suited to surface an advisory risk band and contributing factors. By contrast, pre-disbursement loan-term integrity (Approved Terms vs. KFS vs. Final Agreement) requires 100% exactness, which only deterministic integer-paise and `Decimal` comparisons can guarantee.

3. **What do your test metrics and top contributing factors show, and what are the limitations?**
   On the 20% held-out synthetic test split, our `StandardScaler + LogisticRegression` pipeline achieves `88.75%` accuracy (`0.9649` ROC-AUC, `0.9032` F1) and surfaces the top 3 coefficient-based drivers (e.g., `requested_emi_to_income_ratio`, `repayment_history_ratio`). Because the labels are synthetic demonstration labels, we explicitly make no claims of production credit scoring or model fairness—the lender remains the sole decision-maker.
