const { expect } = require("chai");
const { ethers } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("LoanIntegrity", function () {
  let loanIntegrity;
  let lender;
  let borrower;

  const loanId = "LN-2026-001";
  const approvedAmount = 5000000n; // 50,000.00 INR in paise
  const verificationHash = ethers.keccak256(ethers.toUtf8Bytes("kfs+agreement+identity-hash"));

  beforeEach(async function () {
    [lender, borrower] = await ethers.getSigners();
    const LoanIntegrity = await ethers.getContractFactory("LoanIntegrity");
    loanIntegrity = await LoanIntegrity.deploy();
    await loanIntegrity.waitForDeployment();
  });

  it("should emit LoanApproved and store loan state on approveLoan", async function () {
    await expect(loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount))
      .to.emit(loanIntegrity, "LoanApproved")
      .withArgs(loanId, lender.address, borrower.address, approvedAmount, anyValue);

    const loan = await loanIntegrity.getLoan(loanId);
    expect(loan.loanId).to.equal(loanId);
    expect(loan.lender).to.equal(lender.address);
    expect(loan.borrower).to.equal(borrower.address);
    expect(loan.approvedAmount).to.equal(approvedAmount);
    expect(loan.approved).to.equal(true);
    expect(loan.verificationPassed).to.equal(false);
    expect(loan.disbursed).to.equal(false);
    expect(loan.repaidAmount).to.equal(0n);
    expect(loan.exists).to.equal(true);
  });

  it("should reject disburse when lender has NOT approved", async function () {
    await expect(loanIntegrity.disburse("UNKNOWN-LOAN")).to.be.revertedWith("Loan does not exist");
  });

  it("should reject disburse when verification has NOT passed", async function () {
    await loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount);

    // Without calling recordVerification
    await expect(loanIntegrity.disburse(loanId)).to.be.revertedWith("Verification not passed");

    // With verificationPassed == false
    await expect(loanIntegrity.recordVerification(loanId, verificationHash, false))
      .to.emit(loanIntegrity, "VerificationRecorded")
      .withArgs(loanId, verificationHash, false, anyValue);

    await expect(loanIntegrity.disburse(loanId)).to.be.revertedWith("Verification not passed");
  });

  it("should succeed on disburse when approved, verified, and not yet disbursed", async function () {
    await loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount);
    await expect(loanIntegrity.recordVerification(loanId, verificationHash, true))
      .to.emit(loanIntegrity, "VerificationRecorded")
      .withArgs(loanId, verificationHash, true, anyValue);

    await expect(loanIntegrity.disburse(loanId))
      .to.emit(loanIntegrity, "LoanDisbursed")
      .withArgs(loanId, approvedAmount, anyValue);

    const loan = await loanIntegrity.getLoan(loanId);
    expect(loan.disbursed).to.equal(true);
  });

  it("should reject duplicate disburse when already disbursed", async function () {
    await loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount);
    await loanIntegrity.recordVerification(loanId, verificationHash, true);
    await loanIntegrity.disburse(loanId);

    await expect(loanIntegrity.disburse(loanId)).to.be.revertedWith("Already disbursed");
  });

  it("should reject repay with zero amount or amount exceeding outstanding balance", async function () {
    await loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount);
    await loanIntegrity.recordVerification(loanId, verificationHash, true);
    await loanIntegrity.disburse(loanId);

    await expect(loanIntegrity.repay(loanId, 0n)).to.be.revertedWith("Invalid repayment amount");
    await expect(loanIntegrity.repay(loanId, approvedAmount + 1n)).to.be.revertedWith(
      "Repayment exceeds outstanding balance"
    );
  });

  it("should succeed on valid partial repay and decrease outstanding balance accurately", async function () {
    await loanIntegrity.connect(lender).approveLoan(loanId, borrower.address, approvedAmount);
    await loanIntegrity.recordVerification(loanId, verificationHash, true);
    await loanIntegrity.disburse(loanId);

    const firstRepayment = 1500000n;
    const expectedRemainingAfterFirst = approvedAmount - firstRepayment;

    await expect(loanIntegrity.repay(loanId, firstRepayment))
      .to.emit(loanIntegrity, "RepaymentRecorded")
      .withArgs(loanId, firstRepayment, expectedRemainingAfterFirst, anyValue);

    let loan = await loanIntegrity.getLoan(loanId);
    expect(loan.repaidAmount).to.equal(firstRepayment);

    const secondRepayment = 3500000n;
    await expect(loanIntegrity.repay(loanId, secondRepayment))
      .to.emit(loanIntegrity, "RepaymentRecorded")
      .withArgs(loanId, secondRepayment, 0n, anyValue);

    loan = await loanIntegrity.getLoan(loanId);
    expect(loan.repaidAmount).to.equal(approvedAmount);
  });
});
