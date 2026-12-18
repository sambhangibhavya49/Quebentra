"""Borrower KFS acceptance and cryptographic signature verification router."""

from datetime import datetime, timezone
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.dependencies import get_supabase, require_borrower
from app.schemas import AcceptanceCreateRequest, BorrowerAcceptanceRecord, ProfileRecord
from app.services.crypto import verify_acceptance_signature
from app.services.events import append_loan_event

router = APIRouter(tags=["Acceptance"])


@router.post(
    "/loans/{loan_id}/acceptance",
    response_model=BorrowerAcceptanceRecord,
    status_code=status.HTTP_201_CREATED,
)
def record_borrower_acceptance(
    loan_id: UUID,
    body: AcceptanceCreateRequest,
    current_user: ProfileRecord = Depends(require_borrower),
    supabase: Client = Depends(get_supabase),
) -> BorrowerAcceptanceRecord:
    """Verify a borrower's signed KFS acceptance message and record it in Supabase."""
    kfs_res = (
        supabase.table("kfs_versions")
        .select("*")
        .eq("kfs_id", str(body.kfs_id))
        .eq("loan_id", str(loan_id))
        .maybe_single()
        .execute()
    )
    if not kfs_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"KFS '{body.kfs_id}' for loan '{loan_id}' not found.",
        )

    kfs_record = kfs_res.data
    recovered_signer = verify_acceptance_signature(
        loan_id=str(loan_id),
        kfs_version=kfs_record["version"],
        kfs_sha256_hash=kfs_record["sha256_hash"],
        timestamp=body.timestamp,
        signature=body.signature,
        signer_identity=body.signer_identity,
    )

    verified_at = datetime.now(timezone.utc)
    record = {
        "acceptance_id": str(uuid4()),
        "loan_id": str(loan_id),
        "kfs_id": str(body.kfs_id),
        "kfs_hash": kfs_record["sha256_hash"],
        "signer_identity": recovered_signer,
        "signature": body.signature,
        "verified_at": verified_at.isoformat(),
    }
    res = supabase.table("borrower_acceptances").insert(record).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to record borrower acceptance.",
        )

    supabase.table("applications").update({"status": "ACCEPTED"}).eq("loan_id", str(loan_id)).execute()
    append_loan_event(
        supabase,
        loan_id,
        "BORROWER_ACCEPTED",
        {"kfs_id": str(body.kfs_id), "kfs_hash": kfs_record["sha256_hash"]},
    )
    return BorrowerAcceptanceRecord(**res.data[0])
