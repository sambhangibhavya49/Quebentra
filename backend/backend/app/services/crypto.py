"""Cryptographic signature verification using Web3.py / eth_account with demo keypair fallback."""

import hashlib
import hmac
from eth_account import Account
from eth_account.messages import encode_defunct
from fastapi import HTTPException, status


def build_canonical_acceptance_message(
    loan_id: str,
    kfs_version: int,
    kfs_sha256_hash: str,
    timestamp: str,
) -> str:
    """Build the canonical acceptance message string."""
    return f"{loan_id}:{kfs_version}:{kfs_sha256_hash}:{timestamp}"


def verify_acceptance_signature(
    loan_id: str,
    kfs_version: int,
    kfs_sha256_hash: str,
    timestamp: str,
    signature: str,
    signer_identity: str,
) -> str:
    """Verify an EIP-191 signature against `signer_identity`, with demo HMAC fallback."""
    canonical_message = build_canonical_acceptance_message(
        loan_id=loan_id,
        kfs_version=kfs_version,
        kfs_sha256_hash=kfs_sha256_hash,
        timestamp=timestamp,
    )

    if signature.startswith("demo:"):
        expected_sig = "demo:" + hmac.new(
            signer_identity.lower().encode("utf-8"),
            canonical_message.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(signature, expected_sig):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Demo signature verification failed.",
            )
        return signer_identity

    message = encode_defunct(text=canonical_message)
    try:
        recovered_address = Account.recover_message(message, signature=signature)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Malformed cryptographic signature: {exc}",
        ) from exc

    if recovered_address.lower() != signer_identity.lower():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Signature signer mismatch: recovered {recovered_address}, expected {signer_identity}.",
        )
    return recovered_address
