// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title LoanIntegrity
 * @notice On-chain enforcement layer for FINFORGE.
 *         All personal and financial documents remain strictly off-chain;
 *         only hashes and minimal event metadata are stored/emitted on-chain.
 */
contract LoanIntegrity {
    struct Loan {
        string loanId;
        address lender;
        address borrower;
        uint256 approvedAmount;
        bool approved;
        bytes32 verificationHash;
        bool verificationPassed;
        bool disbursed;
        uint256 repaidAmount;
        bool exists;
    }

    mapping(string => Loan) private loans;

    event LoanApproved(
        string loanId,
        address indexed lender,
        address indexed borrower,
        uint256 approvedAmount,
        uint256 timestamp
    );
    event VerificationRecorded(
        string loanId,
        bytes32 verificationHash,
        bool passed,
        uint256 timestamp
    );
    event LoanDisbursed(
        string loanId,
        uint256 approvedAmount,
        uint256 timestamp
    );
    event RepaymentRecorded(
        string loanId,
        uint256 amount,
        uint256 remainingBalance,
        uint256 timestamp
    );

    /**
     * @notice Records lender approval for a loan.
     * @param loanId Unique loan identifier
     * @param borrower Borrower address
     * @param approvedAmount Approved loan amount in integer paise
     */
    function approveLoan(
        string calldata loanId,
        address borrower,
        uint256 approvedAmount
    ) external {
        require(bytes(loanId).length > 0, "Invalid loanId");
        require(borrower != address(0), "Invalid borrower");
        require(approvedAmount > 0, "Invalid approvedAmount");

        Loan storage loan = loans[loanId];
        require(!loan.exists, "Loan already exists");

        loan.loanId = loanId;
        loan.lender = msg.sender;
        loan.borrower = borrower;
        loan.approvedAmount = approvedAmount;
        loan.approved = true;
        loan.exists = true;

        emit LoanApproved(
            loanId,
            msg.sender,
            borrower,
            approvedAmount,
            block.timestamp
        );
    }

    /**
     * @notice Records the three-way verification hash and pass/fail status.
     * @param loanId Unique loan identifier
     * @param verificationHash Hash of off-chain verification artifacts
     * @param passed Whether verification passed
     */
    function recordVerification(
        string calldata loanId,
        bytes32 verificationHash,
        bool passed
    ) external {
        Loan storage loan = loans[loanId];
        require(loan.exists, "Loan does not exist");

        loan.verificationHash = verificationHash;
        loan.verificationPassed = passed;

        emit VerificationRecorded(
            loanId,
            verificationHash,
            passed,
            block.timestamp
        );
    }

    /**
     * @notice Disburses an approved and verified loan.
     * @param loanId Unique loan identifier
     */
    function disburse(string calldata loanId) external {
        Loan storage loan = loans[loanId];
        require(loan.exists, "Loan does not exist");
        require(loan.approved, "Loan not approved");
        require(loan.verificationPassed, "Verification not passed");
        require(!loan.disbursed, "Already disbursed");

        loan.disbursed = true;

        emit LoanDisbursed(loanId, loan.approvedAmount, block.timestamp);
    }

    /**
     * @notice Records a partial or full repayment for a disbursed loan.
     * @param loanId Unique loan identifier
     * @param amount Repayment amount in integer paise
     */
    function repay(string calldata loanId, uint256 amount) external {
        Loan storage loan = loans[loanId];
        require(loan.exists, "Loan does not exist");
        require(loan.disbursed, "Loan not disbursed");
        require(amount > 0, "Invalid repayment amount");
        require(
            loan.repaidAmount + amount <= loan.approvedAmount,
            "Repayment exceeds outstanding balance"
        );

        loan.repaidAmount += amount;

        emit RepaymentRecorded(
            loanId,
            amount,
            loan.approvedAmount - loan.repaidAmount,
            block.timestamp
        );
    }

    /**
     * @notice Returns the full on-chain state for a loan.
     * @param loanId Unique loan identifier
     */
    function getLoan(string calldata loanId) external view returns (Loan memory) {
        return loans[loanId];
    }
}
