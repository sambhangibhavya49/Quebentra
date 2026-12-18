"""Generate synthetic non-sensitive financial data for FINFORGE risk scoring."""

import numpy as np
import pandas as pd


def generate_synthetic_data(n_rows: int = 800, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    monthly_income = rng.integers(25000, 250000, size=n_rows)
    monthly_obligations = (monthly_income * rng.uniform(0.05, 0.65, size=n_rows)).astype(int)
    emi_to_income_ratio = np.round(rng.uniform(0.10, 0.60, size=n_rows), 4)
    repayment_history_ratio = np.round(rng.uniform(0.50, 1.00, size=n_rows), 4)
    debt_to_income_ratio = np.round(monthly_obligations / monthly_income, 4)

    default_risk = (
        (emi_to_income_ratio > 0.45)
        | (debt_to_income_ratio > 0.50)
        | (repayment_history_ratio < 0.70)
    ).astype(int)

    return pd.DataFrame(
        {
            "monthly_income": monthly_income,
            "monthly_obligations": monthly_obligations,
            "emi_to_income_ratio": emi_to_income_ratio,
            "repayment_history_ratio": repayment_history_ratio,
            "debt_to_income_ratio": debt_to_income_ratio,
            "default_risk": default_risk,
        }
    )


if __name__ == "__main__":
    df = generate_synthetic_data()
    print(f"Generated {len(df)} synthetic rows.")
    print(df.head())
