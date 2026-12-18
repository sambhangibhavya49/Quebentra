"""Loan decision, disbursement, repayment, and audit ledger router."""

import hashlib
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from supabase import Client

from app.dependencies import get_current_user, get_supabase, require_borrower, require_lender
from app.schemas import LoanDecisionRecord, LoanDecisionType, LoanEventRecord, ProfileRecord, RepaymentRecord, RepayRequest
from app.services.events import append_loan_event
from app.services.web3_bridge import disburse_on_chain, repay_on_chain

router = APIRouter(tags=["Lifecycle"])


class DecisionCreateRequest(BaseModel):
    """Request payload for POST /loans/{id}/decision."""

    decision: LoanDecisionType
    reason: str = ""


@router.post("/loans/{loan_id}/decision", response_model=LoanDecisionRecord, status_code=status.HTTP_201_CREATED)
def record_lender_decision(
    loan_id: UUID,
    body: DecisionCreateRequest,
    current_user: ProfileRecord = Depends(require_lender),
    supabase: Client = Depends(get_supabase),
) -> LoanDecisionRecord:
    """Record a lender's APPROVED/REJECTED decision for a loan."""
    record = {
        "loan_id": str(loan_id),
        "lender_id": str(current_user.user_id),
        "decision": body.decision,
        "reason": body.reason,
        "decided_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("loan_decisions").insert(record).execute()
    event_type = "LENDER_APPROVED" if body.decision == "APPROVED" else "LENDER_REJECTED"
    append_loan_event(supabase, loan_id, event_type, {"decision": body.decision, "reason": body.reason})
    return LoanDecisionRecord(**(res.data[0] if res.data else record))


@router.post("/loans/{loan_id}/disburse", status_code=status.HTTP_200_OK)
def disburse_loan(
    loan_id: UUID,
    _: ProfileRecord = Depends(require_lender),
    supabase: Client = Depends(get_supabase),
) -> dict[str, str]:
    """Disburse loan on-chain only if lender APPROVED, status ACCEPTED, and verification PASS."""
    app_res = supabase.table("applications").select("status").eq("loan_id", str(loan_id)).maybe_single().execute()
    if not app_res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Loan '{loan_id}' not found.")
    if app_res.data["status"] != "ACCEPTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Disbursement blocked: loan status is '{app_res.data['status']}', expected 'ACCEPTED'.",
        )

    dec_res = (
        supabase.table("loan_decisions")
        .select("decision")
        .eq("loan_id", str(loan_id))
        .order("decided_at", desc=True)
        .limit(1)
        .execute()
    )
    if not dec_res.data or dec_res.data[0]["decision"] != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Disbursement blocked: lender approval record is missing or not APPROVED.",
        )

    ver_res = (
        supabase.table("verifications")
        .select("result, differences_json")
        .eq("loan_id", str(loan_id))
        .order("verified_at", desc=True)
        .limit(1)
        .execute()
    )
    if not ver_res.data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Disbursement blocked: three-way verification has not been run.",
        )
    if ver_res.data[0]["result"] in ("BLOCKED", "REVIEW_REQUIRED"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": f"Disbursement blocked due to verification result: {ver_res.data[0]['result']}",
                "differences": ver_res.data[0].get("differences_json", {}),
            },
        )

    tx_hash = disburse_on_chain(loan_id)
    supabase.table("applications").update({"status": "DISBURSED"}).eq("loan_id", str(loan_id)).execute()
    append_loan_event(supabase, loan_id, "LOAN_DISBURSED", {"status": "DISBURSED", "tx_hash": tx_hash}, tx_hash=tx_hash)
    return {"loan_id": str(loan_id), "status": "DISBURSED", "tx_hash": tx_hash}


@router.post("/loans/{loan_id}/repay", response_model=RepaymentRecord, status_code=status.HTTP_201_CREATED)
def repay_loan(
    loan_id: UUID,
    body: RepayRequest,
    _: ProfileRecord = Depends(require_borrower),
    supabase: Client = Depends(get_supabase),
) -> RepaymentRecord:
    """Execute on-chain `repay(loanId)` and record repayment in `repayments`."""
    tx_hash = body.tx_hash or repay_on_chain(loan_id, body.amount)
    record = {
        "repayment_id": str(uuid4()),
        "loan_id": str(loan_id),
        "amount": body.amount,
        "status": "COMPLETED",
        "tx_hash": tx_hash,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("repayments").insert(record).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to record repayment.")
    append_loan_event(supabase, loan_id, "LOAN_REPAID", {"amount": body.amount, "tx_hash": tx_hash}, tx_hash=tx_hash)
    return RepaymentRecord(**res.data[0])


@router.get("/loans/{loan_id}/timeline", response_model=list[LoanEventRecord])
def get_loan_timeline(
    loan_id: UUID,
    _: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> list[LoanEventRecord]:
    """Return chronological append-only audit event history."""
    res = (
        supabase.table("loan_events")
        .select("*")
        .eq("loan_id", str(loan_id))
        .order("created_at", desc=False)
        .execute()
    )
    return [LoanEventRecord(**row) for row in (res.data or [])]


@router.post("/loans/{loan_id}/verify-audit-chain")
def verify_audit_chain(
    loan_id: UUID,
    _: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> dict[str, Any]:
    """Recompute SHA-256 hash linkages across stored `loan_events` to detect tampering."""
    res = (
        supabase.table("loan_events")
        .select("*")
        .eq("loan_id", str(loan_id))
        .order("created_at", desc=False)
        .execute()
    )
    events = res.data or []
    expected_prev = "0" * 64

    for idx, ev in enumerate(events):
        if ev["previous_hash"] != expected_prev:
            return {"tampered": True, "corrupted_index": idx, "reason": "previous_hash mismatch"}
        expected_hash = hashlib.sha256((ev["payload_hash"] + ev["previous_hash"]).encode("utf-8")).hexdigest()
        if ev["event_hash"] != expected_hash:
            return {"tampered": True, "corrupted_index": idx, "reason": "event_hash mismatch"}
        expected_prev = ev["event_hash"]

    return {"tampered": False, "event_count": len(events)}
