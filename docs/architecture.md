# FINFORGE Architecture

## System Overview
FINFORGE enforces pre-disbursement loan terms integrity across four layers:

1. **Frontend (`frontend/`)**: Next.js App Router UI for Borrowers and Lenders.
2. **Backend (`backend/`)**: FastAPI orchestration, deterministic 3-way verifier (Approved Terms vs. KFS vs. Final Agreement), IPFS pinning, and Web3.py bridge.
3. **ML (`ml/`)**: Synthetic financial risk scoring using non-sensitive features.
4. **Smart Contract (`contracts/`)**: `LoanIntegrity.sol` stores only hashes, verification status, and disbursement/repayment state on-chain.

## Data Flow (Placeholder)
```
Borrower Application -> ML Risk Score -> Lender Approval & KFS (IPFS)
  -> Borrower Acceptance -> Final Agreement Upload (IPFS)
  -> Deterministic 3-Way Verifier -> On-Chain Record -> Disbursement & Repayment
```
