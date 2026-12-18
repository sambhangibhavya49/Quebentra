"""Synthetic dataset generator for FINFORGE AI/ML risk scoring.

Generates 800 synthetic rows using ONLY non-sensitive financial/repayment features.
Labels are synthetic demo labels (not real credit policy).
"""

from pathlib import Path

import numpy as np
import pandas as pd

FEATURES = [
    "monthly_income",
    "monthly_obligations",
    "requested_emi_to_income_ratio",
    "repayment_history_ratio",
    "existing_debt_to_income_ratio",
]


def generate_synthetic_data(n_rows: int = 800, seed: int = 42) -> pd.DataFrame:
    """Generate synthetic non-sensitive financial data with fixed random seed."""
    rng = np.random.default_rng(seed)

    monthly_income = rng.integers(25_000, 250_000, size=n_rows).astype(float)
    existing_debt_to_income_ratio = np.round(rng.uniform(0.05, 0.65, size=n_rows), 4)
    monthly_obligations = np.round(monthly_income * existing_debt_to_income_ratio, 2)
    requested_emi_to_income_ratio = np.round(rng.uniform(0.08, 0.60, size=n_rows), 4)
    repayment_history_ratio = np.round(rng.uniform(0.50, 1.00, size=n_rows), 4)

    # Synthetic demo risk score (illustrative only, not real credit policy)
    risk_signal = (
        2.8 * requested_emi_to_income_ratio
        + 2.2 * existing_debt_to_income_ratio
        - 3.5 * repayment_history_ratio
        + rng.normal(0.0, 0.25, size=n_rows)
        + 1.1
    )
    risk_label = (risk_signal > 0.0).astype(int)

    return pd.DataFrame(
        {
            "monthly_income": monthly_income,
            "monthly_obligations": monthly_obligations,
            "requested_emi_to_income_ratio": requested_emi_to_income_ratio,
            "repayment_history_ratio": repayment_history_ratio,
            "existing_debt_to_income_ratio": existing_debt_to_income_ratio,
            "synthetic_demo_risk_label": risk_label,
        }
    )


if __name__ == "__main__":
    df = generate_synthetic_data(n_rows=800, seed=42)
    out_path = Path(__file__).parent / "artifacts" / "synthetic_data.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)
    print(f"Generated {len(df)} synthetic rows -> {out_path}")
    print(df.head())
