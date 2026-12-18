// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title LoanIntegrity
 * @notice Minimal on-chain integrity registry for FINFORGE.
 *         All personal and financial documents remain off-chain (IPFS / Supabase).
 */
contract LoanIntegrity {
    enum VerificationStatus {
        PENDING,
        PASS,
        BLOCKED
    }

    struct LoanRecord {
        bytes32 loanId;
        bytes32 kfsHash;
        bytes32 agreementHash;
        VerificationStatus status;
        bool approved;
        bool disbursed;
        uint256 totalRepaidPaise;
    }

    mapping(bytes32 => LoanRecord) private loans;

    event LoanApproved(bytes32 indexed loanId, bytes32 kfsHash);
    event VerificationRecorded(bytes32 indexed loanId, VerificationStatus status, bytes32 agreementHash);
    event LoanDisbursed(bytes32 indexed loanId, uint256 timestamp);
    event RepaymentRecorded(bytes32 indexed loanId, uint256 amountPaise, uint256 totalRepaidPaise);

    function approveLoan(bytes32 loanId, bytes32 kfsHash) external {
        LoanRecord storage record = loans[loanId];
        record.loanId = loanId;
        record.kfsHash = kfsHash;
        record.approved = true;
        emit LoanApproved(loanId, kfsHash);
    }

    function recordVerification(
        bytes32 loanId,
        VerificationStatus status,
        bytes32 agreementHash
    ) external {
        LoanRecord storage record = loans[loanId];
        require(record.approved, "Loan not approved");
        record.status = status;
        record.agreementHash = agreementHash;
        emit VerificationRecorded(loanId, status, agreementHash);
    }

    function disburse(bytes32 loanId) external {
        LoanRecord storage record = loans[loanId];
        require(record.approved, "Loan not approved");
        require(record.status == VerificationStatus.PASS, "Verification not passed");
        require(!record.disbursed, "Already disbursed");
        record.disbursed = true;
        emit LoanDisbursed(loanId, block.timestamp);
    }

    function repay(bytes32 loanId, uint256 amountPaise) external {
        LoanRecord storage record = loans[loanId];
        require(record.disbursed, "Loan not disbursed");
        require(amountPaise > 0, "Invalid repayment amount");
        record.totalRepaidPaise += amountPaise;
        emit RepaymentRecorded(loanId, amountPaise, record.totalRepaidPaise);
    }

    function getLoan(bytes32 loanId) external view returns (LoanRecord memory) {
        return loans[loanId];
    }
}
