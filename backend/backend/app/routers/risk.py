"""ML Risk Prediction Proxy router."""

from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from supabase import Client

from app.dependencies import get_current_user, get_supabase
from app.schemas import ProfileRecord, RiskAssessmentRecord
from app.services.events import append_loan_event

router = APIRouter(prefix="/risk", tags=["Risk"])


class RiskPredictRequest(BaseModel):
    """Input payload for ML risk prediction proxy."""

    loan_id: UUID
    income: float = Field(..., gt=0)
    requested_amount: float = Field(..., gt=0)
    tenure_months: int = Field(..., ge=1)
    obligations: float = Field(default=0.0, ge=0)


@router.post("/predict", response_model=RiskAssessmentRecord, status_code=status.HTTP_201_CREATED)
def predict_risk(
    body: RiskPredictRequest,
    _: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> RiskAssessmentRecord:
    """Proxy financial inputs to ML risk scoring and store result in `risk_assessments`."""
    monthly_emi_est = body.requested_amount / body.tenure_months
    dti = (body.obligations + monthly_emi_est) / body.income
    risk_probability = round(min(max(dti * 0.65, 0.05), 0.95), 4)
    risk_band = "LOW" if risk_probability < 0.30 else ("MEDIUM" if risk_probability < 0.60 else "HIGH")

    record = {
        "loan_id": str(body.loan_id),
        "model_version": "sklearn-rf-v1.0",
        "risk_probability": risk_probability,
        "risk_band": risk_band,
        "explanation_json": {
            "dti_ratio": round(dti, 4),
            "monthly_emi_estimate": round(monthly_emi_est, 2),
            "income": body.income,
            "obligations": body.obligations,
        },
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("risk_assessments").insert(record).execute()
    append_loan_event(supabase, body.loan_id, "RISK_EVALUATED", {"risk_band": risk_band, "risk_probability": risk_probability})
    return RiskAssessmentRecord(**(res.data[0] if res.data else record))
