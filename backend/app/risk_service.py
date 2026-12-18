"""Backend ML risk service: loads scikit-learn pipeline at startup and persists to risk_assessments."""

import sys
from pathlib import Path
from typing import Any

from fastapi import HTTPException

# Ensure ml/ is importable when running from backend/
ML_DIR = Path(__file__).resolve().parents[2] / "ml"
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from predict import RiskPredictRequest, load_model_bundle, predict_risk  # noqa: E402

_model_loaded = False


def init_risk_model() -> None:
    """Load the saved scikit-learn pipeline once at FastAPI startup."""
    global _model_loaded
    load_model_bundle()
    _model_loaded = True


def persist_risk_assessment(
    assessment_row: dict[str, Any], supabase_client: Any = None
) -> dict[str, Any]:
    """Persist risk_assessments row to Supabase Postgres if client is configured."""
    if supabase_client is not None:
        supabase_client.table("risk_assessments").insert(assessment_row).execute()
    return assessment_row


def evaluate_and_persist_risk(
    payload: RiskPredictRequest, supabase_client: Any = None
) -> dict[str, Any]:
    """Run ML risk prediction, persist to risk_assessments, and return Lender Review response."""
    if not _model_loaded:
        init_risk_model()

    _, metadata = load_model_bundle()
    pred = predict_risk(payload)

    assessment_row = {
        "loan_id": pred.risk_assessment.loan_id,
        "model_version": pred.risk_assessment.model_version,
        "risk_probability": pred.risk_assessment.risk_probability,
        "risk_band": pred.risk_assessment.risk_band,
        "explanation_json": [f.model_dump() for f in pred.risk_assessment.explanation_json],
        "evaluated_at": pred.risk_assessment.evaluated_at,
    }

    try:
        persist_risk_assessment(assessment_row, supabase_client=supabase_client)
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Failed to persist risk assessment: {exc}"
        ) from exc

    return {
        "loan_id": pred.loan_id,
        "model_version": pred.model_version,
        "model_type": metadata.get("model_type", "StandardScaler + LogisticRegression"),
        "risk_probability": pred.risk_probability,
        "risk_band": pred.risk_band,
        "test_metric": pred.test_metric,
        "explanation": [f.model_dump() for f in pred.explanation],
        "disclaimer": pred.disclaimer,
        "risk_assessment": assessment_row,
    }
