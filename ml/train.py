"""Training & evaluation pipeline for FINFORGE (150,000 synthetic rows)."""

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from generate_data import DATA_PATH, FEATURES, generate_synthetic_data

MODEL_VERSION = "v1.0.0-synthetic-logreg-150k"
RANDOM_SEED = 42
ARTIFACT_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "risk_pipeline.joblib"
METADATA_PATH = ARTIFACT_DIR / "model_metadata.json"


def train_and_save(n_rows: int = 150_000, seed: int = RANDOM_SEED) -> dict:
    """Load synthetic_loans.csv (or generate), train pipeline, and save artifact + metrics."""
    t0 = time.perf_counter()
    if DATA_PATH.exists():
        df = pd.read_csv(DATA_PATH)
    else:
        df = generate_synthetic_data(n_rows=n_rows, seed=seed)

    X = df[FEATURES]
    y = df["synthetic_demo_risk_label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=seed, stratify=y
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(random_state=seed, max_iter=1000)),
        ]
    )
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "f1": round(float(f1_score(y_test, y_pred)), 4),
    }
    elapsed_sec = round(time.perf_counter() - t0, 3)

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)

    metadata = {
        "model_version": MODEL_VERSION,
        "model_type": "StandardScaler + LogisticRegression",
        "features": FEATURES,
        "n_rows": len(df),
        "random_seed": seed,
        "metrics": metrics,
        "training_time_sec": elapsed_sec,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"Trained on {len(df):,} rows in {elapsed_sec}s -> {MODEL_PATH}")
    print(f"Test Metrics: {metrics}")
    print(classification_report(y_test, y_pred, target_names=["LOW_RISK", "HIGH_RISK"]))
    return metadata


if __name__ == "__main__":
    train_and_save()
