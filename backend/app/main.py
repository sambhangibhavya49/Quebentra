"""FastAPI application for FINFORGE Smart Lending MVP."""

import hashlib
import json
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.auth import verify_role, verify_signature
from app.chain_client import (
    approve_loan_on_chain,
    disburse_loan_on_chain,
    record_repayment_on_chain,
    record_verification_on_chain,
)
from app.ipfs_client import compute_sha256, fetch_document, upload_document
from app.risk_service import RiskPredictRequest, evaluate_and_persist_risk, init_risk_model
from app.verifier import verify_three_way_terms

_profiles_store: dict[str, dict[str, Any]] = {}
_applications_store: dict[str, dict[str, Any]] = {}
_decisions_store: dict[str, dict[str, Any]] = {}
_kfs_store: dict[str, list[dict[str, Any]]] = {}
_acceptances_store: dict[str, dict[str, Any]] = {}
_agreements_store: dict[str, dict[str, Any]] = {}
_verifications_store: dict[str, dict[str, Any]] = {}
_repayments_store: dict[str, list[dict[str, Any]]] = {}
_events_store: dict[str, list[dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _canonical_bytes(payload: dict[str, Any]) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")


def _append_event(loan_id: str, event_type: str, payload: dict[str, Any], tx_hash: str | None = None) -> dict[str, Any]:
    events = _events_store.setdefault(loan_id, [])
    prev_hash = events[-1]["event_hash"] if events else "0" * 64
    payload_hash = compute_sha256(_canonical_bytes(payload))
    event_hash = hashlib.sha256((payload_hash + prev_hash).encode("utf-8")).hexdigest()
    event = {
        "event_id": str(uuid4()),
        "loan_id": loan_id,
        "event_type": event_type,
        "payload_hash": payload_hash,
        "previous_hash": prev_hash,
        "event_hash": event_hash,
        "tx_hash": tx_hash,
        "created_at": _now_iso(),
    }
    events.append(event)
    return event


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_risk_model()
    yield


app = FastAPI(title="FINFORGE API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require_borrower(x_demo_role: str | None = Header(default=None)) -> str:
    return verify_role("borrower", x_demo_role=x_demo_role)


def _require_lender(x_demo_role: str | None = Header(default=None)) -> str:
    return verify_role("lender", x_demo_role=x_demo_role)


def _get_actor_id(x_user_id: str | None = Header(default=None), x_demo_role: str | None = Header(default=None)) -> str:
    return x_user_id or (x_demo_role or "demo-user")


# --- Request Models ---
class DemoRolePayload(BaseModel):
    demo_role: Literal["borrower", "lender"]
    user_id: str | None = None
    display_name: str = "Demo User"
    wallet_address: str = "0x1111111111111111111111111111111111111111"


class LoanDecisionPayload(BaseModel):
    decision: Literal["APPROVED", "REJECTED"] = "APPROVED"
    reason: str = "Approved by lender"
    approved_amount_paise: int | None = None
    apr_percent: str | float = "18.50"
    tenure_months: int | None = None
    emi_paise: int | None = None
    processing_fee_paise: int = 99900
    borrower_wallet: str = "0x1111111111111111111111111111111111111111"


class KFSGeneratePayload(BaseModel):
    version: int = 1
    principal_paise: int | None = None
    apr_percent: str | float = "18.50"
    tenure_months: int | None = None
    emi_paise: int | None = None
    processing_fee_paise: int = 99900


class AcceptancePayload(BaseModel):
    kfs_id: str | None = None
    accepted: bool = True
    signature: str = "demo_signature"


class AgreementPayload(BaseModel):
    principal_paise: int
    apr_percent: str | float
    tenure_months: int
    emi_paise: int
    processing_fee_paise: int


class RepayPayload(BaseModel):
    amount_paise: int = Field(..., gt=0)


# --- Endpoints ---
@app.get("/health")
def health():
    return {"status": "ok", "service": "finforge-backend"}


@app.post("/auth/demo-role")
def demo_role(payload: DemoRolePayload):
    uid = payload.user_id or f"demo-{payload.demo_role}"
    profile = {
        "user_id": uid,
        "demo_role": payload.demo_role,
        "display_name": payload.display_name,
        "wallet_address": payload.wallet_address,
    }
    _profiles_store[uid] = profile
    return {"status": "ok", "profile": profile}


@app.post("/applications")
def create_application(
    payload: RiskPredictRequest,
    _role: str = Depends(_require_borrower),
    x_user_id: str | None = Header(default=None),
):
    if payload.loan_id in _applications_store:
        raise HTTPException(status_code=409, detail=f"Duplicate loan_id: {payload.loan_id}")

    borrower_id = x_user_id or "borrower"
    app_data = payload.model_dump()
    app_data["borrower_id"] = borrower_id
    app_data["status"] = "SUBMITTED"
    app_data["requested_amount_paise"] = int(round(payload.requested_amount * 100))
    app_data["repaid_paise"] = 0
    _applications_store[payload.loan_id] = app_data
    _append_event(payload.loan_id, "APPLICATION_SUBMITTED", {"requested_amount_paise": app_data["requested_amount_paise"]})

    risk_result = evaluate_and_persist_risk(payload)
    _append_event(payload.loan_id, "RISK_EVALUATED", risk_result["risk_assessment"])
    return {
        "status": "submitted",
        "loan_id": payload.loan_id,
        "risk_assessment": risk_result["risk_assessment"],
    }


@app.get("/applications")
def list_applications(_role: str = Depends(_require_lender)):
    return {"applications": list(_applications_store.values())}


@app.get("/applications/{loan_id}")
def get_application(
    loan_id: str,
    x_demo_role: str | None = Header(default=None),
    x_user_id: str | None = Header(default=None),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Application {loan_id} not found")
    if x_demo_role == "borrower" and x_user_id and app_data.get("borrower_id") != x_user_id:
        raise HTTPException(status_code=403, detail="Access denied to another borrower's application")
    return app_data


@app.post("/risk/predict")
def predict_risk(
    payload: RiskPredictRequest,
    _role: str = Depends(_require_lender),
):
    return evaluate_and_persist_risk(payload)


@app.post("/loans/{loan_id}/decision")
def loan_decision(
    loan_id: str,
    payload: LoanDecisionPayload | None = None,
    _role: str = Depends(_require_lender),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    if app_data["status"] not in ("SUBMITTED",):
        raise HTTPException(status_code=409, detail=f"Invalid state transition from {app_data['status']}")

    body = payload or LoanDecisionPayload()
    approved_paise = body.approved_amount_paise or app_data["requested_amount_paise"]
    tenure = body.tenure_months or app_data["tenure_months"]
    emi = body.emi_paise or int(round((approved_paise * 1.10) / tenure))

    decision_record = {
        "loan_id": loan_id,
        "decision": body.decision,
        "reason": body.reason,
        "approved_terms": {
            "principal_paise": approved_paise,
            "apr_percent": str(body.apr_percent),
            "tenure_months": tenure,
            "emi_paise": emi,
            "processing_fee_paise": body.processing_fee_paise,
        },
        "decided_at": _now_iso(),
    }
    _decisions_store[loan_id] = decision_record
    app_data["status"] = "APPROVED" if body.decision == "APPROVED" else "REJECTED"

    chain_res = {"chain_mode": "disabled", "tx_hash": None}
    if body.decision == "APPROVED":
        chain_res = approve_loan_on_chain(loan_id, body.borrower_wallet, approved_paise)
    _append_event(loan_id, f"LENDER_{body.decision}", decision_record, tx_hash=chain_res.get("tx_hash"))
    return {**decision_record, "chain": chain_res}


@app.get("/loans/{loan_id}/kfs")
def get_kfs(
    loan_id: str,
    x_demo_role: str | None = Header(default=None),
    x_user_id: str | None = Header(default=None),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    if x_demo_role == "borrower" and x_user_id and app_data.get("borrower_id") != x_user_id:
        raise HTTPException(status_code=403, detail="Access denied to another borrower's KFS")

    kfs_list = _kfs_store.get(loan_id, [])
    if not kfs_list:
        raise HTTPException(status_code=404, detail=f"No KFS found for loan {loan_id}")
    return kfs_list[-1]


@app.post("/loans/{loan_id}/kfs")
def create_kfs(
    loan_id: str,
    payload: KFSGeneratePayload | None = None,
    _role: str = Depends(_require_lender),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    if app_data["status"] not in ("APPROVED", "KFS_ISSUED"):
        raise HTTPException(status_code=409, detail=f"Loan must be APPROVED before KFS generation (current: {app_data['status']})")

    body = payload or KFSGeneratePayload()
    approved_terms = _decisions_store.get(loan_id, {}).get("approved_terms", {})
    terms = {
        "principal_paise": body.principal_paise or approved_terms.get("principal_paise", app_data["requested_amount_paise"]),
        "apr_percent": str(body.apr_percent or approved_terms.get("apr_percent", "18.50")),
        "tenure_months": body.tenure_months or approved_terms.get("tenure_months", app_data["tenure_months"]),
        "emi_paise": body.emi_paise or approved_terms.get("emi_paise", 459600),
        "processing_fee_paise": body.processing_fee_paise,
    }
    doc_bytes = _canonical_bytes({"loan_id": loan_id, "version": body.version, **terms})
    storage_res = upload_document(doc_bytes, filename=f"kfs_{loan_id}_v{body.version}.json")

    kfs_record = {
        "kfs_id": str(uuid4()),
        "loan_id": loan_id,
        "version": body.version,
        **terms,
        "total_repayable_paise": terms["emi_paise"] * terms["tenure_months"],
        "ipfs_cid": storage_res["ipfs_cid"],
        "sha256_hash": storage_res["sha256_hash"],
        "storage_mode": storage_res["storage_mode"],
        "created_at": _now_iso(),
    }
    _kfs_store.setdefault(loan_id, []).append(kfs_record)
    app_data["status"] = "KFS_ISSUED"
    _append_event(loan_id, "KFS_GENERATED", {"kfs_id": kfs_record["kfs_id"], "sha256_hash": kfs_record["sha256_hash"]})
    return kfs_record


@app.post("/loans/{loan_id}/acceptance")
def accept_kfs(
    loan_id: str,
    payload: AcceptancePayload | None = None,
    _role: str = Depends(_require_borrower),
    x_user_id: str | None = Header(default=None),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    if x_user_id and app_data.get("borrower_id") != x_user_id:
        raise HTTPException(status_code=403, detail="Access denied: cannot accept another borrower's loan")

    kfs_list = _kfs_store.get(loan_id, [])
    if not kfs_list:
        raise HTTPException(status_code=404, detail=f"No KFS found for loan {loan_id}")

    body = payload or AcceptancePayload()
    target_kfs = next((k for k in kfs_list if k["kfs_id"] == body.kfs_id), kfs_list[-1]) if body.kfs_id else kfs_list[-1]
    if not verify_signature(target_kfs["sha256_hash"], body.signature):
        raise HTTPException(status_code=401, detail="Invalid borrower signature")

    acceptance = {
        "acceptance_id": str(uuid4()),
        "loan_id": loan_id,
        "kfs_id": target_kfs["kfs_id"],
        "kfs_hash": target_kfs["sha256_hash"],
        "borrower_id": app_data["borrower_id"],
        "accepted": body.accepted,
        "signature_hash": compute_sha256(body.signature.encode("utf-8")),
        "accepted_at": _now_iso(),
    }
    _acceptances_store[loan_id] = acceptance
    app_data["status"] = "ACCEPTED"
    _append_event(loan_id, "BORROWER_ACCEPTED", {"kfs_id": target_kfs["kfs_id"], "kfs_hash": target_kfs["sha256_hash"]})
    return acceptance


@app.post("/loans/{loan_id}/agreement")
def upload_agreement(
    loan_id: str,
    payload: AgreementPayload,
    _role: str = Depends(_require_lender),
):
    if loan_id not in _applications_store:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")

    terms = {
        "principal_paise": payload.principal_paise,
        "apr_percent": str(payload.apr_percent),
        "tenure_months": payload.tenure_months,
        "emi_paise": payload.emi_paise,
        "processing_fee_paise": payload.processing_fee_paise,
    }
    doc_bytes = _canonical_bytes({"loan_id": loan_id, **terms})
    storage_res = upload_document(doc_bytes, filename=f"agreement_{loan_id}.json")

    agreement = {
        "agreement_id": str(uuid4()),
        "loan_id": loan_id,
        **terms,
        "ipfs_cid": storage_res["ipfs_cid"],
        "sha256_hash": storage_res["sha256_hash"],
        "storage_mode": storage_res["storage_mode"],
        "uploaded_at": _now_iso(),
    }
    _agreements_store[loan_id] = agreement
    _append_event(loan_id, "AGREEMENT_UPLOADED", {"agreement_id": agreement["agreement_id"], "sha256_hash": agreement["sha256_hash"]})
    return agreement


@app.post("/loans/{loan_id}/verify")
def verify_loan(loan_id: str):
    decision = _decisions_store.get(loan_id)
    kfs_list = _kfs_store.get(loan_id, [])
    agreement = _agreements_store.get(loan_id)
    if not decision or not kfs_list or not agreement:
        raise HTTPException(status_code=404, detail="Missing approved terms, KFS, or final agreement for verification")

    kfs = kfs_list[-1]
    status_res, mismatches = verify_three_way_terms(decision["approved_terms"], kfs, agreement)
    verification = {
        "verification_id": str(uuid4()),
        "loan_id": loan_id,
        "status": status_res,
        "mismatches": mismatches,
        "kfs_hash": kfs["sha256_hash"],
        "agreement_hash": agreement["sha256_hash"],
        "verified_at": _now_iso(),
    }
    _verifications_store[loan_id] = verification
    chain_res = record_verification_on_chain(loan_id, agreement["sha256_hash"], status_res == "PASS")
    _append_event(loan_id, f"VERIFICATION_{status_res}", verification, tx_hash=chain_res.get("tx_hash"))
    return {**verification, "chain": chain_res}


@app.post("/loans/{loan_id}/disburse")
def disburse_loan(
    loan_id: str,
    _role: str = Depends(_require_lender),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")

    verification = _verifications_store.get(loan_id)
    if not verification or verification["status"] != "PASS":
        raise HTTPException(
            status_code=400,
            detail={
                "error": "Disbursement blocked: three-way verification has not passed",
                "verification_status": verification["status"] if verification else "NOT_RUN",
                "mismatches": verification["mismatches"] if verification else [],
            },
        )
    if app_data["status"] != "ACCEPTED":
        raise HTTPException(status_code=400, detail=f"Disbursement blocked: loan status is {app_data['status']}, expected ACCEPTED")

    chain_res = disburse_loan_on_chain(loan_id)
    app_data["status"] = "DISBURSED"
    kfs_list = _kfs_store.get(loan_id, [])
    disbursed_amount_paise = (
        kfs_list[-1]["principal_paise"]
        if kfs_list
        else _decisions_store.get(loan_id, {}).get("approved_terms", {}).get("principal_paise", app_data["requested_amount_paise"])
    )
    disbursed_at = _now_iso()
    _append_event(loan_id, "LOAN_DISBURSED", {"status": "DISBURSED", "disbursed_amount_paise": disbursed_amount_paise}, tx_hash=chain_res.get("tx_hash"))
    return {
        "loan_id": loan_id,
        "status": "DISBURSED",
        "disbursed_amount_paise": disbursed_amount_paise,
        "tx_hash": chain_res.get("tx_hash"),
        "disbursed_at": disbursed_at,
        "chain": chain_res,
    }


@app.post("/loans/{loan_id}/repay")
def repay_loan(
    loan_id: str,
    payload: RepayPayload,
    _role: str = Depends(_require_borrower),
    x_user_id: str | None = Header(default=None),
):
    app_data = _applications_store.get(loan_id)
    if not app_data:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    if x_user_id and app_data.get("borrower_id") != x_user_id:
        raise HTTPException(status_code=403, detail="Access denied: cannot repay another borrower's loan")
    if app_data["status"] != "DISBURSED":
        raise HTTPException(status_code=400, detail=f"Repayment blocked: loan status is {app_data['status']}")

    total_paise = _kfs_store[loan_id][-1]["total_repayable_paise"]
    remaining = total_paise - app_data["repaid_paise"]
    if payload.amount_paise > remaining:
        raise HTTPException(status_code=400, detail=f"Repayment {payload.amount_paise} exceeds remaining balance {remaining}")

    app_data["repaid_paise"] += payload.amount_paise
    new_remaining = total_paise - app_data["repaid_paise"]
    if new_remaining == 0:
        app_data["status"] = "REPAID"

    chain_res = record_repayment_on_chain(loan_id, payload.amount_paise)
    repayment = {
        "repayment_id": str(uuid4()),
        "loan_id": loan_id,
        "amount_paise": payload.amount_paise,
        "total_repaid_paise": app_data["repaid_paise"],
        "remaining_balance_paise": new_remaining,
        "status": app_data["status"],
        "tx_hash": chain_res.get("tx_hash"),
        "chain": chain_res,
        "repaid_at": _now_iso(),
        "created_at": _now_iso(),
    }
    _repayments_store.setdefault(loan_id, []).append(repayment)
    _append_event(loan_id, "LOAN_REPAID", {"amount_paise": payload.amount_paise, "remaining_balance_paise": new_remaining}, tx_hash=chain_res.get("tx_hash"))
    return repayment


@app.get("/loans/{loan_id}/timeline")
def loan_timeline(loan_id: str):
    if loan_id not in _applications_store:
        raise HTTPException(status_code=404, detail=f"Loan {loan_id} not found")
    return {"loan_id": loan_id, "events": _events_store.get(loan_id, [])}


@app.get("/documents/{cid}")
def get_document(cid: str):
    try:
        raw_bytes, storage_mode = fetch_document(cid)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    computed_hash = compute_sha256(raw_bytes)
    expected_hash = cid.removeprefix("local:") if cid.startswith("local:") else None
    integrity_verified = (computed_hash == expected_hash) if expected_hash else True
    return {
        "ipfs_cid": cid,
        "storage_mode": storage_mode,
        "sha256_hash": computed_hash,
        "integrity_verified": integrity_verified,
        "content": json.loads(raw_bytes.decode("utf-8")),
    }
