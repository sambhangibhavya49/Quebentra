"""End-to-End Hackathon Demo Lifecycle Script for FINFORGE Smart Lending MVP."""

import hashlib
import hmac
from datetime import datetime, timezone
from uuid import uuid4
from fastapi.testclient import TestClient

from app.dependencies import get_current_user, get_supabase, require_borrower, require_lender
from app.main import app
from app.schemas import ProfileRecord
from tests.test_main import MockSupabaseClient


def _demo_sign(loan_id: str, version: int, kfs_hash: str, timestamp: str, signer: str) -> str:
    msg = f"{loan_id}:{version}:{kfs_hash}:{timestamp}"
    return "demo:" + hmac.new(signer.lower().encode("utf-8"), msg.encode("utf-8"), hashlib.sha256).hexdigest()


def main() -> None:
    """Execute the full 11-step Smart Lending MVP lifecycle."""
    db = MockSupabaseClient()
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

    client = TestClient(app)

    # a) Register Borrower & Lender demo profiles
    db.tables["profiles"].extend([borrower.model_dump(mode="json"), lender.model_dump(mode="json")])
    print("[a] Registered Borrower & Lender demo profiles.")

    # b) Submit synthetic loan application (₹50,000, 12 months)
    app_resp = client.post(
        "/applications",
        json={
            "requested_amount": 50000.0,
            "tenure_months": 12,
            "synthetic_financial_inputs": {"income": 75000, "obligations": 15000},
        },
    )
    assert app_resp.status_code == 201, app_resp.text
    loan_id = app_resp.json()["loan_id"]
    print(f"[b] Submitted loan application: {loan_id}")

    # c) Run ML risk model assessment
    risk_resp = client.post(
        "/risk/predict",
        json={"loan_id": loan_id, "income": 75000, "requested_amount": 50000, "tenure_months": 12, "obligations": 15000},
    )
    assert risk_resp.status_code == 201, risk_resp.text
    print(f"[c] ML Risk Assessment: {risk_resp.json()['risk_band']} ({risk_resp.json()['risk_probability']})")

    # d) Record Lender approval
    dec_resp = client.post(f"/loans/{loan_id}/decision", json={"decision": "APPROVED", "reason": "Strong DTI"})
    assert dec_resp.status_code == 201, dec_resp.text
    print("[d] Recorded Lender approval.")

    # e) Disclose KFS v1 terms and upload to IPFS
    kfs_terms = {
        "principal": 50000.0,
        "apr": 18.5,
        "tenure": 12,
        "processing_fee": 999.0,
        "emi": 4595.0,
        "penal_charges": 500.0,
    }
    kfs_resp = client.post(f"/loans/{loan_id}/kfs", json={"version": 1, "normalized_terms_json": kfs_terms})
    assert kfs_resp.status_code == 201, kfs_resp.text
    kfs = kfs_resp.json()
    print(f"[e] Disclosed KFS v1 (CID: {kfs['document_cid']})")

    # f) Record Borrower cryptographic signature acceptance
    ts = datetime.now(timezone.utc).isoformat()
    sig = _demo_sign(loan_id, kfs["version"], kfs["sha256_hash"], ts, borrower.wallet_address)
    acc_resp = client.post(
        f"/loans/{loan_id}/acceptance",
        json={"kfs_id": kfs["kfs_id"], "signature": sig, "signer_identity": borrower.wallet_address, "timestamp": ts},
    )
    assert acc_resp.status_code == 201, acc_resp.text
    print("[f] Recorded Borrower cryptographic acceptance.")

    # g) Upload TAMPERED final agreement (APR 21.0% vs 18.5%) -> Assert BLOCKED and /disburse rejected
    tampered_terms = dict(kfs_terms)
    tampered_terms["apr"] = 21.0
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": tampered_terms})
    ver_bad = client.post(f"/loans/{loan_id}/verify")
    assert ver_bad.json()["result"] == "BLOCKED"
    disb_bad = client.post(f"/loans/{loan_id}/disburse")
    assert disb_bad.status_code == 400
    print("[g] Tampered agreement (APR 21.0%) -> BLOCKED & /disburse rejected (400).")

    # h) Upload CORRECT matching final agreement -> Assert PASS
    client.post(f"/loans/{loan_id}/agreement", json={"normalized_terms_json": kfs_terms})
    ver_ok = client.post(f"/loans/{loan_id}/verify")
    assert ver_ok.json()["result"] == "PASS"
    print("[h] Matching agreement -> Verification PASS.")

    # i) Execute /disburse -> Verify transaction hash recorded
    disb_ok = client.post(f"/loans/{loan_id}/disburse")
    assert disb_ok.status_code == 200, disb_ok.text
    print(f"[i] Disbursed on-chain! tx_hash={disb_ok.json()['tx_hash']}")

    # j) Execute /repay -> Verify state updated
    repay_resp = client.post(f"/loans/{loan_id}/repay", json={"amount": 4595.0})
    assert repay_resp.status_code == 201, repay_resp.text
    print(f"[j] Repayment recorded! tx_hash={repay_resp.json()['tx_hash']}")

    # k) Verify audit event chain integrity
    audit_resp = client.post(f"/loans/{loan_id}/verify-audit-chain")
    assert audit_resp.status_code == 200
    assert audit_resp.json()["tampered"] is False
    print(f"[k] Audit chain verified: {audit_resp.json()['event_count']} events, tampered=False.")
    print("\nE2E DEMO LIFECYCLE PASSED 100%!")


if __name__ == "__main__":
    main()
