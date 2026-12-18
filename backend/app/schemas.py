"""Pydantic models matching docs/shared-schemas.json."""

from decimal import Decimal
from typing import Literal
from pydantic import BaseModel


class Application(BaseModel):
    application_id: str
    borrower_id: str
    requested_amount_paise: int
    tenure_months: int
    purpose: str
    monthly_income_paise: int
    monthly_obligations_paise: int
    repayment_history_ratio: float
    created_at: str


class RiskPrediction(BaseModel):
    application_id: str
    risk_score: float
    risk_band: Literal["LOW", "MEDIUM", "HIGH"]
    recommended_apr_percent: Decimal
    model_version: str
    predicted_at: str


class KFS(BaseModel):
    kfs_id: str
    loan_id: str
    version: int
    principal_paise: int
    apr_percent: Decimal
    tenure_months: int
    emi_paise: int
    processing_fee_paise: int
    total_repayable_paise: int
    ipfs_cid: str
    sha256_hash: str


class BorrowerAcceptance(BaseModel):
    acceptance_id: str
    loan_id: str
    kfs_id: str
    borrower_id: str
    accepted: bool
    signature_hash: str
    accepted_at: str


class FinalAgreement(BaseModel):
    agreement_id: str
    loan_id: str
    principal_paise: int
    apr_percent: Decimal
    tenure_months: int
    emi_paise: int
    processing_fee_paise: int
    ipfs_cid: str
    sha256_hash: str
    uploaded_at: str


class VerificationResult(BaseModel):
    verification_id: str
    loan_id: str
    status: Literal["PASS", "BLOCKED", "REVIEW_REQUIRED"]
    mismatches: list[str]
    kfs_hash: str
    agreement_hash: str
    verified_at: str
