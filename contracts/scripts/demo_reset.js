const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  console.log("=== FINFORGE Demo Reset (Fresh On-Chain State) ===");

  const LoanIntegrity = await hre.ethers.getContractFactory("LoanIntegrity");
  const loanIntegrity = await LoanIntegrity.deploy();
  await loanIntegrity.waitForDeployment();

  const address = await loanIntegrity.getAddress();
  const networkConfig = hre.network.config;
  const rpcUrl = networkConfig.url || "http://127.0.0.1:8545";
  const chainId = networkConfig.chainId || 31337;

  const artifact = await hre.artifacts.readArtifact("LoanIntegrity");
  const artifactsDir = path.join(__dirname, "..", "artifacts");
  fs.mkdirSync(artifactsDir, { recursive: true });

  const abiOutPath = path.join(artifactsDir, "LoanIntegrity.abi.json");
  fs.writeFileSync(abiOutPath, JSON.stringify(artifact.abi, null, 2));

  const deploymentOutPath = path.join(artifactsDir, "deployment.json");
  const deployment = {
    contractName: "LoanIntegrity",
    contractAddress: address,
    rpcUrl,
    chainId,
    network: hre.network.name,
    abiPath: "contracts/artifacts/LoanIntegrity.abi.json",
    resetAt: new Date().toISOString(),
    abi: artifact.abi,
  };
  fs.writeFileSync(deploymentOutPath, JSON.stringify(deployment, null, 2));

  console.log("Fresh LoanIntegrity deployed to:", address);
  console.log("RPC URL:", rpcUrl);
  console.log("Updated manifest:", deploymentOutPath);
  console.log("Ready for 5-minute judge demo:");
  console.log("  - Principal: ₹50,000 (5000000 paise) | Tenure: 12 months | APR: 18.5% | Fee: ₹999");
  console.log("  - Tampered baseline comparison: 21% APR / ₹1,499 fee");
}

main().catch((error) => {
  console.error("Demo reset failed:", error);
  process.exitCode = 1;
});
