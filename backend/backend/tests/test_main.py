"""Automated pytest suite for FINFORGE Smart Lending MVP."""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_current_user, get_supabase, require_borrower, require_lender
from app.main import app
from app.schemas import ProfileRecord
from app.services import ipfs as ipfs_service


class _MockResponse:
    def __init__(self, data: Any) -> None:
        self.data = data


class _MockQuery:
    def __init__(self, table_data: list[dict[str, Any]]) -> None:
        self._table = table_data
        self._filters: list[tuple[str, Any]] = []
        self._order_col: str | None = None
        self._order_desc: bool = False
        self._limit: int | None = None
        self._single = False
        self._op = "select"
        self._payload: Any = None

    def select(self, *_: Any) -> "_MockQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "_MockQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "_MockQuery":
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col: str, val: Any) -> "_MockQuery":
        self._filters.append((col, val))
        return self

    def order(self, col: str, desc: bool = False) -> "_MockQuery":
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int) -> "_MockQuery":
        self._limit = n
        return self

    def maybe_single(self) -> "_MockQuery":
        self._single = True
        return self

    def execute(self) -> _MockResponse:
        if self._op == "insert":
            self._table.append(self._payload)
            return _MockResponse([self._payload])

        matched = [
            row for row in self._table if all(str(row.get(c)) == str(v) for c, v in self._filters)
        ]

        if self._op == "update":
            for row in matched:
                row.update(self._payload)
            return _MockResponse(matched)

        if self._order_col:
            matched = sorted(matched, key=lambda r: r.get(self._order_col) or "", reverse=self._order_desc)
        if self._limit is not None:
            matched = matched[: self._limit]
        if self._single:
            return _MockResponse(matched[0] if matched else None)
        return _MockResponse(matched)


class MockSupabaseClient:
    """In-memory Supabase table mock for deterministic unit tests."""

    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {
            "profiles": [],
            "applications": [],
            "kfs_versions": [],
            "borrower_acceptances": [],
            "agreements": [],
            "verifications": [],
            "loan_events": [],
            "loan_decisions": [],
            "repayments": [],
        }

    def table(self, name: str) -> _MockQuery:
        return _MockQuery(self.tables.setdefault(name, []))


@pytest.fixture()
def test_ctx():
    """Provide TestClient with mocked Supabase and authenticated borrower/lender."""
    db = MockSupabaseClient()
    ipfs_service._MOCK_IPFS_STORE.clear()

    borrower = ProfileRecord(
        user_id=uuid4(),
        demo_role="borrower",
        display_name="Demo Borrower",
        wallet_address="0x1111111111111111111111111111111111111111",
    )
    lender = ProfileRecord(
        user_id=uuid4(),
        demo_role="lender",
        display_name="Demo Lender",
        wallet_address="0x2222222222222222222222222222222222222222",
    )

    app.dependency_overrides[get_supabase] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: borrower
    app.dependency_overrides[require_borrower] = lambda: borrower
    app.dependency_overrides[require_lender] = lambda: lender

    with TestClient(app) as client:
        yield client, db, borrower, lender

    app.dependency_overrides.clear()


def _base_terms() -> dict[str, Any]:
    return {
        "principal": 100000.0,
        "apr": 18.5,
        "tenure": 12,
        "processing_fee": 2000.0,
        "emi": 9191.0,
        "penal_charges": 500.0,
    }


def _demo_sign(loan_id: str, version: int, kfs_hash: str, timestamp: str, signer: str) -> str:
    msg = f"{loan_id}:{version}:{kfs_hash}:{timestamp}"
    return "demo:" + hmac.new(signer.lower().encode("utf-8"), msg.encode("utf-8"), hashlib.sha256).hexdigest()


def _seed_loan_and_kfs(client: TestClient, db: MockSupabaseClient, borrower: ProfileRecord) -> tuple[str, dict[str, Any]]:
    loan_id = str(uuid4())
    db.tables["applications"].append(
        {
            "loan_id": loan_id,
            "borrower_id": str(borrower.user_id),
            "requested_amount": 100000.0,
            "tenure_months": 12,
            "synthetic_financial_inputs": {"income": 50000},
            "status": "SUBMITTED",
        }
    )
    kfs_resp = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, "normalized_terms_json": _base_terms()})
    assert kfs_resp.status_code == 201
    return loan_id, kfs_resp.json()


