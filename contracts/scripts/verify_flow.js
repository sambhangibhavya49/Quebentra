const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function expectRevert(actionName, txPromise) {
  try {
    const tx = await txPromise;
    await tx.wait();
    throw new Error(`Expected revert for "${actionName}", but transaction succeeded.`);
  } catch (err) {
    const msg = err?.shortMessage || err?.reason || err?.message || String(err);
    if (msg.startsWith('Expected revert for "')) {
      throw err;
    }
    console.log(`[PASS] Reverted as expected (${actionName}): ${msg}`);
  }
}

async function main() {
  const deploymentPath = path.join(__dirname, "..", "artifacts", "deployment.json");
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(
      `Missing ${deploymentPath}. Run "npx hardhat run scripts/deploy.js --network localhost" first.`
    );
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const [lender, borrower] = await hre.ethers.getSigners();
  const loanIntegrity = await hre.ethers.getContractAt(
    "LoanIntegrity",
    deployment.contractAddress,
    lender
  );

  const loanId = `LN-SMOKE-${Date.now()}`;
  const approvedAmount = 5000000n; // 50,000.00 INR in paise
  const partialRepayAmount = 1500000n; // 15,000.00 INR in paise
  const verificationHash = hre.ethers.keccak256(
    hre.ethers.toUtf8Bytes(`kfs+agreement+identity:${loanId}`)
  );

  console.log("=== FINFORGE LoanIntegrity Live Smoke Test ===");
  console.log("Contract:", deployment.contractAddress);
  console.log("Network:", hre.network.name, "| RPC:", deployment.rpcUrl);
  console.log("Loan ID:", loanId);
  console.log("Lender:", lender.address);
  console.log("Borrower:", borrower.address);
  console.log("");

  // 1. getLoan on fresh loan ID
  const freshLoan = await loanIntegrity.getLoan(loanId);
  console.log("[1] Fresh getLoan:", {
    exists: freshLoan.exists,
    approved: freshLoan.approved,
    verificationPassed: freshLoan.verificationPassed,
    disbursed: freshLoan.disbursed,
    repaidAmount: freshLoan.repaidAmount.toString(),
  });
  if (freshLoan.exists) {
    throw new Error("Expected fresh loan to have exists=false");
  }

  // 2. Attempt disburse before lender approval -> must revert
  console.log("[2] Attempting disburse before lender approval...");
  await expectRevert("disburse before approval", loanIntegrity.disburse(loanId));

  // 3. approveLoan + recordVerification(passed=false), then attempt disburse -> must revert
  console.log("[3] Approving loan and recording verification (passed=false)...");
  const approveTx = await loanIntegrity.approveLoan(loanId, borrower.address, approvedAmount);
  const approveReceipt = await approveTx.wait();
  console.log("    approveLoan tx:", approveReceipt.hash);

  const failVerifyTx = await loanIntegrity.recordVerification(loanId, verificationHash, false);
  const failVerifyReceipt = await failVerifyTx.wait();
  console.log("    recordVerification(false) tx:", failVerifyReceipt.hash);

  await expectRevert(
    "disburse when verificationPassed=false",
    loanIntegrity.disburse(loanId)
  );

  // 4. recordVerification(passed=true) + disburse -> must succeed
  console.log("[4] Recording verification (passed=true) and disbursing...");
  const passVerifyTx = await loanIntegrity.recordVerification(loanId, verificationHash, true);
  const passVerifyReceipt = await passVerifyTx.wait();
  console.log("    recordVerification(true) tx:", passVerifyReceipt.hash);

  const disburseTx = await loanIntegrity.disburse(loanId);
  const disburseReceipt = await disburseTx.wait();
  console.log("    disburse tx:", disburseReceipt.hash);

  for (const log of disburseReceipt.logs) {
    try {
      const parsed = loanIntegrity.interface.parseLog(log);
      if (parsed && parsed.name === "LoanDisbursed") {
        console.log("    Event LoanDisbursed:", {
          loanId: parsed.args.loanId,
          approvedAmount: parsed.args.approvedAmount.toString(),
          timestamp: parsed.args.timestamp.toString(),
        });
      }
    } catch (_) {}
  }

  // 5. Attempt repay > approvedAmount -> must revert
  console.log("[5] Attempting excess repayment (> approvedAmount)...");
  await expectRevert(
    "repay exceeding balance",
    loanIntegrity.repay(loanId, approvedAmount + 1n)
  );

  // 6. Valid partial repay -> confirm RepaymentRecorded event + reduced balance
  console.log("[6] Recording valid partial repayment...");
  const repayTx = await loanIntegrity.repay(loanId, partialRepayAmount);
  const repayReceipt = await repayTx.wait();
  console.log("    repay tx:", repayReceipt.hash);

  for (const log of repayReceipt.logs) {
    try {
      const parsed = loanIntegrity.interface.parseLog(log);
      if (parsed && parsed.name === "RepaymentRecorded") {
        console.log("    Event RepaymentRecorded:", {
          loanId: parsed.args.loanId,
          amount: parsed.args.amount.toString(),
          remainingBalance: parsed.args.remainingBalance.toString(),
          timestamp: parsed.args.timestamp.toString(),
        });
      }
    } catch (_) {}
  }

  const updatedLoan = await loanIntegrity.getLoan(loanId);
  const outstandingBalance = updatedLoan.approvedAmount - updatedLoan.repaidAmount;
  console.log("[PASS] Updated getLoan:", {
    loanId: updatedLoan.loanId,
    approvedAmount: updatedLoan.approvedAmount.toString(),
    repaidAmount: updatedLoan.repaidAmount.toString(),
    outstandingBalance: outstandingBalance.toString(),
    disbursed: updatedLoan.disbursed,
  });

  if (outstandingBalance !== approvedAmount - partialRepayAmount) {
    throw new Error("Outstanding balance mismatch after partial repayment");
  }

  console.log("\n=== All Checkpoint D smoke checks PASSED ===");
}

main().catch((error) => {
  console.error("Smoke test failed:", error);
  process.exitCode = 1;
});
