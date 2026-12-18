"""FastAPI application for FINFORGE Checkpoint A."""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.auth import verify_role
from app.risk_service import RiskPredictRequest, evaluate_and_persist_risk, init_risk_model

_applications_store: dict[str, dict] = {}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_risk_model()
    yield


app = FastAPI(title="FINFORGE API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "finforge-backend"}


@app.post("/auth/demo-role")
def demo_role():
    return {"status": "stub", "endpoint": "/auth/demo-role"}


def _require_borrower(x_demo_role: str | None = Header(default=None)) -> str:
    return verify_role("borrower", x_demo_role=x_demo_role)


def _require_lender(x_demo_role: str | None = Header(default=None)) -> str:
    return verify_role("lender", x_demo_role=x_demo_role)


@app.post("/applications")
def create_application(
    payload: RiskPredictRequest,
    _role: str = Depends(_require_borrower),
):
    _applications_store[payload.loan_id] = payload.model_dump()
    risk_result = evaluate_and_persist_risk(payload)
    return {
        "status": "submitted",
        "loan_id": payload.loan_id,
        "risk_assessment": risk_result["risk_assessment"],
    }


@app.get("/applications")
def list_applications(_role: str = Depends(_require_lender)):
    return {"applications": list(_applications_store.values())}


@app.get("/applications/{loan_id}")
def get_application(loan_id: str, _role: str = Depends(_require_lender)):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Application {loan_id} not found")
    return app_data


@app.post("/risk/predict")
def predict_risk(
    payload: RiskPredictRequest,
    _role: str = Depends(_require_lender),
):
    return evaluate_and_persist_risk(payload)


@app.post("/loans/{loan_id}/decision")
def loan_decision(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "decision"}


@app.post("/loans/{loan_id}/kfs")
def create_kfs(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "kfs"}


@app.post("/loans/{loan_id}/acceptance")
def accept_kfs(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "acceptance"}


@app.post("/loans/{loan_id}/agreement")
def upload_agreement(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "agreement"}


@app.post("/loans/{loan_id}/verify")
def verify_loan(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "verify"}


@app.post("/loans/{loan_id}/disburse")
def disburse_loan(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "disburse"}


@app.post("/loans/{loan_id}/repay")
def repay_loan(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "endpoint": "repay"}


@app.get("/loans/{loan_id}/timeline")
def loan_timeline(loan_id: str):
    return {"status": "stub", "loan_id": loan_id, "events": []}


@app.get("/documents/{cid}")
def get_document(cid: str):
    return {"status": "stub", "cid": cid}
