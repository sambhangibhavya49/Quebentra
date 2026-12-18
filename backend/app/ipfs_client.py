"""IPFS upload/retrieval & SHA-256 verification with explicit local fallback."""

import hashlib
import os
import httpx

_LOCAL_DOC_STORE: dict[str, bytes] = {}


def compute_sha256(data: bytes) -> str:
    """Compute lowercase hex SHA-256 digest of raw bytes."""
    return hashlib.sha256(data).hexdigest()


def upload_document(data: bytes, filename: str = "document.json") -> dict:
    """Upload bytes to IPFS Kubo API if configured, else store in explicit local fallback."""
    digest = compute_sha256(data)
    ipfs_url = os.getenv("IPFS_API_URL", "").strip()

    if ipfs_url:
        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    f"{ipfs_url.rstrip('/')}/api/v0/add",
                    files={"file": (filename, data, "application/json")},
                )
                resp.raise_for_status()
                cid = resp.json()["Hash"]
                return {
                    "ipfs_cid": cid,
                    "sha256_hash": digest,
                    "storage_mode": "ipfs",
                }
        except Exception:
            pass

    local_cid = f"local:{digest}"
    _LOCAL_DOC_STORE[local_cid] = data
    return {
        "ipfs_cid": local_cid,
        "sha256_hash": digest,
        "storage_mode": "local_fallback",
    }


def fetch_document(cid: str) -> tuple[bytes, str]:
    """Fetch raw document bytes by CID from IPFS or local fallback.

    Returns (raw_bytes, storage_mode). Raises FileNotFoundError if not found.
    """
    if cid.startswith("local:"):
        if cid not in _LOCAL_DOC_STORE:
            raise FileNotFoundError(f"Document {cid} not found in local fallback store")
        return _LOCAL_DOC_STORE[cid], "local_fallback"

    ipfs_url = os.getenv("IPFS_API_URL", "").strip()
    if ipfs_url:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(f"{ipfs_url.rstrip('/')}/api/v0/cat", params={"arg": cid})
            if resp.status_code == 404:
                raise FileNotFoundError(f"Document {cid} not found on IPFS")
            resp.raise_for_status()
            return resp.content, "ipfs"

    raise FileNotFoundError(f"IPFS_API_URL not configured and {cid} not in local store")
