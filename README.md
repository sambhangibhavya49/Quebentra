# FINFORGE

**Pre-Disbursement Loan Terms Integrity Verification**

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014-black)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688)
![Solidity](https://img.shields.io/badge/Contracts-Solidity%200.8.20-363636)
![scikit-learn](https://img.shields.io/badge/ML-scikit--learn-F7931E)
![IPFS](https://img.shields.io/badge/Storage-IPFS%20%2B%20Supabase-65C2CB)

> [!IMPORTANT]
> **Hackathon Simulation Disclaimer:** FINFORGE is a hackathon prototype using synthetic data and test transactions only. It is **not** a real credit decision engine, legal-compliance certification, or integration with any bank, payment gateway, Aadhaar, or PAN system.

## 1. Core Promise
FINFORGE prevents pre-disbursement loan term tampering by deterministically verifying that:
1. The lender's disclosed **Key Facts Statement (KFS)**,
2. The exact KFS version **accepted by the borrower**, and
3. The **final loan agreement** submitted for execution

are 100% consistent before simulated disbursement is permitted.

---

## 2. Architecture & Tech Stack

```text
+-------------------------------------------------------------------+
|                        Frontend (Next.js)                         |
|  Next.js 14 App Router + Tailwind CSS + Supabase Auth Client      |
|  (7 screens: Login, Apply, KFS Review, Lender Queue, Verify,      |
|   Audit Timeline)                                                 |
+---------------------------------+---------------------------------+
                                  | REST (http://localhost:8000)
                                  v
+-------------------------------------------------------------------+
|                       Backend (FastAPI)                           |
|  - Supabase Postgres (10 tables + RLS)                            |
|  - Deterministic Normalizer (integer paise / Decimal)             |
|  - 3-Way Verifier (Approved vs. KFS vs. Final Agreement)          |
|  - Web3.py Bridge                                                 |
+----------+----------------------+----------------------+----------+
           |                      |                      |
           v                      v                      v
+------------------+   +--------------------+   +-------------------+
|   ML (sklearn)   |   |  IPFS (Kubo/Pinata)|   |  EVM Smart        |
|  LogisticReg.    |   |  CID + SHA-256     |   |  Contract         |
|  500-1000 rows   |   |  byte verification |   |  LoanIntegrity.sol|
|  synthetic data  |   |                    |   |  (hashes & state) |
+------------------+   +--------------------+   +-------------------+
```

### Privacy Boundary
Personal and financial documents stay **off-chain** (Supabase Postgres with Row Level Security + IPFS). Only cryptographic hashes (`kfsHash`, `agreementHash`), verification status (`PENDING`, `PASS`, `BLOCKED`), and minimal lifecycle events are recorded on-chain.

---

## 3. Repository Structure

```text
.
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── app/
│   │   ├── auth.py
│   │   ├── chain_client.py
│   │   ├── ipfs_client.py
│   │   ├── main.py
│   │   ├── schemas.py
│   │   └── verifier.py
│   ├── db/
│   │   └── schema.sql
│   ├── tests/
│   │   └── test_verifier.py
│   └── requirements.txt
├── contracts/
│   ├── LoanIntegrity.sol
│   └── test/
│       └── LoanIntegrity.test.js
├── docs/
│   ├── architecture.md
│   └── shared-schemas.json
├── frontend/
│   ├── next.config.mjs
│   ├── package.json
│   ├── postcss.config.mjs
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── app/
│       │   ├── page.tsx
│       │   ├── login/page.tsx
│       │   ├── borrower/apply/page.tsx
│       │   ├── borrower/loans/[id]/page.tsx
│       │   ├── lender/review/page.tsx
│       │   ├── lender/loans/[id]/verify/page.tsx
│       │   └── loans/[id]/timeline/page.tsx
│       └── lib/
│           ├── api.ts
│           └── supabase.ts
└── ml/
    ├── artifacts/
    │   └── .gitkeep
    ├── generate_data.py
    ├── requirements.txt
    └── train.py
```

---

## 4. Team & Ownership

| Member | Branch | Folder | Ownership |
| :--- | :--- | :--- | :--- |
| **Gothrika** | `feat/frontend-gothrika` | `frontend/` | Frontend & Integration (7 Next.js screens, borrower/lender journeys, verification UI) |
| **Manisha** | `feat/contracts-manisha` | `contracts/` | Solidity & Blockchain (`LoanIntegrity.sol`, deployment, valid/invalid disbursement & repayment tests) |
| **Bhavya** | `feat/ml-bhavya` | `ml/` | AI/ML (synthetic dataset generation, scikit-learn training pipeline, `/risk/predict`, feature-importance/coefficient explanations) |
| **Tulasi** | `feat/backend-tulasi` | `backend/` | Identity, Backend & IPFS (Supabase server-side roles, FastAPI endpoints, acceptance signature verification, 3-way verifier, IPFS upload/retrieval) |

---

## 5. Local Setup & Run Instructions

### Prerequisites
- **Node.js** (v20+ recommended; tested with v24.21.0) & **npm**
- **Python** (3.12+ recommended; tested with 3.13.6)
- **Local/Test EVM** (e.g., Hardhat node or Remix VM)
- **IPFS** (local Kubo node at `http://127.0.0.1:5001` or Pinata JWT)
- **Supabase** project (for Postgres + Auth)

### Environment Variables
Copy `.env.example` to `.env` and fill in your local/dev credentials (never commit `.env`):
```bash
cp .env.example .env
```

### 1. Smart Contract (`contracts/`)
Deploy `contracts/LoanIntegrity.sol` to your local EVM (`http://127.0.0.1:8545`) or Remix, and run the Hardhat/Mocha test suite in `contracts/test/LoanIntegrity.test.js`.

### 2. ML Dataset & Model Training (`ml/`)
```bash
cd ml
pip install -r requirements.txt
python generate_data.py
python train.py
```
This saves the trained pipeline to `ml/artifacts/risk_model.joblib`.

### 3. FastAPI Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# On Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
The API runs on `http://localhost:8000` (health check: `GET /health`).

### 4. Next.js Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
The UI runs on `http://localhost:3000`.

---

## 6. API Endpoints & Smart Contract Reference

### FastAPI Endpoints (`backend/app/main.py`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check |
| `POST` | `/auth/demo-role` | Demo role selection / verification |
| `POST` | `/applications` | Submit synthetic borrower application |
| `POST` | `/risk/predict` | Run ML risk scoring |
| `POST` | `/loans/{loan_id}/decision` | Record lender approval/rejection |
| `POST` | `/loans/{loan_id}/kfs` | Generate KFS & pin to IPFS |
| `POST` | `/loans/{loan_id}/acceptance` | Record borrower KFS acceptance & signature |
| `POST` | `/loans/{loan_id}/agreement` | Upload final agreement & pin to IPFS |
| `POST` | `/loans/{loan_id}/verify` | Run deterministic 3-way verification |
| `POST` | `/loans/{loan_id}/disburse` | Trigger simulated disbursement |
| `POST` | `/loans/{loan_id}/repay` | Record simulated repayment |
| `GET` | `/loans/{loan_id}/timeline` | Fetch hash-linked audit timeline |
| `GET` | `/documents/{cid}` | Retrieve document from IPFS |

### Smart Contract (`contracts/LoanIntegrity.sol`)
- `approveLoan(bytes32 loanId, bytes32 kfsHash)`
- `recordVerification(bytes32 loanId, VerificationStatus status, bytes32 agreementHash)`
- `disburse(bytes32 loanId)` — **Hard-gate:** reverts unless `approved == true`, `status == VerificationStatus.PASS`, and `disbursed == false`.
- `repay(bytes32 loanId, uint256 amountPaise)` — **Hard-gate:** reverts unless `disbursed == true` and `amountPaise > 0`.
- `getLoan(bytes32 loanId)`

---

## 7. AI/ML Model Notes & Limitations
- **Features:** `monthly_income`, `monthly_obligations`, `emi_to_income_ratio`, `repayment_history_ratio`, `debt_to_income_ratio` (no protected or sensitive attributes).
- **Model:** `LogisticRegression` wrapped in a `StandardScaler` scikit-learn `Pipeline`, trained on 800 synthetic rows (`ml/generate_data.py` + `ml/train.py`).
- **Evaluation:** Test-set accuracy printed during `python train.py`.
- **Sample Output:** `{"risk_score": 0.18, "risk_band": "LOW", "recommended_apr_percent": "12.50"}`.
- **Limitations:** Synthetic labels are illustrative only (not validated lending policy), and **AI is never used for equality checks**—all term comparisons are strictly deterministic.

---

## 8. 5-Minute Judge Demo Flow
1. **Borrower Sign-In & Application:** Sign in as Borrower and submit synthetic financial inputs.
2. **ML Risk Score:** View the generated risk score, band, and feature-based explanation.
3. **Lender Review & Approval:** Sign in as Lender, review the queue, and approve with a reason.
4. **KFS Generation:** Generate KFS (₹50,000 principal, 12 months, 18.5% APR, ₹999 processing fee) and pin to IPFS.
5. **Borrower Acceptance:** Borrower reviews and accepts the exact KFS version (hash + signature/demo identity proof).
6. **Tampered Agreement Upload:** Upload a tampered final agreement (e.g., 21% APR or ₹1,499 fee) → verifier returns `BLOCKED` and smart contract rejects `disburse()`.
7. **Corrected Agreement & Disbursement:** Upload the matching agreement → `PASS`, simulated disbursement succeeds, record one repayment, retrieve CID, and inspect the hash-linked audit timeline.

---

## 9. Verification & Test Cases
Run the full backend, ML, and E2E tamper-detection test suites with:
```bash
# Backend + E2E Integrity & Tamper-Detection Tests (uses repo .venv)
cd backend
..\.venv\Scripts\python.exe -m pytest tests/ -v

# Standalone ML Tests
cd ml
python -m pytest test_ml.py -v

# Seed 5-minute judge demo loan (₹50,000 / 12m / 18.50% APR / ₹999 fee)
python scripts/reset_demo.py
```

| # | Test Case | Expected Outcome |
| :--- | :--- | :--- |
| 1 | Separate borrower/lender auth & cross-borrower access denial | `403 Forbidden` |
| 2 | KFS hash match vs. wrong KFS ID/hash | Valid / rejected |
| 3 | APR mismatch (18.50% vs 21.00%), fee (₹999 vs ₹1,499), principal, or tenure | `BLOCKED` with field diff |
| 4 | Missing or unparseable required field | `REVIEW_REQUIRED / BLOCKED` |
| 5 | Disburse before lender approval or `PASS` verification | Rejected (`400`) / contract reverts |
| 6 | Valid disbursement after approval + `PASS` | `DISBURSED` |
| 7 | Partial repayment updates balance; excess repayment rejected | Updated / `400` |
| 8 | Tampered IPFS bytes & historical audit-event tamper detection | `integrity_verified: false` / chain invalid |

---

## 10. Known Limitations
- **Manual Field Confirmation:** Alongside final agreement upload, manual field confirmation is supported to avoid OCR parsing errors during live demos.
- **Demo Identity Proof:** When a browser wallet is not connected, borrower acceptance uses a demo keypair labeled as a demo identity proof.
- **Synthetic Data Only:** All borrower profiles, risk scores, and transactions are synthetic.
