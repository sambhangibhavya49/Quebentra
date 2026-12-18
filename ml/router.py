"""FastAPI router for FINFORGE AI/ML risk prediction."""

from fastapi import APIRouter, FastAPI

from predict import RiskPredictRequest, RiskPredictResponse, predict_risk

router = APIRouter(prefix="/risk", tags=["risk"])


@router.post("/predict", response_model=RiskPredictResponse)
def risk_predict_endpoint(payload: RiskPredictRequest) -> RiskPredictResponse:
    return predict_risk(payload)


app = FastAPI(title="FINFORGE ML Risk Service", version="1.0.0")
app.include_router(router)
