"""IPFS upload, retrieval, and SHA-256 hashing utilities using Kubo HTTP API or mock storage."""

import hashlib
import json
from typing import Any
import httpx
from fastapi import HTTPException, status

from app.config import get_settings

# In-memory mock store used when `ipfs_mock_mode=True`
_MOCK_IPFS_STORE: dict[str, bytes] = {}


def canonical_json_bytes(data: dict[str, Any]) -> bytes:
    """Serialize a dictionary deterministically to UTF-8 JSON bytes for hashing."""
    return json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")


def compute_sha256(content: bytes) -> str:
    """Compute lowercase hex SHA-256 digest of raw bytes."""
    return hashlib.sha256(content).hexdigest()


async def upload_to_ipfs(content: bytes, filename: str = "kfs.json") -> str:
    """Upload bytes to IPFS via Kubo HTTP API (`/api/v0/add`) or mock store and return CID."""
    settings = get_settings()
    if settings.ipfs_mock_mode:
        digest = compute_sha256(content)
        mock_cid = f"bafybeimock{digest[:46]}"
        _MOCK_IPFS_STORE[mock_cid] = content
        return mock_cid

    url = f"{settings.ipfs_kubo_url.rstrip('/')}/api/v0/add"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, files={"file": (filename, content, "application/json")})
            resp.raise_for_status()
            payload = resp.json()
            return payload["Hash"]
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"IPFS Kubo upload failed: {exc}",
        ) from exc


async def retrieve_from_ipfs(cid: str) -> bytes:
    """Retrieve raw document bytes from IPFS via Kubo HTTP API (`/api/v0/cat`) or mock store."""
    settings = get_settings()
    if settings.ipfs_mock_mode:
        if cid not in _MOCK_IPFS_STORE:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document CID '{cid}' not found in mock IPFS store.",
            )
        return _MOCK_IPFS_STORE[cid]

    url = f"{settings.ipfs_kubo_url.rstrip('/')}/api/v0/cat"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, params={"arg": cid})
            resp.raise_for_status()
            return resp.content
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document CID '{cid}' not found on IPFS.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"IPFS Kubo retrieval failed: {exc}",
        ) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"IPFS Kubo connection error: {exc}",
        ) from exc
