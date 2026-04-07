import hre from "hardhat";
const { ethers } = hre;
import dotenv from "dotenv";

dotenv.config()

const REQUIRED_ENV_VARS = [
  "MAINNET_PLATFORM_PRIVATE_KEY",
  "MAINNET_PLATFORM_WALLET_ADDRESS",
  "MAINNET_RPC_URL",
  "MAINNET_PAXG_CONTRACT_ADDRESS",
  "MAINNET_XAUT_CONTRACT_ADDRESS",
  "MAINNET_PAXG_PRICE_FEED",
  "MAINNET_XAUT_PRICE_FEED",
  "MAINNET_TREASURY_ADDRESS",
];

async function checkEnv() {
  const missing = REQUIRED_ENV_VARS.filter(v => !process.env[v]);
  if (missing.length) {
    console.error("Missing required environment variables:", missing.join(", "));
    process.exit(1);
  }
}

async function main() {
  await checkEnv();
  const [deployer] = await ethers.getSigners();
  console.log("Deploying to Ethereum Mainnet...");
  console.log("Network:", network.name);
  console.log("Deployer account:", deployer.address);
  const balance = await deployer.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH\n");

  // Get addresses from environment
  const paxgAddress = process.env.MAINNET_PAXG_CONTRACT_ADDRESS;
  const xautAddress = process.env.MAINNET_XAUT_CONTRACT_ADDRESS;
  const paxgPriceFeed = process.env.MAINNET_PAXG_PRICE_FEED;
  const xautPriceFeed = process.env.MAINNET_XAUT_PRICE_FEED;
  const treasury = process.env.MAINNET_TREASURY_ADDRESS;

  console.log("Using PAXG address:", paxgAddress);
  console.log("Using XAUt address:", xautAddress);
  console.log("Using PAXG price feed:", paxgPriceFeed);
  console.log("Using XAUt price feed:", xautPriceFeed);
  console.log("Treasury address:", treasury);

  // ------------------------------------------------------------------
  // 1. Deploy OracleLib (library)
  // ------------------------------------------------------------------
  console.log("\n1. Deploying OracleLib...");
  const OracleLib = await ethers.getContractFactory("OracleLib");
  const oracleLib = await OracleLib.deploy();
  await oracleLib.waitForDeployment();
  const oracleLibAddress = await oracleLib.getAddress();
  console.log(`   ✅ OracleLib deployed to: ${oracleLibAddress}`);

  // ------------------------------------------------------------------
  // 2. Deploy xUSD (CDP stablecoin)
  // ------------------------------------------------------------------
  console.log("\n2. Deploying xUSD...");
  const xUSD = await ethers.getContractFactory("xUSD");
  const xusd = await xUSD.deploy();
  await xusd.waitForDeployment();
  const xusdAddress = await xusd.getAddress();
  console.log(`   ✅ xUSD deployed to: ${xusdAddress}`);

  // ------------------------------------------------------------------
  // 3. Deploy CDPEngine (with linked OracleLib)
  //    Constructor: tokenAddresses[], priceFeedAddresses[], xUSDAddress, initialFeeBasisPoints, treasury
  // ------------------------------------------------------------------
  console.log("\n3. Deploying CDPEngine...");
  const tokenAddresses = [paxgAddress, xautAddress];
  const priceFeedAddresses = [paxgPriceFeed, xautPriceFeed];
  const initialFeeBasisPoints = 30; // 0.3% – adjust as needed

  const libraries = { OracleLib: oracleLibAddress };
  const CDPEngine = await ethers.getContractFactory("CDPEngine", { libraries });
  const cdpEngine = await CDPEngine.deploy(
    tokenAddresses,
    priceFeedAddresses,
    xusdAddress,
    initialFeeBasisPoints,
    treasury
  );
  await cdpEngine.waitForDeployment();
  const cdpEngineAddress = await cdpEngine.getAddress();
  console.log(`   ✅ CDPEngine deployed to: ${cdpEngineAddress}`);

  // ------------------------------------------------------------------
  // 4. Transfer ownership of xUSD to CDPEngine
  // ------------------------------------------------------------------
  console.log("\n4. Transferring xUSD ownership to CDPEngine...");
  await xusd.transferOwnership(cdpEngineAddress);
  console.log("   ✅ xUSD ownership transferred");

  // ------------------------------------------------------------------
  // 5. Deploy InterestLib (used by xLend)
  // ------------------------------------------------------------------
  console.log("\n5. Deploying InterestLib...");
  const InterestLib = await ethers.getContractFactory("InterestLib");
  const interestLib = await InterestLib.deploy();
  await interestLib.waitForDeployment();
  const interestLibAddress = await interestLib.getAddress();
  console.log(`   ✅ InterestLib deployed to: ${interestLibAddress}`);

  // ------------------------------------------------------------------
  // 6. Deploy xLend (P2P lending)
  //    Constructor: xUSD address, feeBasisPoints, treasury
  // ------------------------------------------------------------------
  console.log("\n6. Deploying xLend...");
  const lendFeeBasisPoints = 30;
  const xLend = await ethers.getContractFactory("xLend", {
    libraries: { InterestLib: interestLibAddress },
  });
  const xlend = await xLend.deploy(xusdAddress, lendFeeBasisPoints, treasury);
  await xlend.waitForDeployment();
  const xlendAddress = await xlend.getAddress();
  console.log(`   ✅ xLend deployed to: ${xlendAddress}`);

  // ------------------------------------------------------------------
  // 7. Whitelist collateral tokens in xLend
  // ------------------------------------------------------------------
  console.log("\n7. Whitelisting collateral tokens in xLend...");
  await xlend.setCollateralToken(paxgAddress, true);
  await xlend.setCollateralToken(xautAddress, true);
  console.log("   ✅ PAXG and XAUt whitelisted");

  // ------------------------------------------------------------------
  // Output all addresses for reference
  // ------------------------------------------------------------------
  console.log("\n========== DEPLOYMENT SUMMARY ==========");
  console.log(`ORACLELIB_CONTRACT_ADDRESS=${oracleLibAddress}`);
  console.log(`XUSD_CONTRACT_ADDRESS=${xusdAddress}`);
  console.log(`CDP_ENGINE_CONTRACT_ADDRESS=${cdpEngineAddress}`);
  console.log(`XLEND_CONTRACT_ADDRESS=${xlendAddress}`);
  console.log(`PAXG_CONTRACT_ADDRESS=${paxgAddress}`);
  console.log(`XAUT_CONTRACT_ADDRESS=${xautAddress}`);
  console.log(`PAXG_PRICE_FEED=${paxgPriceFeed}`);
  console.log(`XAUT_PRICE_FEED=${xautPriceFeed}`);
  console.log(`INTEREST_LIB_ADDRESS=${interestLibAddress}`);
  console.log("=========================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });