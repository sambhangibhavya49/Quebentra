"""Key Fact Statement (KFS) generation and IPFS document verification router."""

import json
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.dependencies import get_current_user, get_supabase, require_role
from app.schemas import DocumentVerifyResponse, KFSCreateRequest, KFSVersionRecord, ProfileRecord
from app.services.ipfs import (
    canonical_json_bytes,
    compute_sha256,
    retrieve_from_ipfs,
    upload_to_ipfs,
)

router = APIRouter(tags=["KFS & Documents"])


@router.post("/loans/{loan_id}/kfs", response_model=KFSVersionRecord, status_code=status.HTTP_201_CREATED)
async def create_kfs_version(
    loan_id: UUID,
    body: KFSCreateRequest,
    _: ProfileRecord = Depends(require_role("lender")),
    supabase: Client = Depends(get_supabase),
) -> KFSVersionRecord:
    """Store a generated KFS version, compute its SHA-256 hash, and upload to IPFS."""
    loan_res = supabase.table("applications").select("loan_id").eq("loan_id", str(loan_id)).maybe_single().execute()
    if not loan_res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Loan '{loan_id}' not found.")

    raw_bytes = canonical_json_bytes(body.normalized_terms_json)
    sha256_hash = compute_sha256(raw_bytes)
    cid = await upload_to_ipfs(raw_bytes, filename=f"kfs_{loan_id}_v{body.version}.json")

    record = {
        "kfs_id": str(uuid4()),
        "loan_id": str(loan_id),
        "version": body.version,
        "normalized_terms_json": body.normalized_terms_json,
        "document_cid": cid,
        "sha256_hash": sha256_hash,
    }
    res = supabase.table("kfs_versions").insert(record).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store KFS version.",
        )

    supabase.table("applications").update({"status": "kfs_issued"}).eq("loan_id", str(loan_id)).execute()
    return KFSVersionRecord(**res.data[0])


@router.get("/documents/{cid}", response_model=DocumentVerifyResponse)
async def get_and_verify_document(
    cid: str,
    _: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> DocumentVerifyResponse:
    """Retrieve an IPFS document by CID and verify its SHA-256 hash against the database."""
    kfs_res = (
        supabase.table("kfs_versions")
        .select("sha256_hash")
        .eq("document_cid", cid)
        .maybe_single()
        .execute()
    )
    if not kfs_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No KFS record found for CID '{cid}'.",
        )

    recorded_hash = kfs_res.data["sha256_hash"]
    raw_bytes = await retrieve_from_ipfs(cid)
    computed_hash = compute_sha256(raw_bytes)

    if computed_hash != recorded_hash:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Document integrity check failed: expected {recorded_hash}, got {computed_hash}.",
        )

    try:
        content = json.loads(raw_bytes.decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Retrieved IPFS document is not valid JSON: {exc}",
        ) from exc

    return DocumentVerifyResponse(
        cid=cid,
        sha256_hash=computed_hash,
        integrity_verified=True,
        content=content,
    )
