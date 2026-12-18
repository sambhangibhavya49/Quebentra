"""Authentication and demo role switching router."""

from uuid import UUID
from fastapi import APIRouter, Depends, Header, HTTPException, status
from supabase import Client

from app.dependencies import get_supabase
from app.schemas import DemoRoleRequest, DemoRoleResponse, ProfileRecord

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/demo-role", response_model=DemoRoleResponse)
def set_demo_role(
    body: DemoRoleRequest,
    authorization: str | None = Header(default=None),
    supabase: Client = Depends(get_supabase),
) -> DemoRoleResponse:
    """Register or switch a borrower/lender demo profile and verify server-side authorization."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization Bearer token.",
        )

    token = authorization.removeprefix("Bearer ").strip()
    try:
        auth_resp = supabase.auth.get_user(token)
        if not auth_resp or not auth_resp.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Supabase session token.",
            )
        user_id = UUID(auth_resp.user.id)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authorization failed: {exc}",
        ) from exc

    existing = supabase.table("profiles").select("*").eq("user_id", str(user_id)).maybe_single().execute()

    if existing.data:
        update_payload = {"demo_role": body.demo_role}
        if body.display_name is not None:
            update_payload["display_name"] = body.display_name
        if body.wallet_address is not None:
            update_payload["wallet_address"] = body.wallet_address

        res = supabase.table("profiles").update(update_payload).eq("user_id", str(user_id)).execute()
        profile = ProfileRecord(**res.data[0])
        return DemoRoleResponse(profile=profile, message=f"Switched demo role to '{body.demo_role}'.")

    if not body.display_name or not body.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="display_name and wallet_address are required when registering a new profile.",
        )

    insert_payload = {
        "user_id": str(user_id),
        "demo_role": body.demo_role,
        "display_name": body.display_name,
        "wallet_address": body.wallet_address,
    }
    res = supabase.table("profiles").insert(insert_payload).execute()
    profile = ProfileRecord(**res.data[0])
    return DemoRoleResponse(profile=profile, message=f"Registered profile as '{body.demo_role}'.")
