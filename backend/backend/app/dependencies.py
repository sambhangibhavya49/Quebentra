"""FastAPI dependencies for Supabase client, authentication, and role-based access control."""

from typing import Callable
from uuid import UUID
from fastapi import Depends, Header, HTTPException, status
from supabase import Client, create_client

from app.config import Settings, get_settings
from app.schemas import DemoRole, ProfileRecord


def get_supabase(settings: Settings = Depends(get_settings)) -> Client:
    """Provide a configured Supabase client instance."""
    return create_client(settings.supabase_url, settings.supabase_service_key)


def get_current_user(
    authorization: str | None = Header(default=None),
    supabase: Client = Depends(get_supabase),
) -> ProfileRecord:
    """Validate Supabase JWT Bearer token and load the user's profile."""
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
            detail=f"Token verification failed: {exc}",
        ) from exc

    res = supabase.table("profiles").select("*").eq("user_id", str(user_id)).maybe_single().execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User profile not found. Call POST /auth/demo-role to initialize.",
        )
    return ProfileRecord(**res.data)


def require_role(allowed_role: DemoRole) -> Callable[[ProfileRecord], ProfileRecord]:
    """Dependency factory enforcing that the authenticated user holds `allowed_role`."""

    def _role_checker(current_user: ProfileRecord = Depends(get_current_user)) -> ProfileRecord:
        if current_user.demo_role != allowed_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action requires '{allowed_role}' role; current role is '{current_user.demo_role}'.",
            )
        return current_user

    return _role_checker


require_borrower = require_role("borrower")
require_lender = require_role("lender")
