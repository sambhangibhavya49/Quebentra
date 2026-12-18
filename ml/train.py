"""Train stub risk scoring model and save artifact to ml/artifacts/."""

from pathlib import Path

import joblib
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from generate_data import generate_synthetic_data

FEATURES = [
    "monthly_income",
    "monthly_obligations",
    "emi_to_income_ratio",
    "repayment_history_ratio",
    "debt_to_income_ratio",
]


def main() -> None:
    df = generate_synthetic_data(n_rows=800)
    X = df[FEATURES]
    y = df["default_risk"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(random_state=42)),
        ]
    )
    pipeline.fit(X_train, y_train)
    accuracy = pipeline.score(X_test, y_test)

    artifact_dir = Path(__file__).parent / "artifacts"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = artifact_dir / "risk_model.joblib"
    joblib.dump(pipeline, artifact_path)
    print(f"Model saved to {artifact_path} (test accuracy: {accuracy:.3f})")


if __name__ == "__main__":
    main()
