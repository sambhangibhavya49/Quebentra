"""Agreement upload and Deterministic Three-Way Verification Engine router."""

from datetime import datetime, timezone
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.dependencies import get_current_user, get_supabase, require_lender
from app.schemas import AgreementCreateRequest, AgreementRecord, ProfileRecord, VerificationRecord
from app.services.events import append_loan_event
from app.services.ipfs import canonical_json_bytes, compute_sha256, upload_to_ipfs
from app.services.verification import run_three_way_verification

router = APIRouter(tags=["Verification"])


@router.post("/loans/{loan_id}/agreement", response_model=AgreementRecord, status_code=status.HTTP_201_CREATED)
async def upload_agreement(
    loan_id: UUID,
    body: AgreementCreateRequest,
    _: ProfileRecord = Depends(require_lender),
    supabase: Client = Depends(get_supabase),
) -> AgreementRecord:
    """Ingest final executed agreement terms, compute SHA-256, and upload to IPFS."""
    raw_bytes = canonical_json_bytes(body.normalized_terms_json)
    sha256_hash = compute_sha256(raw_bytes)
    cid = await upload_to_ipfs(raw_bytes, filename=f"agreement_{loan_id}.json")

    record = {
        "agreement_id": str(uuid4()),
        "loan_id": str(loan_id),
        "normalized_terms_json": body.normalized_terms_json,
        "document_cid": cid,
        "sha256_hash": sha256_hash,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("agreements").insert(record).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to store agreement.")
    append_loan_event(supabase, loan_id, "AGREEMENT_UPLOADED", {"document_cid": cid, "sha256_hash": sha256_hash})
    return AgreementRecord(**res.data[0])


@router.post("/loans/{loan_id}/verify", response_model=VerificationRecord, status_code=status.HTTP_201_CREATED)
def verify_loan_three_way(
    loan_id: UUID,
    _: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> VerificationRecord:
    """Run deterministic three-way verification across KFS, borrower acceptance, and agreement."""
    kfs_res = (
        supabase.table("kfs_versions")
        .select("*")
        .eq("loan_id", str(loan_id))
        .order("version", desc=True)
        .limit(1)
        .execute()
    )
    acc_res = (
        supabase.table("borrower_acceptances")
        .select("*")
        .eq("loan_id", str(loan_id))
        .order("verified_at", desc=True)
        .limit(1)
        .execute()
    )
    agr_res = (
        supabase.table("agreements")
        .select("*")
        .eq("loan_id", str(loan_id))
        .order("uploaded_at", desc=True)
        .limit(1)
        .execute()
    )

    if not kfs_res.data or not acc_res.data or not agr_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Missing KFS, borrower acceptance, or agreement required for three-way verification.",
        )

    kfs = kfs_res.data[0]
    acc = acc_res.data[0]
    agr = agr_res.data[0]

    result, differences = run_three_way_verification(
        kfs_terms=kfs["normalized_terms_json"],
        agreement_terms=agr["normalized_terms_json"],
        kfs_hash=kfs["sha256_hash"],
        accepted_hash=acc["kfs_hash"],
        agreement_hash=agr["sha256_hash"],
    )

    record = {
        "verification_id": str(uuid4()),
        "loan_id": str(loan_id),
        "kfs_hash": kfs["sha256_hash"],
        "accepted_hash": acc["kfs_hash"],
        "agreement_hash": agr["sha256_hash"],
        "result": result,
        "differences_json": differences,
        "verified_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("verifications").insert(record).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to store verification.")

    append_loan_event(supabase, loan_id, "THREE_WAY_VERIFICATION", {"result": result, "differences": differences})
    return VerificationRecord(**res.data[0])
