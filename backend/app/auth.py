"""Server-side Supabase role & signature verification stubs."""

from fastapi import Header, HTTPException


def verify_role(expected_role: str, x_demo_role: str | None = Header(default=None)) -> str:
    """Stub role check for Checkpoint A."""
    if x_demo_role and x_demo_role != expected_role:
        raise HTTPException(status_code=403, detail=f"Expected role {expected_role}")
    return x_demo_role or expected_role


def verify_signature(payload_hash: str, signature: str) -> bool:
    """Stub signature verification."""
    return bool(payload_hash and signature)
