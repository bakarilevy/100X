import "@nomicfoundation/hardhat-toolbox";
import "@openzeppelin/hardhat-upgrades";
import dotenv from "dotenv";

dotenv.config();

const config = {
  solidity: {
    version: "0.8.27",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
      loggingEnabled: true,
    },
    buildbear: {
      url: process.env.BUILDBEAR_RPC_URL,
      chainId: parseInt(process.env.BUILDBEAR_CHAIN_ID),
      accounts: [process.env.PLATFORM_PRIVATE_KEY],
    },
    mainnet: {
      url: process.env.MAINNET_RPC_URL,
      chainId: parseInt(process.env.MAINNET_CHAIN_ID),
      accounts: [process.env.MAINNET_PLATFORM_PRIVATE_KEY],
    }
  },
}

export default config;