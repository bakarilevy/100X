import hre from "hardhat";
const { ethers } = hre;
import dotenv from "dotenv";

dotenv.config()

// Helper: Deploy any contract with optional signer and libraries
async function deployContract(contractName, args = [], libraries = {}, from = null) {
  const factory = await ethers.getContractFactory(contractName, { libraries });
  const contract = from
    ? await factory.connect(from).deploy(...args)
    : await factory.deploy(...args);
  await contract.waitForDeployment();
  return contract;
}

// Helper: Deploy a library (no constructor)
async function deployLibrary(libraryName) {
  const factory = await ethers.getContractFactory(libraryName);
  const lib = await factory.deploy();
  await lib.waitForDeployment();
  return lib;
}

// Helper: Deploy mock ERC20 (assumes MockERC20 exists)
async function deployMockERC20(name, symbol, initialMintTo, initialAmount) {
  console.log(`Deploying mock ${name} (${symbol})...`);
  const mock = await deployContract("MockERC20", [name, symbol, 18]);
  if (initialMintTo && initialAmount) {
    await mock.mint(initialMintTo, initialAmount);
    console.log(`  Minted ${ethers.formatUnits(initialAmount, 18)} to ${initialMintTo}`);
  }
  return mock;
}

// Helper: Deploy mock Chainlink price feed using MockV3Aggregator
async function deployMockPriceFeed(initialPrice) {
  console.log(`Deploying mock price feed with initial price ${initialPrice / 10**8} USD...`);
  const mock = await deployContract("MockV3Aggregator", [8, initialPrice]); // 8 decimals
  return mock;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying to BuildBear network...");
  console.log("Network:", network.name);
  console.log("Deployer account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH\n");

  // ------------------------------------------------------------------
  // 1. Deploy OracleLib (library)
  // ------------------------------------------------------------------
  console.log("1. Deploying OracleLib...");
  const oracleLib = await deployLibrary("OracleLib");
  const oracleLibAddress = await oracleLib.getAddress();
  console.log(`   ✅ OracleLib deployed to: ${oracleLibAddress}`);

  // ------------------------------------------------------------------
  // 2. Deploy xUSD (CDP stablecoin)
  // ------------------------------------------------------------------
  console.log("\n2. Deploying xUSD...");
  const xUSD = await deployContract("xUSD", []);
  const xusdAddress = await xUSD.getAddress();
  console.log(`   ✅ xUSD deployed to: ${xusdAddress}`);

  // ------------------------------------------------------------------
  // 3. Deploy mock collateral tokens (PAXG, XAUt)
  // ------------------------------------------------------------------
  console.log("\n3. Deploying mock collateral tokens...");
  const paxg = await deployMockERC20(
    "PAX Gold",
    "PAXG",
    deployer.address,
    ethers.parseUnits("10000", 18)
  );
  const paxgAddress = await paxg.getAddress();
  console.log(`   ✅ PAXG deployed to: ${paxgAddress}`);

  const xaut = await deployMockERC20(
    "Tether Gold",
    "XAUt",
    deployer.address,
    ethers.parseUnits("10000", 18)
  );
  const xautAddress = await xaut.getAddress();
  console.log(`   ✅ XAUt deployed to: ${xautAddress}`);

  // ------------------------------------------------------------------
  // 4. Deploy mock price feeds (gold priced at $2000/oz)
  // ------------------------------------------------------------------
  console.log("\n4. Deploying mock price feeds...");
  const goldPriceUsd = 2000;
  const paxgPriceFeed = await deployMockPriceFeed(goldPriceUsd * 10 ** 8);
  const paxgPriceFeedAddress = await paxgPriceFeed.getAddress();
  console.log(`   ✅ PAXG price feed deployed to: ${paxgPriceFeedAddress}`);

  const xautPriceFeed = await deployMockPriceFeed(goldPriceUsd * 10 ** 8);
  const xautPriceFeedAddress = await xautPriceFeed.getAddress();
  console.log(`   ✅ XAUt price feed deployed to: ${xautPriceFeedAddress}`);

  // ------------------------------------------------------------------
  // 5. Deploy CDPEngine (with linked OracleLib)
  //    Constructor: tokenAddresses[], priceFeedAddresses[], xUSDAddress, initialFeeBasisPoints, treasury
  // ------------------------------------------------------------------
  console.log("\n5. Deploying CDPEngine...");
  const tokenAddresses = [paxgAddress, xautAddress];
  const priceFeedAddresses = [paxgPriceFeedAddress, xautPriceFeedAddress];
  const initialFeeBasisPoints = 30; // 0.3%
  const treasury = deployer.address;

  const libraries = { OracleLib: oracleLibAddress };
  const cdpEngine = await deployContract(
    "CDPEngine",
    [tokenAddresses, priceFeedAddresses, xusdAddress, initialFeeBasisPoints, treasury],
    libraries
  );
  const cdpEngineAddress = await cdpEngine.getAddress();
  console.log(`   ✅ CDPEngine deployed to: ${cdpEngineAddress}`);

  // ------------------------------------------------------------------
  // 6. Transfer ownership of xUSD to CDPEngine (so it can mint/burn)
  // ------------------------------------------------------------------
  console.log("\n6. Transferring xUSD ownership to CDPEngine...");
  await xUSD.transferOwnership(cdpEngineAddress);
  console.log("   ✅ xUSD ownership transferred");

  // ------------------------------------------------------------------
  // 7. Deploy InterestLib (used by xLend)
  // ------------------------------------------------------------------
  console.log("\n7. Deploying InterestLib...");
  const interestLib = await deployLibrary("InterestLib");
  const interestLibAddress = await interestLib.getAddress();
  console.log(`   ✅ InterestLib deployed to: ${interestLibAddress}`);

  // ------------------------------------------------------------------
  // 8. Deploy xLend (P2P lending)
  //    Constructor: xUSD address - link InterestLib
  // ------------------------------------------------------------------
  console.log("\n8. Deploying xLend...");
  const lendFeeBasisPoints = 30;
  const xLend = await deployContract(
    "xLend",
    [xusdAddress, lendFeeBasisPoints, treasury],
    { InterestLib: interestLibAddress }
  );
  const xlendAddress = await xLend.getAddress();
  console.log(`   ✅ xLend deployed to: ${xlendAddress}`);

  // ------------------------------------------------------------------
  // 9. Whitelist collateral tokens in xLend (PAXG and XAUt)
  // ------------------------------------------------------------------
  console.log("\n9. Whitelisting collateral tokens in xLend...");
  await xLend.setCollateralToken(paxgAddress, true);
  await xLend.setCollateralToken(xautAddress, true);
  console.log("   ✅ PAXG and XAUt whitelisted");

  // ------------------------------------------------------------------
  // 10. Set approvals for testing
  // ------------------------------------------------------------------
  console.log("\n10. Setting approvals for testing...");
  await paxg.approve(cdpEngineAddress, ethers.parseEther("10000"));
  await xaut.approve(cdpEngineAddress, ethers.parseEther("10000"));
  await xUSD.approve(xlendAddress, ethers.parseEther("10000"));
  console.log("   ✅ Approvals set");

  // ------------------------------------------------------------------
  // Output all addresses for .env
  // ------------------------------------------------------------------
  console.log("\n========== DEPLOYMENT SUMMARY ==========");
  console.log(`ORACLELIB_CONTRACT_ADDRESS=${oracleLibAddress}`);
  console.log(`XUSD_CONTRACT_ADDRESS=${xusdAddress}`);
  console.log(`CDP_ENGINE_CONTRACT_ADDRESS=${cdpEngineAddress}`);
  console.log(`XLEND_CONTRACT_ADDRESS=${xlendAddress}`);
  console.log(`PAXG_ADDRESS=${paxgAddress}`);
  console.log(`XAUT_ADDRESS=${xautAddress}`);
  console.log(`PAXG_PRICE_FEED=${paxgPriceFeedAddress}`);
  console.log(`XAUT_PRICE_FEED=${xautPriceFeedAddress}`);
  console.log(`INTEREST_LIB_ADDRESS=${interestLibAddress}`);
  console.log("=========================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });