"""FastAPI application for FINFORGE Checkpoint A."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="FINFORGE API", version="0.1.0")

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


@app.post("/applications")
def create_application():
    return {"status": "stub", "endpoint": "/applications"}


@app.post("/risk/predict")
def predict_risk():
    return {"status": "stub", "endpoint": "/risk/predict"}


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
