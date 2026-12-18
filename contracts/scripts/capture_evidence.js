const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const hre = require("hardhat");

function runUnitTests() {
  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  try {
    const out = execFileSync(npxBin, ["hardhat", "test"], {
      cwd: path.join(__dirname, ".."),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { passed: true, output: out.trim() };
  } catch (err) {
    const combined = [err.stdout, err.stderr, err.message].filter(Boolean).join("\n").trim();
    return { passed: false, output: combined };
  }
}

async function expectRevert(txPromise) {
  try {
    const tx = await txPromise;
    await tx.wait();
    throw new Error("Expected transaction to revert, but it succeeded.");
  } catch (err) {
    if (err.message === "Expected transaction to revert, but it succeeded.") {
      throw err;
    }
    return err?.shortMessage || err?.reason || err?.message || String(err);
  }
}

function extractEvents(iface, receipt) {
  const events = [];
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed) {
        const args = {};
        for (const key of Object.keys(parsed.args)) {
          if (Number.isNaN(Number(key))) {
            const val = parsed.args[key];
            args[key] = typeof val === "bigint" ? val.toString() : val;
          }
        }
        events.push({ name: parsed.name, args });
      }
    } catch (_) {}
  }
  return events;
}

async function main() {
  const testResult = runUnitTests();

  const deploymentPath = path.join(__dirname, "..", "artifacts", "deployment.json");
  let loanIntegrity;
  let contractAddress;
  const [lender, borrower] = await hre.ethers.getSigners();

  if (fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    contractAddress = deployment.contractAddress;
    loanIntegrity = await hre.ethers.getContractAt("LoanIntegrity", contractAddress, lender);
  } else {
    const Factory = await hre.ethers.getContractFactory("LoanIntegrity");
    loanIntegrity = await Factory.deploy();
    await loanIntegrity.waitForDeployment();
    contractAddress = await loanIntegrity.getAddress();
  }

  const loanId = `LN-EVIDENCE-${Date.now()}`;
  const approvedAmount = 5000000n; // ₹50,000 in paise
  const partialRepay = 1500000n; // ₹15,000 in paise
  const verificationHash = hre.ethers.keccak256(
    hre.ethers.toUtf8Bytes(`kfs+agreement+identity:${loanId}`)
  );

  // (a) Rejected disburse when lender has NOT approved
  const unapprovedRevert = await expectRevert(loanIntegrity.disburse(`${loanId}-UNAPPROVED`));

  // (b) Approve loan + recordVerification(passed=false), then rejected disburse
  const approveTx = await loanIntegrity.approveLoan(loanId, borrower.address, approvedAmount);
  const approveReceipt = await approveTx.wait();
  const approveEvents = extractEvents(loanIntegrity.interface, approveReceipt);

  const verifyFailTx = await loanIntegrity.recordVerification(loanId, verificationHash, false);
  const verifyFailReceipt = await verifyFailTx.wait();
  const verifyFailEvents = extractEvents(loanIntegrity.interface, verifyFailReceipt);

  const unverifiedRevert = await expectRevert(loanIntegrity.disburse(loanId));

  // (c) recordVerification(passed=true) + successful disburse
  const verifyPassTx = await loanIntegrity.recordVerification(loanId, verificationHash, true);
  const verifyPassReceipt = await verifyPassTx.wait();
  const verifyPassEvents = extractEvents(loanIntegrity.interface, verifyPassReceipt);

  const disburseTx = await loanIntegrity.disburse(loanId);
  const disburseReceipt = await disburseTx.wait();
  const disburseEvents = extractEvents(loanIntegrity.interface, disburseReceipt);

  // (d) Rejected repay exceeding outstanding balance
  const excessRepayRevert = await expectRevert(
    loanIntegrity.repay(loanId, approvedAmount + 1n)
  );

  // (e) Valid partial repay + updated getLoan
  const repayTx = await loanIntegrity.repay(loanId, partialRepay);
  const repayReceipt = await repayTx.wait();
  const repayEvents = extractEvents(loanIntegrity.interface, repayReceipt);

  const updatedLoan = await loanIntegrity.getLoan(loanId);
  const outstandingBalance = updatedLoan.approvedAmount - updatedLoan.repaidAmount;

  const evidenceMd = `# LoanIntegrity Checkpoint D Evidence

Generated: ${new Date().toISOString()}
Network: \`${hre.network.name}\` | Contract: \`${contractAddress}\`
Loan ID: \`${loanId}\`

## 1. Hardhat Unit Test Summary (\`npx hardhat test\`)
Status: **${testResult.passed ? "PASSED" : "FAILED"}**

\`\`\`text
${testResult.output}
\`\`\`

## 2. Live Contract & Event Verification

### a) Rejected \`disburse\` when lender has NOT approved
- **Result:** Reverted as expected
- **Error:** \`${unapprovedRevert}\`

### b) Rejected \`disburse\` when verification has NOT passed (\`verificationPassed == false\`)
- **\`approveLoan\` tx:** \`${approveReceipt.hash}\`
  - Events: \`${JSON.stringify(approveEvents)}\`
- **\`recordVerification(false)\` tx:** \`${verifyFailReceipt.hash}\`
  - Events: \`${JSON.stringify(verifyFailEvents)}\`
- **\`disburse\` Result:** Reverted as expected (\`${unverifiedRevert}\`)

### c) Successful \`disburse\` when approved and verified
- **\`recordVerification(true)\` tx:** \`${verifyPassReceipt.hash}\`
  - Events: \`${JSON.stringify(verifyPassEvents)}\`
- **\`disburse\` tx:** \`${disburseReceipt.hash}\`
  - Events: \`${JSON.stringify(disburseEvents)}\`

### d) Rejected \`repay\` when repayment exceeds outstanding balance
- **Attempted Amount:** \`${(approvedAmount + 1n).toString()}\` paise
- **Result:** Reverted as expected (\`${excessRepayRevert}\`)

### e) Successful partial \`repay\` and updated \`getLoan\` state
- **\`repay\` tx:** \`${repayReceipt.hash}\`
  - Events: \`${JSON.stringify(repayEvents)}\`
- **Updated \`getLoan\` State:**
  - \`approvedAmount\`: \`${updatedLoan.approvedAmount.toString()}\` paise
  - \`repaidAmount\`: \`${updatedLoan.repaidAmount.toString()}\` paise
  - \`outstandingBalance\`: \`${outstandingBalance.toString()}\` paise
  - \`disbursed\`: \`${updatedLoan.disbursed}\`

## 3. Privacy Boundary Confirmation
- Only \`loanId\`, participant addresses, integer paise amounts, boolean flags, \`bytes32 verificationHash\`, and timestamps are stored or emitted on-chain.
- No personal data (PII) or financial documents are stored on-chain.
`;

  const outPath = path.join(__dirname, "..", "EVIDENCE.md");
  fs.writeFileSync(outPath, evidenceMd);
  console.log("Evidence written to:", outPath);
}

main().catch((error) => {
  console.error("Evidence capture failed:", error);
  process.exitCode = 1;
});
