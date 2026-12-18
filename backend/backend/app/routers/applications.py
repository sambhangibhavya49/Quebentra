"""Loan applications router."""

from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.dependencies import get_current_user, get_supabase, require_role
from app.schemas import ApplicationCreateRequest, ApplicationRecord, ProfileRecord

router = APIRouter(prefix="/applications", tags=["Applications"])


@router.post("", response_model=ApplicationRecord, status_code=status.HTTP_201_CREATED)
def create_application(
    body: ApplicationCreateRequest,
    current_user: ProfileRecord = Depends(require_role("borrower")),
    supabase: Client = Depends(get_supabase),
) -> ApplicationRecord:
    """Submit a synthetic loan application as an authenticated borrower."""
    record = {
        "loan_id": str(uuid4()),
        "borrower_id": str(current_user.user_id),
        "requested_amount": body.requested_amount,
        "tenure_months": body.tenure_months,
        "synthetic_financial_inputs": body.synthetic_financial_inputs,
        "status": "submitted",
    }
    res = supabase.table("applications").insert(record).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist loan application.",
        )
    return ApplicationRecord(**res.data[0])


@router.get("/{loan_id}", response_model=ApplicationRecord)
def get_application(
    loan_id: UUID,
    current_user: ProfileRecord = Depends(get_current_user),
    supabase: Client = Depends(get_supabase),
) -> ApplicationRecord:
    """Fetch a loan application; borrowers can only view their own applications."""
    res = supabase.table("applications").select("*").eq("loan_id", str(loan_id)).maybe_single().execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Loan '{loan_id}' not found.")
    if current_user.demo_role == "borrower" and str(res.data["borrower_id"]) != str(current_user.user_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to another borrower's loan.")
    return ApplicationRecord(**res.data)
