"""Supabase database interaction helpers for all core Smart Lending models."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4
from fastapi import HTTPException, status
from supabase import Client

from app.schemas import (
    AgreementRecord,
    ApplicationRecord,
    ApplicationStatus,
    BorrowerAcceptanceRecord,
    DemoRole,
    KFSVersionRecord,
    ProfileRecord,
    VerificationRecord,
    VerificationResult,
)


def get_profile(supabase: Client, user_id: UUID) -> ProfileRecord | None:
    """Fetch a user profile by user_id."""
    res = supabase.table("profiles").select("*").eq("user_id", str(user_id)).maybe_single().execute()
    return ProfileRecord(**res.data) if res.data else None


def upsert_profile(
    supabase: Client,
    user_id: UUID,
    demo_role: DemoRole,
    display_name: str,
    wallet_address: str,
) -> ProfileRecord:
    """Insert or update a user profile in `profiles`."""
    payload = {
        "user_id": str(user_id),
        "demo_role": demo_role,
        "display_name": display_name,
        "wallet_address": wallet_address,
    }
    res = supabase.table("profiles").upsert(payload, on_conflict="user_id").execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to upsert profile.")
    return ProfileRecord(**res.data[0])


def create_application(
    supabase: Client,
    borrower_id: UUID,
    requested_amount: float,
    tenure_months: int,
    synthetic_financial_inputs: dict[str, Any],
) -> ApplicationRecord:
    """Insert a new loan application in `applications`."""
    payload = {
        "loan_id": str(uuid4()),
        "borrower_id": str(borrower_id),
        "requested_amount": requested_amount,
        "tenure_months": tenure_months,
        "synthetic_financial_inputs": synthetic_financial_inputs,
        "status": "submitted",
    }
    res = supabase.table("applications").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create application.")
    return ApplicationRecord(**res.data[0])


def update_application_status(supabase: Client, loan_id: UUID, new_status: ApplicationStatus) -> None:
    """Update the status of an existing loan application."""
    supabase.table("applications").update({"status": new_status}).eq("loan_id", str(loan_id)).execute()


def create_kfs_version(
    supabase: Client,
    loan_id: UUID,
    version: int,
    normalized_terms_json: dict[str, Any],
    document_cid: str,
    sha256_hash: str,
) -> KFSVersionRecord:
    """Insert a new KFS version in `kfs_versions`."""
    payload = {
        "kfs_id": str(uuid4()),
        "loan_id": str(loan_id),
        "version": version,
        "normalized_terms_json": normalized_terms_json,
        "document_cid": document_cid,
        "sha256_hash": sha256_hash,
    }
    res = supabase.table("kfs_versions").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create KFS version.")
    return KFSVersionRecord(**res.data[0])


def create_borrower_acceptance(
    supabase: Client,
    loan_id: UUID,
    kfs_id: UUID,
    kfs_hash: str,
    signer_identity: str,
    signature: str,
) -> BorrowerAcceptanceRecord:
    """Record a verified borrower KFS acceptance in `borrower_acceptances`."""
    payload = {
        "acceptance_id": str(uuid4()),
        "loan_id": str(loan_id),
        "kfs_id": str(kfs_id),
        "kfs_hash": kfs_hash,
        "signer_identity": signer_identity,
        "signature": signature,
        "verified_at": datetime.now(timezone.utc).isoformat(),
    }
    res = supabase.table("borrower_acceptances").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to record acceptance.")
    return BorrowerAcceptanceRecord(**res.data[0])


def create_agreement(
    supabase: Client,
    loan_id: UUID,
    normalized_terms_json: dict[str, Any],
    document_cid: str,
    sha256_hash: str,
) -> AgreementRecord:
    """Insert a loan agreement in `agreements`."""
    payload = {
        "agreement_id": str(uuid4()),
        "loan_id": str(loan_id),
        "normalized_terms_json": normalized_terms_json,
        "document_cid": document_cid,
        "sha256_hash": sha256_hash,
    }
    res = supabase.table("agreements").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create agreement.")
    return AgreementRecord(**res.data[0])


def create_verification(
    supabase: Client,
    loan_id: UUID,
    kfs_hash: str,
    accepted_hash: str,
    agreement_hash: str,
    result: VerificationResult,
    differences_json: dict[str, Any] | None = None,
) -> VerificationRecord:
    """Insert a hash/terms verification record in `verifications`."""
    payload = {
        "verification_id": str(uuid4()),
        "loan_id": str(loan_id),
        "kfs_hash": kfs_hash,
        "accepted_hash": accepted_hash,
        "agreement_hash": agreement_hash,
        "result": result,
        "differences_json": differences_json or {},
    }
    res = supabase.table("verifications").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create verification.")
    return VerificationRecord(**res.data[0])