def test_kfs_hash_matching_pass(test_ctx) -> None:
    """Valid hash equality and demo signature passes borrower acceptance."""
    client, db, borrower, _ = test_ctx
    loan_id, kfs = _seed_loan_and_kfs(client, db, borrower)
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)

    resp = client.post(
        f"/loans/{loan_id}/acceptance",
        json={
            "kfs_id": kfs["kfs_id"],
            "signature": sig,
            "signer_identity": borrower.wallet_address,
            "timestamp": ts,
        },
    )
    assert resp.status_code == 201
    assert resp.json()["kfs_hash"] == kfs["sha256_hash"]


def test_apr_mismatch_blocks(test_ctx) -> None:
    """APR discrepancy (18.5% vs 21.0%) sets verification result to BLOCKED."""
    client, db, borrower, _ = test_ctx
    loan_id, kfs = _seed_loan_and_kfs(client, db, borrower)
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)
    client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "signature": sig, "signer_identity": borrower.wallet_address, "timestamp": ts},
    )

    bad_terms = _base_terms()
    bad_terms["apr"] = 21.0
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": bad_terms})

    ver_resp = client.post(f"/loans/{loan_id}/verify")
    assert ver_resp.status_code == 201
    data = ver_resp.json()
    assert data["result"] == "BLOCKED"
    assert "apr" in data["differences_json"]


def test_processing_fee_mismatch_blocks(test_ctx) -> None:
    """Processing fee discrepancy sets verification result to BLOCKED."""
    client, db, borrower, _ = test_ctx
    loan_id, kfs = _seed_loan_and_kfs(client, db, borrower)
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)
    client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "signature": sig, "signer_identity": borrower.wallet_address, "timestamp": ts},
    )

    bad_terms = _base_terms()
    bad_terms["processing_fee"] = 1499.0
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": bad_terms})

    ver_resp = client.post(f"/loans/{loan_id}/verify")
    assert ver_resp.status_code == 201
    data = ver_resp.json()
    assert data["result"] == "BLOCKED"
    assert "processing_fee" in data["differences_json"]


def test_ipfs_byte_tamper_fails(test_ctx) -> None:
    """Retrieved IPFS bytes mismatching DB hash fails integrity check with 409."""
    client, db, borrower, _ = test_ctx
    _, kfs = _seed_loan_and_kfs(client, db, borrower)
    cid = kfs["document_cid"]

    # Tamper with stored IPFS bytes
    ipfs_service._MOCK_IPFS_STORE[cid] = b'{"principal":999999}'

    resp = client.get(f"/documents/{cid}")
    assert resp.status_code == 409
    assert "integrity check failed" in resp.json()["detail"].lower()


def test_matching_terms_pass(test_ctx) -> None:
    """100% term equality across KFS, acceptance, and agreement sets result to PASS."""
    client, db, borrower, _ = test_ctx
    loan_id, kfs = _seed_loan_and_kfs(client, db, borrower)
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)
    client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "signature": sig, "signer_identity": borrower.wallet_address, "timestamp": ts},
    )
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": _base_terms()})

    ver_resp = client.post(f"/loans/{loan_id}/verify")
    assert ver_resp.status_code == 201
    data = ver_resp.json()
    assert data["result"] == "PASS"
    assert data["differences_json"] == {}


def test_unauthorized_access_denied(test_ctx) -> None:
    """Borrower requesting another borrower's private loan details receives 403."""
    client, db, _, _ = test_ctx
    other_borrower_id = str(uuid4())
    other_loan_id = str(uuid4())
    db.tables["applications"].append(
        {
            "loan_id": other_loan_id,
            "borrower_id": other_borrower_id,
            "requested_amount": 50000.0,
            "tenure_months": 12,
            "synthetic_financial_inputs": {"monthly_income": 75000, "existing_obligations": 15000},
            "status": "SUBMITTED",
        }
    )

    resp = client.get(f"/applications/{other_loan_id}")
    assert resp.status_code == 403


def test_disbursement_gating_blocks(test_ctx) -> None:
    """Disbursement fails with 400 Bad Request if verification result != 'PASS'."""
    client, db, borrower, _ = test_ctx
    loan_id, kfs = _seed_loan_and_kfs(client, db, borrower)
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)
    client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "signature": sig, "signer_identity": borrower.wallet_address, "timestamp": ts},
    )
    client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "reason": "OK"})

    bad_terms = _base_terms()
    bad_terms["apr"] = 21.0
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": bad_terms})
    ver_resp = client.post(f"/loans/{loan_id}/verify")
    assert ver_resp.json()["result"] == "BLOCKED"

    disb_resp = client.post(f"/loans/{loan_id}/disburse")
    assert disb_resp.status_code == 400
