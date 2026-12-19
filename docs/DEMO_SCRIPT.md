# FINFORGE — 5-Minute Judge Demo Script

**Seeded Synthetic Loan:** `loan_judge_demo_50k` (`₹50,000` principal • `12 months` • `18.50% APR` • `₹999` processing fee)  
**Pre-Demo Reset Command:**
```powershell
.\.venv\Scripts\python.exe scripts/reset_demo.py
```

## Timed Walkthrough (5:00)

| Time | Step | Action & Talking Point |
| :--- | :--- | :--- |
| **0:00–0:45** | **1. Borrower Login & Apply** | Sign in as Borrower on `/login`. Submit synthetic application (`₹50,000`, `12m`, `₹1,20,000` income, `₹24,000` obligations, `0.95` repayment ratio — zero PII). |
| **0:45–1:30** | **2. ML Risk Indication** | Open Lender Review (`/lender/review`). Show `LOW` risk band (`0.0` probability), `StandardScaler + LogisticRegression`, held-out test metrics (`90.58%` accuracy, `0.9717` ROC-AUC), and top 3 factors. Emphasize the lender decides. |
| **1:30–2:15** | **3. Approve & Generate KFS v1** | Lender approves with reason → generates KFS v1 (`₹50,000`, `12m`, `18.50% APR`, `₹999 fee`) and pins to IPFS (or explicit `local_fallback`) with SHA-256 hash. |
| **2:15–2:50** | **4. Borrower Acceptance** | Borrower opens KFS v1, reviews exact terms + CID, and records acceptance proof (labeled `demo_identity_proof` when no wallet is connected). |
| **2:50–3:45** | **5. Tampered Agreement → BLOCKED** | Upload a tampered final agreement (`21.00% APR` or `₹1,499 fee`). Verifier returns **`BLOCKED`** with field-level mismatch, and `disburse` is **rejected (`400` / contract revert)**. |
| **3:45–4:30** | **6. Corrected Agreement → PASS** | Upload the matching final agreement (`18.50% APR`, `₹999 fee`). Verifier returns **`PASS`** → execute simulated disbursement and record one partial repayment. |
| **4:30–5:00** | **7. Audit Timeline & IPFS Check** | Open `/loans/[id]/timeline` to show hash-linked events and retrieve document by CID showing `integrity_verified: true`. |

## Known Limitations
- **Synthetic Data Only:** All borrower profiles, applications, and labels are synthetic demonstration data—no real Aadhaar, PAN, bank accounts, or payment gateways.
- **Illustrative ML Labels:** Risk scores are advisory demo indications only, not validated lending policy or claims of production fairness.
- **Test-Only Transactions:** Disbursements, repayments, and blockchain calls are local/test simulations only.
