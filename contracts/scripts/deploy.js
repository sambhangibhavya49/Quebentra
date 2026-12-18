const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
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
    abi: artifact.abi,
  };
  fs.writeFileSync(deploymentOutPath, JSON.stringify(deployment, null, 2));

  console.log("LoanIntegrity deployed to:", address);
  console.log("RPC URL:", rpcUrl);
  console.log("ABI exported to:", abiOutPath);
  console.log("Deployment manifest written to:", deploymentOutPath);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
