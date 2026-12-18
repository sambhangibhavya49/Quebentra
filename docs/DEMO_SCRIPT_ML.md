# 5-Minute Judge Demo Script — AI/ML Section (Member 3)

## 45-Second Spoken Walkthrough

> "Once the borrower submits their synthetic application—₹50,000 over 12 months—our FastAPI backend passes only five non-sensitive financial ratios into our pre-loaded `scikit-learn` `StandardScaler + LogisticRegression` pipeline (`v1.0.0-synthetic-logreg`).
>
> In real time, the model returns a **Low** risk band with a `0.0` risk probability, alongside our held-out test metrics (`88.75%` accuracy, `0.9649` ROC-AUC) and the top three contributing factors—such as `requested_emi_to_income_ratio` and `repayment_history_ratio`—so the lender sees *why* the score was produced.
>
> Importantly, this is strictly a synthetic risk indication—the lender remains the sole decision-maker and now approves the loan with a documented reason, triggering KFS generation."

---

## "If Asked by Judges" — Quick Q&A

1. **How was the synthetic dataset generated?**
   - We generated 800 synthetic rows using a fixed random seed (`42`) with only 5 non-sensitive financial/repayment features (`monthly_income`, `monthly_obligations`, `requested_emi_to_income_ratio`, `repayment_history_ratio`, `existing_debt_to_income_ratio`). Zero PII or protected attributes are included.

2. **Why `scikit-learn` with a fixed random seed?**
   - It gives us a fast, reproducible, interpretable baseline (`LogisticRegression` + `StandardScaler`) where coefficients directly explain top contributing factors, and `seed=42` guarantees identical metrics across every demo run.

3. **Why is AI only a risk indication while rules handle KFS/agreement verification?**
   - Credit risk is probabilistic, but **loan-term integrity** (comparing Approved Terms vs. KFS vs. Final Agreement) must be 100% deterministic. We never use AI for equality checks—only exact integer-paise and `Decimal` comparisons.
