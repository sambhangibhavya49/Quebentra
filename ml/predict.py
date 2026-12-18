"""Prediction service for FINFORGE synthetic risk scoring."""

import json
from datetime import datetime, timezone
from functools import lru_cache
from typing import Literal

import joblib
import pandas as pd
from pydantic import BaseModel, Field

from generate_data import FEATURES
from train_model import METADATA_PATH, MODEL_PATH, train_and_save

DISCLAIMER_TEXT = (
    "Outputs use synthetic demo data only and are not real credit policy. "
    "The lender remains the sole decision-maker."
)


class RiskPredictRequest(BaseModel):
    loan_id: str = Field(..., min_length=1)
    requested_amount: float = Field(..., gt=0)
    tenure_months: int = Field(..., gt=0)
    monthly_income: float = Field(..., gt=0)
    monthly_obligations: float = Field(..., ge=0)
    repayment_history_ratio: float = Field(..., ge=0.0, le=1.0)


class FactorContribution(BaseModel):
    feature: str
    impact: float
    direction: Literal["increases_risk", "decreases_risk"]


class RiskAssessmentRecord(BaseModel):
    loan_id: str
    model_version: str
    risk_probability: float
    risk_band: Literal["Low", "Medium", "High"]
    explanation_json: list[FactorContribution]
    evaluated_at: str


class RiskPredictResponse(BaseModel):
    loan_id: str
    model_version: str
    risk_probability: float
    risk_band: Literal["Low", "Medium", "High"]
    test_metric: dict[str, float]
    explanation: list[FactorContribution]
    disclaimer: str
    risk_assessment: RiskAssessmentRecord


@lru_cache(maxsize=1)
def load_model_bundle() -> tuple[object, dict]:
    """Load trained pipeline and metadata, training first if missing."""
    if not MODEL_PATH.exists() or not METADATA_PATH.exists():
        train_and_save()
    pipeline = joblib.load(MODEL_PATH)
    metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
    return pipeline, metadata


def _classify_band(prob: float) -> Literal["Low", "Medium", "High"]:
    if prob < 0.35:
        return "Low"
    if prob < 0.65:
        return "Medium"
    return "High"


def predict_risk(req: RiskPredictRequest) -> RiskPredictResponse:
    """Compute risk probability, band, and coefficient-based explanation."""
    pipeline, metadata = load_model_bundle()

    approx_emi = req.requested_amount / req.tenure_months
    requested_emi_to_income_ratio = round(approx_emi / req.monthly_income, 4)
    existing_debt_to_income_ratio = round(
        req.monthly_obligations / req.monthly_income, 4
    )

    row = pd.DataFrame(
        [
            {
                "monthly_income": req.monthly_income,
                "monthly_obligations": req.monthly_obligations,
                "requested_emi_to_income_ratio": requested_emi_to_income_ratio,
                "repayment_history_ratio": req.repayment_history_ratio,
                "existing_debt_to_income_ratio": existing_debt_to_income_ratio,
            }
        ],
        columns=FEATURES,
    )

    prob = round(float(pipeline.predict_proba(row)[0, 1]), 4)
    band = _classify_band(prob)

    scaler = pipeline.named_steps["scaler"]
    clf = pipeline.named_steps["clf"]
    scaled_vals = scaler.transform(row)[0]
    coefs = clf.coef_[0]

    contributions = []
    for feat, s_val, coef in zip(FEATURES, scaled_vals, coefs):
        impact = round(float(s_val * coef), 4)
        contributions.append(
            FactorContribution(
                feature=feat,
                impact=impact,
                direction="increases_risk" if impact >= 0 else "decreases_risk",
            )
        )

    contributions.sort(key=lambda c: abs(c.impact), reverse=True)
    top_factors = contributions[:3]
    evaluated_at = datetime.now(timezone.utc).isoformat()

    assessment = RiskAssessmentRecord(
        loan_id=req.loan_id,
        model_version=metadata["model_version"],
        risk_probability=prob,
        risk_band=band,
        explanation_json=top_factors,
        evaluated_at=evaluated_at,
    )

    return RiskPredictResponse(
        loan_id=req.loan_id,
        model_version=metadata["model_version"],
        risk_probability=prob,
        risk_band=band,
        test_metric=metadata["metrics"],
        explanation=top_factors,
        disclaimer=DISCLAIMER_TEXT,
        risk_assessment=assessment,
    )
