import EventEmitter from 'events';
import { createPublicClient, createWalletClient, http, parseEther, formatEther, parseUnits, formatUnits, erc20Abi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import { ENV } from '../utils/env.js';
import xUSDArtifact from '../../artifacts/contracts/stablecoins/decentralized/xUSD.sol/xUSD.json' with { type: 'json' };
import cdpEngineArtifact from '../../artifacts/contracts/stablecoins/decentralized/CDPEngine.sol/CDPEngine.json' with { type: 'json' };
import stablecoinArtifact from '../../artifacts/contracts/stablecoins/centralized/stablecoin.sol/Stablecoin.json' with { type: 'json' };
import xLendArtifact from '../../artifacts/contracts/lending/xLend.sol/xLend.json' with { type: 'json' };


const xUSDABI = xUSDArtifact.abi;
const cdpEngineABI = cdpEngineArtifact.abi;
const stablecoinABI = stablecoinArtifact.abi;
const xLendABI = xLendArtifact.abi;

/**
 * EVMService - Handles all blockchain interactions
 * Extends EventEmitter to emit blockchain events (blocks, transactions, etc.)
 * Currently configured for Hardhat local network.
 */
export class EVMService extends EventEmitter {
  /**
   * @param {Object} options - Configuration options
   * @param {string} options.rpcUrl - RPC URL (default: http://127.0.0.1:8545)
   * @param {string} options.privateKey - Private key for signing transactions (optional)
   * @param {Object} options.contracts - Map of contract names to { address, abi }
   * @param {string} options.chain - Chain configuration (default: hardhat)
   */
  constructor(options = {}) {
    super();
    this.rpcUrl = options.rpcUrl || ENV.RPC_URL || 'http://127.0.0.1:8545';
    this.chain = options.chain || hardhat;
    this.contracts = options.contracts || {};

    // Initialize public client (read-only)
    this.publicClient = createPublicClient({
      chain: this.chain,
      transport: http(this.rpcUrl),
    });

    // Initialize wallet client if private key provided
    if (options.privateKey) {
      this.account = privateKeyToAccount(options.privateKey);
      this.walletClient = createWalletClient({
        account: this.account,
        chain: this.chain,
        transport: http(this.rpcUrl),
      });
    } else {
      this.account = null;
      this.walletClient = null;
    }

    // Start listening to new blocks
    this._startBlockListener();
  }

  // ---------- Block Listening ----------
  async _startBlockListener() {
    try {
      this.publicClient.watchBlocks({
        onBlock: (block) => {
          this.emit('block', block);
        },
        onError: (error) => {
          this.emit('error', { type: 'blockListener', error });
        },
      });
    } catch (error) {
      this.emit('error', { type: 'blockListener', error });
    }
  }

  // ---------- Native Token Methods ----------
  async getNativeBalance(address) {
    const balance = await this.publicClient.getBalance({ address });
    return formatEther(balance);
  }

  // ---------- Contract Interaction ----------
  /**
   * Get a contract by name (pre-registered)
   */
  getContract(name) {
    const contract = this.contracts[name];
    if (!contract) throw new Error(`Contract '${name}' not found`);
    return contract;
  }

  /**
   * Read from a contract
   * @param {string} contractName - Name of registered contract, or address/abi object
   * @param {string} functionName - Function to call
   * @param {Array} args - Arguments
   */
  async readContract(contractName, functionName, args = []) {
    const { address, abi } = typeof contractName === 'string'
      ? this.getContract(contractName)
      : contractName;
    return await this.publicClient.readContract({
      address,
      abi,
      functionName,
      args,
    });
  }

  /**
   * Write to a contract (requires wallet client)
   * @param {string} contractName - Name of registered contract, or address/abi object
   * @param {string} functionName - Function to call
   * @param {Array} args - Arguments
   * @param {Object} options - Transaction options (value, gas, etc.)
   */
  async writeContract(contractName, functionName, args = [], options = {}) {
    if (!this.walletClient) throw new Error('No wallet client available (private key missing)');
    const { address, abi } = typeof contractName === 'string'
      ? this.getContract(contractName)
      : contractName;
    const { request } = await this.publicClient.simulateContract({
      address,
      abi,
      functionName,
      args,
      account: this.account,
      ...options,
    });
    const hash = await this.walletClient.writeContract(request);
    this.emit('transactionSent', { hash, functionName, args });
    return hash;
  }

  /**
   * Wait for transaction receipt
   */
  async waitForTransaction(hash) {
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
    this.emit('transactionConfirmed', receipt);
    return receipt;
  }

  /**
   * Send a raw transaction (value, data) to an address
   */
  async sendTransaction(to, value, data = '0x') {
    if (!this.walletClient) throw new Error('No wallet client available');
    const hash = await this.walletClient.sendTransaction({
      to,
      value: parseEther(value.toString()), // expects in ether, adjust if needed
      data,
    });
    this.emit('transactionSent', { hash, to, value, data });
    return hash;
  }

  /**
   * Estimate gas for a contract write
   */
  async estimateGas(contractName, functionName, args = [], options = {}) {
    const { address, abi } = typeof contractName === 'string'
      ? this.getContract(contractName)
      : contractName;
    const gas = await this.publicClient.estimateContractGas({
      address,
      abi,
      functionName,
      args,
      account: this.account,
      ...options,
    });
    return gas;
  }

  /**
   * Deploy a contract
   * @param {Object} contract - { abi, bytecode }
   * @param {Array} args - Constructor arguments
   * @param {Object} options - Transaction options
   */
  async deployContract(contract, args = [], options = {}) {
    if (!this.walletClient) throw new Error('No wallet client available');
    const hash = await this.walletClient.deployContract({
      abi: contract.abi,
      bytecode: contract.bytecode,
      args,
      ...options,
    });
    this.emit('contractDeployed', { hash, args });
    const receipt = await this.waitForTransaction(hash);
    return receipt.contractAddress;
  }

  // ---------- Stablecoin Helpers ----------
  async mintStablecoin(amount) {
    return this.writeContract('stablecoin', 'mint', [amount]);
  }

  async burnStablecoin(amount) {
    return this.writeContract('stablecoin', 'burn', [amount]);
  }

  async freezeAccount(address) {
    return this.writeContract('stablecoin', 'freeze', [address]);
  }

  async unfreezeAccount(address) {
    return this.writeContract('stablecoin', 'unfreeze', [address]);
  }

  async pause() {
    return this.writeContract('stablecoin', 'pause', []);
  }

  async unpause() {
    return this.writeContract('stablecoin', 'unpause', []);
  }

  async getStablecoinBalance(address) {
    return this.readContract('stablecoin', 'balanceOf', [address]);
  }

  // ---------- xUSD (CDP Stablecoin) Helpers ----------
  async mintXUSD(to, amount) {
    // amount is in xUSD wei (18 decimals)
    return this.writeContract('xUSD', 'mint', [to, amount]);
  }

  async burnXUSD(amount) {
    return this.writeContract('xUSD', 'burn', [amount]);
  }

  async getXUSDBalance(address) {
    return this.readContract('xUSD', 'balanceOf', [address]);
  }

  // ---------- CDPEngine Helpers ----------
  async depositCollateral(tokenAddress, amount) {
    // tokenAddress is the collateral token address (e.g., PAXG)
    // amount is in collateral token's decimals (usually 18)
    // First approve the CDPEngine to spend the collateral
    const tokenContract = { address: tokenAddress, abi: erc20Abi }; // Need erc20ABI
    await this.writeContract(tokenContract, 'approve', [this.contracts.cdpEngine.address, amount]);
    // Then deposit
    return this.writeContract('cdpEngine', 'depositCollateral', [tokenAddress, amount]);
  }

  async depositCollateralAndMintXUSD(tokenAddress, amountCollateral, amountToMint) {
    // Approve collateral
    const tokenContract = { address: tokenAddress, abi: erc20Abi };
    await this.writeContract(tokenContract, 'approve', [this.contracts.cdpEngine.address, amountCollateral]);
    // Then call combined function
    return this.writeContract('cdpEngine', 'depositCollateralAndMintxUSD', [tokenAddress, amountCollateral, amountToMint]);
  }

  async mintXUSDFromCDP(amountToMint) {
    // Mint xUSD against already deposited collateral
    return this.writeContract('cdpEngine', 'xUSDMint', [amountToMint]);
  }

  async redeemCollateral(tokenAddress, amountCollateral) {
    return this.writeContract('cdpEngine', 'redeemCollateral', [tokenAddress, amountCollateral]);
  }

  async redeemCollateralForXUSD(tokenAddress, amountCollateral, amountToBurn) {
    return this.writeContract('cdpEngine', 'redeemCollateralForxUSD', [tokenAddress, amountCollateral, amountToBurn]);
  }

  async burnXUSDFromCDP(amountToBurn) {
    // Burn xUSD to reduce debt
    // Need to approve CDPEngine to spend xUSD
    await this.writeContract('xUSD', 'approve', [this.contracts.cdpEngine.address, amountToBurn]);
    return this.writeContract('cdpEngine', 'xUSDBurn', [amountToBurn]);
  }

  async liquidate(collateralToken, user, debtToCover) {
    return this.writeContract('cdpEngine', 'liquidate', [collateralToken, user, debtToCover]);
  }

  async getHealthFactor(user) {
    return this.readContract('cdpEngine', 'getHealthFactor', [user]);
  }

  async getAccountCollateralValue(user) {
    return this.readContract('cdpEngine', 'getAccountCollateralValue', [user]);
  }

  async getTokenAmountFromUsd(token, usdAmount) {
    return this.readContract('cdpEngine', 'getTokenAmountFromUsd', [token, usdAmount]);
  }

  async getUSDValue(token, amount) {
    return this.readContract('cdpEngine', 'getUSDValue', [token, amount]);
  }

  // ---------- xLend Helpers ----------
  /**
   * Whitelist or remove a collateral token (admin only)
   */
  async xLendSetCollateralToken(token, whitelisted) {
    return this.writeContract('xLend', 'setCollateralToken', [token, whitelisted]);
  }

  /**
   * Check if a token is whitelisted as collateral
   */
  async xLendIsCollateralToken(token) {
    return this.readContract('xLend', 'isCollateralToken', [token]);
  }

  /**
   * Submit a loan request (borrower deposits collateral)
   * @param collateralToken - address of collateral token (PAXG, XAUt)
   * @param collateralAmount - amount of collateral (in token decimals)
   * @param minimumDuration - minimum loan duration in seconds
   * @returns requestId
   */
  async xLendRequest(collateralToken, collateralAmount, minimumDuration) {
    // No need to approve here – the borrower must have already approved xLend to transfer collateral
    return this.writeContract('xLend', 'request', [collateralToken, collateralAmount, minimumDuration]);
  }

  /**
   * Cancel a loan request (borrower only)
   */
  async xLendCancelRequest(requestId) {
    return this.writeContract('xLend', 'cancelRequest', [requestId]);
  }

  /**
   * Submit a loan offer (lender)
   * @param requestId - ID of the request
   * @param loanAmount - amount of xUSD to lend
   * @param rate - interest rate (per second, using InterestLib format)
   */
  async xLendOffer(requestId, loanAmount, rate) {
    // Lender must have approved xLend to spend xUSD
    return this.writeContract('xLend', 'offer', [requestId, loanAmount, rate]);
  }

  /**
   * Cancel a loan offer (lender only)
   */
  async xLendCancelOffer(offerId) {
    return this.writeContract('xLend', 'cancelOffer', [offerId]);
  }

  /**
   * Accept a loan offer (borrower only)
   * @param offerId - ID of the offer
   * @returns loanId
   */
  async xLendAccept(offerId) {
    return this.writeContract('xLend', 'accept', [offerId]);
  }

  /**
   * Call a loan (lender only) – starts dutch auction
   */
  async xLendCall(loanId) {
    return this.writeContract('xLend', 'call', [loanId]);
  }

  /**
   * Repay a loan (borrower only)
   * @param loanId - ID of the loan
   * @param repayTimestamp - timestamp at which repayment is considered
   */
  async xLendRepay(loanId, repayTimestamp) {
    // Borrower must have approved xLend to spend xUSD for the owed amount
    return this.writeContract('xLend', 'repay', [loanId, repayTimestamp]);
  }

  /**
   * Transfer a called loan to a new lender (part of dutch auction)
   * @param loanId - ID of the loan being auctioned
   * @param newRate - new interest rate offered by the new lender
   */
  async xLendTransfer(loanId, newRate) {
    return this.writeContract('xLend', 'transfer', [loanId, newRate]);
  }

  /**
   * Reclaim collateral after auction ends (lender only)
   */
  async xLendReclaim(loanId) {
    return this.writeContract('xLend', 'reclaim', [loanId]);
  }

  /**
   * Get amount owed on a loan at a given time
   */
  async xLendGetAmountOwed(loanId, paybackTime) {
    return this.readContract('xLend', 'getAmountOwed', [loanId, paybackTime]);
  }

  /**
   * Get loan details
   */
  async xLendGetLoan(loanId) {
    return this.readContract('xLend', 'loans', [loanId]);
  }

  /**
   * Get request details
   */
  async xLendGetRequest(requestId) {
    return this.readContract('xLend', 'requests', [requestId]);
  }

  /**
   * Get offer details
   */
  async xLendGetOffer(offerId) {
    return this.readContract('xLend', 'offers', [offerId]);
  }

  // ---------- Utility ----------
  formatAmount(amount, decimals = 18) {
    return formatUnits(amount, decimals);
  }

  parseAmount(amount, decimals = 18) {
    return parseUnits(amount.toString(), decimals);
  }
}

// Singleton instance
let evm = null;

export async function getEVMService() {
  if (!evm) {
    evm = new EVMService({
        privateKey: ENV.PLATFORM_PRIVATE_KEY,
        rpcUrl: ENV.RPC_URL,
        contracts: {
          stablecoin: {
            address: ENV.STABLECOIN_CONTRACT_ADDRESS,
            abi: stablecoinABI,
          },
          xUSD: {
            address: ENV.XUSD_CONTRACT_ADDRESS,
            abi: xUSDABI,
          },
          cdpEngine: {
            address: ENV.CDP_ENGINE_CONTRACT_ADDRESS,
            abi: cdpEngineABI,
          },
          xLend: {
            address: ENV.XLEND_CONTRACT_ADDRESS,
            abi: xLendABI,
          },
        },
      });
    };
  return evm;
}
