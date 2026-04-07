import hre from "hardhat";
const { ethers } = hre;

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

// Helper: Deploy mock ERC20 (assumes MockERC20 exists in contracts/mocks/)
async function deployMockERC20(name, symbol, initialMintTo, initialAmount) {
  console.log(`Deploying mock ${name} (${symbol})...`);
  const mock = await deployContract("MockERC20", [name, symbol, 18]);
  if (initialMintTo && initialAmount) {
    await mock.mint(initialMintTo, initialAmount);
    console.log(`  Minted ${ethers.formatUnits(initialAmount, 18)} to ${initialMintTo}`);
  }
  return mock;
}

// Helper: Deploy mock Chainlink price feed (assumes MockV3Aggregator exists)
async function deployMockPriceFeed(initialPrice) {
  console.log(`Deploying mock price feed with initial price ${initialPrice / 10**8} USD...`);
  const mock = await deployContract("MockV3Aggregator", [8, initialPrice]); // 8 decimals
  return mock;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH\n");

  // ------------------------------------------------------------------
  // 0. Deploy OracleLib (library)
  // ------------------------------------------------------------------
  console.log("0. Deploying OracleLib...");
  const oracleLib = await deployLibrary("OracleLib");
  console.log("   ✅ OracleLib deployed to:", await oracleLib.getAddress());

  // ------------------------------------------------------------------
  // 1. Deploy the original (centralized) Stablecoin
  // ------------------------------------------------------------------
  console.log("\n1. Deploying Stablecoin (centralized)...");
  const stablecoin = await deployContract("Stablecoin", ["USD Stablecoin", "USDC", ethers.parseUnits("1000000", 18)]);
  console.log("   ✅ Stablecoin deployed to:", await stablecoin.getAddress());

  // Mint some to deployer for testing
  await stablecoin.mint(deployer.address, ethers.parseUnits("1000000", 18));
  console.log(`   ✅ Minted 1M stablecoin to deployer`);

  // ------------------------------------------------------------------
  // 2. Deploy xUSD (CDP stablecoin)
  // ------------------------------------------------------------------
  console.log("\n2. Deploying xUSD (CDP stablecoin)...");
  const xUSD = await deployContract("xUSD", []);
  console.log("   ✅ xUSD deployed to:", await xUSD.getAddress());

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
  console.log("   ✅ PAXG deployed to:", await paxg.getAddress());

  const xaut = await deployMockERC20(
    "Tether Gold",
    "XAUt",
    deployer.address,
    ethers.parseUnits("10000", 18)
  );
  console.log("   ✅ XAUt deployed to:", await xaut.getAddress());

  // ------------------------------------------------------------------
  // 4. Deploy mock price feeds (gold priced at $2000/oz)
  // ------------------------------------------------------------------
  console.log("\n4. Deploying mock price feeds...");
  const goldPriceUsd = 2000; // USD per ounce
  const paxgPriceFeed = await deployMockPriceFeed(goldPriceUsd * 10 ** 8);
  console.log("   ✅ PAXG price feed deployed to:", await paxgPriceFeed.getAddress());

  const xautPriceFeed = await deployMockPriceFeed(goldPriceUsd * 10 ** 8);
  console.log("   ✅ XAUt price feed deployed to:", await xautPriceFeed.getAddress());

  // ------------------------------------------------------------------
  // 5. Deploy CDPEngine (with linked OracleLib)
  //    Constructor: tokenAddresses[], priceFeedAddresses[], xUSDAddress, initialFeeBasisPoints, treasury
  // ------------------------------------------------------------------
  console.log("\n5. Deploying CDPEngine...");
  const tokenAddresses = [await paxg.getAddress(), await xaut.getAddress()];
  const priceFeedAddresses = [await paxgPriceFeed.getAddress(), await xautPriceFeed.getAddress()];
  const initialFeeBasisPoints = 50; // 0.5%
  const treasury = deployer.address;

  // Link OracleLib
  const libraries = {
    "OracleLib": await oracleLib.getAddress(),
  };

  const cdpEngine = await deployContract(
    "CDPEngine",
    [tokenAddresses, priceFeedAddresses, await xUSD.getAddress(), initialFeeBasisPoints, treasury],
    libraries
  );
  console.log("   ✅ CDPEngine deployed to:", await cdpEngine.getAddress());

  // ------------------------------------------------------------------
  // 6. Transfer ownership of xUSD to CDPEngine (so it can mint/burn)
  // ------------------------------------------------------------------
  console.log("\n6. Transferring xUSD ownership to CDPEngine...");
  await xUSD.transferOwnership(await cdpEngine.getAddress());
  console.log("   ✅ xUSD ownership transferred");

  // ------------------------------------------------------------------
  // 7. Deploy InterestLib (used by xLend)
  // ------------------------------------------------------------------
  console.log("\n7. Deploying InterestLib...");
  const interestLib = await deployLibrary("InterestLib");
  console.log("   ✅ InterestLib deployed to:", await interestLib.getAddress());

  // ------------------------------------------------------------------
  // 8. Deploy xLend (P2P lending)
  //    Constructor: xUSD address, feeBasisPoints, treasury
  // ------------------------------------------------------------------
  console.log("\n8. Deploying xLend...");
  const lendFeeBasisPoints = 30; // 0.3%
  const xLend = await deployContract(
    "xLend",
    [await xUSD.getAddress(), lendFeeBasisPoints, treasury],
    { "InterestLib": await interestLib.getAddress() }
  );
  console.log("   ✅ xLend deployed to:", await xLend.getAddress());

  // ------------------------------------------------------------------
  // 9. Whitelist collateral tokens in xLend (PAXG and XAUt)
  // ------------------------------------------------------------------
  console.log("\n9. Whitelisting collateral tokens in xLend...");
  await xLend.setCollateralToken(await paxg.getAddress(), true);
  await xLend.setCollateralToken(await xaut.getAddress(), true);
  console.log("   ✅ PAXG and XAUt whitelisted");

  // ------------------------------------------------------------------
  // 10. (Optional) Approve xLend to spend xUSD and collateral for testing
  // ------------------------------------------------------------------
  console.log("\n10. Setting approvals for testing...");
  await xUSD.approve(await xLend.getAddress(), ethers.parseUnits("100000", 18));
  await paxg.approve(await xLend.getAddress(), ethers.parseUnits("1000", 18));
  await xaut.approve(await xLend.getAddress(), ethers.parseUnits("1000", 18));
  console.log("   ✅ Approvals set");

  // ------------------------------------------------------------------
  // Output all addresses for .env
  // ------------------------------------------------------------------
  console.log("\n========== DEPLOYMENT SUMMARY ==========");
  console.log(`ORACLELIB_CONTRACT_ADDRESS=${await oracleLib.getAddress()}`);
  console.log(`STABLECOIN_CONTRACT_ADDRESS=${await stablecoin.getAddress()}`);
  console.log(`XUSD_CONTRACT_ADDRESS=${await xUSD.getAddress()}`);
  console.log(`CDP_ENGINE_CONTRACT_ADDRESS=${await cdpEngine.getAddress()}`);
  console.log(`XLEND_CONTRACT_ADDRESS=${await xLend.getAddress()}`);
  console.log(`PAXG_ADDRESS=${await paxg.getAddress()}`);
  console.log(`XAUT_ADDRESS=${await xaut.getAddress()}`);
  console.log(`PAXG_PRICE_FEED=${await paxgPriceFeed.getAddress()}`);
  console.log(`XAUT_PRICE_FEED=${await xautPriceFeed.getAddress()}`);
  console.log("=========================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });