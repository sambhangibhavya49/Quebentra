# LoanIntegrity Backend Integration Guide (`chain_client.py`)

This document describes the on-chain interface for `LoanIntegrity.sol` so `backend/app/chain_client.py` can interact with it via `Web3.py`.

## Deployment Artifacts & RPC
- **Local Hardhat RPC URL:** `http://127.0.0.1:8545` (Chain ID: `31337`)
- **Deployment Manifest:** `contracts/artifacts/deployment.json`
  - Contains `contractAddress`, `rpcUrl`, `chainId`, `network`, `abiPath`, and `abi`.
- **Standalone ABI JSON:** `contracts/artifacts/LoanIntegrity.abi.json`

### Start Local Node, Deploy, and Smoke-Test
```bash
# Terminal 1: Start local EVM node
cd contracts
npx hardhat node

# Terminal 2: Deploy and export deployment.json + LoanIntegrity.abi.json
cd contracts
npx hardhat run scripts/deploy.js --network localhost

# Terminal 2: Run live end-to-end smoke test
npx hardhat run scripts/verify_flow.js --network localhost
```

## Contract Methods (`LoanIntegrity`)
All monetary amounts are in **integer paise** (`uint256`).

| Method | Signature | Description |
| :--- | :--- | :--- |
| `approveLoan` | `approveLoan(string loanId, address borrower, uint256 approvedAmount)` | Records lender (`msg.sender`) approval for `loanId`. Reverts if `loanId` is empty, `borrower == address(0)`, `approvedAmount == 0`, or loan already exists. |
| `recordVerification` | `recordVerification(string loanId, bytes32 verificationHash, bool passed)` | Records 3-way verification hash (`bytes32`, 32-byte digest) and `passed` flag. Reverts if loan does not exist. |
| `disburse` | `disburse(string loanId)` | Marks loan as disbursed. **Reverts** if loan does not exist, `approved == false`, `verificationPassed == false`, or `disbursed == true`. |
| `repay` | `repay(string loanId, uint256 amount)` | Records partial or full repayment. **Reverts** if loan does not exist, `disbursed == false`, `amount == 0`, or `repaidAmount + amount > approvedAmount`. |
| `getLoan` | `getLoan(string loanId) view returns (Loan)` | Returns `(loanId, lender, borrower, approvedAmount, approved, verificationHash, verificationPassed, disbursed, repaidAmount, exists)`. |

## Emitted Events
- `LoanApproved(string loanId, address indexed lender, address indexed borrower, uint256 approvedAmount, uint256 timestamp)`
- `VerificationRecorded(string loanId, bytes32 verificationHash, bool passed, uint256 timestamp)`
- `LoanDisbursed(string loanId, uint256 approvedAmount, uint256 timestamp)`
- `RepaymentRecorded(string loanId, uint256 amount, uint256 remainingBalance, uint256 timestamp)`

## Privacy Boundary
- Never send PII, PDFs, or raw financial statements on-chain.
- Compute `verificationHash` off-chain (e.g., `Web3.keccak(text=...)` or SHA-256 32-byte digest) and pass only the `bytes32` hash on-chain.
