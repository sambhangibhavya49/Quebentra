"""IPFS upload/retrieval & SHA-256 verification stub."""

import hashlib


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def upload_to_ipfs_stub(data: bytes) -> dict:
    digest = compute_sha256(data)
    return {
        "ipfs_cid": f"QmStub{digest[:12]}",
        "sha256_hash": digest,
    }


def fetch_from_ipfs_stub(cid: str) -> dict:
    return {
        "ipfs_cid": cid,
        "status": "stub_retrieved",
    }
