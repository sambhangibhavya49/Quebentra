"""Pydantic v2 schemas for all 10 FINFORGE Smart Lending MVP tables and API payloads."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


DemoRole = Literal["borrower", "lender"]
ApplicationStatus = Literal["DRAFT", "SUBMITTED", "KFS_ISSUED", "ACCEPTED", "DISBURSED", "REPAID", "REJECTED"]
VerificationResult = Literal["PASS", "BLOCKED", "REVIEW_REQUIRED"]
LoanDecisionType = Literal["APPROVED", "REJECTED"]


# --- 1. profiles ---
class ProfileRecord(BaseModel):
    """Database representation of `profiles`."""

    model_config = ConfigDict(from_attributes=True)
    user_id: UUID
    demo_role: DemoRole
    display_name: str = Field(..., min_length=1, max_length=100)
    wallet_address: str = Field(..., pattern=r"^0x[a-fA-F0-9]{40}$")


class DemoRoleRequest(BaseModel):
    """Request payload for POST /auth/demo-role."""

    demo_role: DemoRole
    display_name: str | None = Field(default=None, min_length=1, max_length=100)
    wallet_address: str | None = Field(default=None, pattern=r"^0x[a-fA-F0-9]{40}$")


class DemoRoleResponse(BaseModel):
    """Response payload for POST /auth/demo-role."""

    profile: ProfileRecord
    authorized: bool = True
    message: str


# --- 2. applications ---
class ApplicationCreateRequest(BaseModel):
    """Request payload for POST /applications."""

    requested_amount: float = Field(..., gt=0)
    tenure_months: int = Field(..., ge=1, le=360)
    synthetic_financial_inputs: dict[str, Any] = Field(default_factory=dict)


class ApplicationRecord(BaseModel):
    """Database representation of `applications`."""

    model_config = ConfigDict(from_attributes=True)
    loan_id: UUID
    borrower_id: UUID
    requested_amount: float
    tenure_months: int
    synthetic_financial_inputs: dict[str, Any]
    status: ApplicationStatus = "SUBMITTED"
    created_at: datetime | None = None


# --- 3. risk_assessments ---
class RiskAssessmentRecord(BaseModel):
    """Database representation of `risk_assessments`."""

    model_config = ConfigDict(from_attributes=True)
    loan_id: UUID
    model_version: str
    risk_probability: float = Field(..., ge=0.0, le=1.0)
    risk_band: str
    explanation_json: dict[str, Any] = Field(default_factory=dict)
    evaluated_at: datetime


# --- 4. loan_decisions ---
class LoanDecisionRecord(BaseModel):
    """Database representation of `loan_decisions`."""

    model_config = ConfigDict(from_attributes=True)
    loan_id: UUID
    lender_id: UUID
    decision: LoanDecisionType
    reason: str = ""
    decided_at: datetime


# --- 5. kfs_versions ---
class KFSCreateRequest(BaseModel):
    """Request payload for POST /loans/{id}/kfs."""

    version: int = Field(..., ge=1)
    normalized_terms_json: dict[str, Any]


class KFSVersionRecord(BaseModel):
    """Database representation of `kfs_versions`."""

    model_config = ConfigDict(from_attributes=True)
    kfs_id: UUID
    loan_id: UUID
    version: int
    normalized_terms_json: dict[str, Any]
    document_cid: str
    sha256_hash: str = Field(..., min_length=64, max_length=64)
    created_at: datetime | None = None


class DocumentVerifyResponse(BaseModel):
    """Response payload for GET /documents/{cid}."""

    cid: str
    sha256_hash: str
    integrity_verified: bool
    content: dict[str, Any]


# --- 6. borrower_acceptances ---
class AcceptanceCreateRequest(BaseModel):
    """Request payload for POST /loans/{id}/acceptance."""

    kfs_id: UUID
    signature: str = Field(..., min_length=6)
    signer_identity: str = Field(..., min_length=1)
    timestamp: str


class BorrowerAcceptanceRecord(BaseModel):
    """Database representation of `borrower_acceptances`."""

    model_config = ConfigDict(from_attributes=True)
    acceptance_id: UUID
    loan_id: UUID
    kfs_id: UUID
    kfs_hash: str
    signer_identity: str
    signature: str
    verified_at: datetime


# --- 7. agreements ---
class AgreementCreateRequest(BaseModel):
    """Request payload for POST /loans/{id}/agreement."""

    normalized_terms_json: dict[str, Any]


class AgreementRecord(BaseModel):
    """Database representation of `agreements`."""

    model_config = ConfigDict(from_attributes=True)
    agreement_id: UUID
    loan_id: UUID
    normalized_terms_json: dict[str, Any]
    document_cid: str
    sha256_hash: str = Field(..., min_length=64, max_length=64)
    uploaded_at: datetime | None = None


# --- 8. verifications ---
class VerificationRecord(BaseModel):
    """Database representation of `verifications`."""

    model_config = ConfigDict(from_attributes=True)
    verification_id: UUID
    loan_id: UUID
    kfs_hash: str
    accepted_hash: str
    agreement_hash: str
    result: VerificationResult
    differences_json: dict[str, Any] = Field(default_factory=dict)
    verified_at: datetime | None = None


# --- 9. loan_events ---
class LoanEventRecord(BaseModel):
    """Database representation of `loan_events`."""

    model_config = ConfigDict(from_attributes=True)
    event_id: UUID
    loan_id: UUID
    event_type: str
    payload_hash: str
    previous_hash: str
    event_hash: str
    tx_hash: str | None = None
    created_at: datetime | None = None


# --- 10. repayments ---
class RepayRequest(BaseModel):
    """Request payload for POST /loans/{id}/repay."""

    amount: float = Field(..., gt=0)
    tx_hash: str | None = None


class RepaymentRecord(BaseModel):
    """Database representation of `repayments`."""

    model_config = ConfigDict(from_attributes=True)
    repayment_id: UUID
    loan_id: UUID
    amount: float
    status: str = "COMPLETED"
    tx_hash: str | None = None
    created_at: datetime | None = None
