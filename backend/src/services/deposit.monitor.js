import EventEmitter from 'events';
import { DatabaseUtils } from '../models/database.js';
import { getEVMService, EVMService } from './evm.service.js';
import { ENV } from '../utils/env.js';
import { db } from '../utils/db.js';
import { eq } from 'drizzle-orm';
import * as schema from '../models/schema.js';
import Decimal from 'decimal.js';


const log = {
  info: (...args) => console.log('[DepositMonitorService]', ...args),
  error: (...args) => console.error('[DepositMonitorService]', ...args),
  debug: (...args) => console.debug('[DepositMonitorService]', ...args),
};

/**
 * DepositMonitorService - Listens for stablecoin transfers to the platform address,
 * records deposits, and credits user balances after sufficient confirmations.
 */
export class DepositMonitorService extends EventEmitter {
  /**
   * @param {Object} options
   * @param {EVMService} options.evmService - Instance of EVMService
   * @param {string} options.platformAddress - Platform's wallet address receiving deposits
   * @param {number} options.requiredConfirmations - Number of confirmations needed (default 3)
   * @param {number} options.confirmationCheckIntervalMs - How often to check confirmations (default 30s)
   */
  constructor(options = {}) {
    super();
    this.evmService = options.evmService || getEVMService();
    this.platformAddress = options.platformAddress || ENV.PLATFORM_WALLET_ADDRESS;
    this.requiredConfirmations = options.requiredConfirmations || 0;
    this.confirmationCheckIntervalMs = options.confirmationCheckIntervalMs || 30000; // 30 seconds
    this.lastPolledBlock = null;
    this.pollInterval = setInterval(() => this._pollTransferLogs(), 60000); // Poll every 60 seconds

    log.info('Initializing DepositMonitorService', {
      platformAddress: this.platformAddress,
      requiredConfirmations: this.requiredConfirmations,
      checkIntervalMs: this.confirmationCheckIntervalMs,
      evmServiceAvailable: !!this.evmService,
    });

    this.unwatch = null; // to stop event listener
    this.confirmationInterval = null;

    // Start monitoring
    this._startEventListener();
    this._startConfirmationChecker();

    // On startup, also check for any pending deposits that might have been missed
    this._checkPendingDeposits();
  }

  /**
   * Start listening to Transfer events from the stablecoin contract.
   */
  _startEventListener() {
    const stablecoin = this.evmService.getContract('xUSD');
    if (!stablecoin) {
      log.error('Stablecoin contract not registered in EVMService');
      throw new Error('Stablecoin contract not registered in EVMService');
    }

    // Watch for Transfer events to our platform address
    this.unwatch = this.evmService.publicClient.watchContractEvent({
      address: stablecoin.address,
      abi: stablecoin.abi,
      eventName: 'Transfer',
      args: { to: this.platformAddress },
      onLogs: async (logs) => {
        log.info(`Received ${logs.length} new transfer log(s)`);
        for (const logEntry of logs) {
          await this._handleTransferLog(logEntry);
        }
      },
      onError: (error) => {
        log.error('Event listener error:', error);
        this.emit('error', { type: 'eventListener', error });
      },
    });
    log.info('Event listener started');
  }

  _startEventListener() {
    const xusd = this.evmService.getContract('xUSD');
    if (!xusd) {
      log.error('xUSD contract not registered in EVMService');
      throw new Error('xUSD contract not registered');
    }
    log.info('xUSD contract found', { address: xusd.address, platformAddress: this.platformAddress });

    this.unwatch = this.evmService.publicClient.watchContractEvent({
      address: xusd.address,
      abi: xusd.abi,
      eventName: 'Transfer',
      args: { to: this.platformAddress },
      onLogs: async (logs) => {
        log.info(`Event listener received ${logs.length} new transfer log(s)`);
        for (const log of logs) {
          await this._handleTransferLog(log);
        }
      },
      onError: (error) => {
        log.error('Event listener error:', error);
        this.emit('error', { type: 'eventListener', error });
      },
    });
    log.info('Event listener started');
  }


  /**
   * Scan blockchain to pickup pending deposits
   */
  async _pollTransferLogs() {
      try {
        const currentBlock = await this.evmService.publicClient.getBlockNumber();
        log.debug('Polling transfer logs', { currentBlock, lastPolledBlock: this.lastPolledBlock });
        
      if (!this.lastPolledBlock) {
        // First run: look back 100 blocks to catch any missed deposits
        this.lastPolledBlock = currentBlock - 10n;
        if (this.lastPolledBlock < 0n) this.lastPolledBlock = 0n;
        log.info('Initialized lastPolledBlock', { lastPolledBlock: this.lastPolledBlock });
      }
      if (this.lastPolledBlock >= currentBlock) {
        log.debug('No new blocks to poll');
        return;
      }

      const xusd = this.evmService.getContract('xUSD');
      log.debug('Fetching logs', { fromBlock: this.lastPolledBlock + 1n, toBlock: currentBlock, address: xusd.address, to: this.platformAddress });

      const logs = await this.evmService.publicClient.getLogs({
        address: xusd.address,
        event: xusd.abi.find(e => e.name === 'Transfer'),
        args: { to: this.platformAddress },
        fromBlock: this.lastPolledBlock + 1n,
        toBlock: currentBlock,
      });

      log.info(`Polled ${logs.length} transfer log(s) from blocks ${this.lastPolledBlock + 1n} to ${currentBlock}`);
      if (logs.length > 0) {
        for (const log of logs) {
          await this._handleTransferLog(log);
        }
      }
      this.lastPolledBlock = currentBlock;
    } catch (err) {
      log.error('Error polling transfer logs:', err);
      this.emit('error', { type: 'pollTransferLogs', error: err });
    }
  }

  /**
   * Process a single Transfer log.
   */
  async _handleTransferLog(transferLog) {
    log.info('Handling transfer log', { txHash: transferLog.transactionHash });
    try {
      const { transactionHash, blockNumber, args } = transferLog;
      const { from, to, value } = args;

      // Skip mint (from zero) and burn (to zero) – they are not user deposits
      if (from === '0x0000000000000000000000000000000000000000' || to === '0x0000000000000000000000000000000000000000') {
        log.debug('Skipping mint or burn event', { txHash: transactionHash });
        return;
      }

      // Check if this deposit already exists (by tx hash)
      const existing = await DatabaseUtils.getDepositByTxHash(transactionHash);
      if (existing) return;

      // Get or create user by wallet address (the sender)
      let user = await DatabaseUtils.getUserByWallet(from);
      if (!user) {
        user = await DatabaseUtils.createUser(from);
        this.emit('userCreated', { userId: user.id, walletAddress: from });
      }

      const xusdAmount = new Decimal(value.toString()).dividedBy(new Decimal(10).pow(18)).toString();

      // Insert deposit record
      const deposit = await DatabaseUtils.createDeposit({
        userId: user.id,
        txHash: transactionHash,
        fromAddress: from,
        amount: xusdAmount,
        blockNumber: Number(blockNumber),
        status: 'pending',
        confirmations: 0,
      });

      this.emit('depositReceived', { depositId: deposit.id, userId: user.id, amount: value.toString(), txHash: transactionHash });
    } catch (err) {
      this.emit('error', { type: 'handleTransfer', error: err, log: transferLog });
    }
  }

  /**
   * Start periodic checker for deposit confirmations.
   */
  _startConfirmationChecker() {
    log.info('Starting confirmation checker', { intervalMs: this.confirmationCheckIntervalMs });
    this.confirmationInterval = setInterval(() => {
      this._checkPendingDeposits().catch(err => {
        log.error('Confirmation checker error:', err);
        this.emit('error', { type: 'confirmationChecker', error: err });
      });
    }, this.confirmationCheckIntervalMs);
  }

  /**
   * Query all pending deposits, check current block number, and confirm those that meet the threshold.
   */
  async _checkPendingDeposits() {
    // Get current block number
    const currentBlock = await this.evmService.publicClient.getBlockNumber();
    log.debug('Checking pending deposits', { currentBlock });

    // Find all deposits with status 'pending' and blockNumber not null
    const pendingDeposits = await db.select()
      .from(schema.deposits)
      .where(eq(schema.deposits.status, 'pending'));

    log.debug(`Found ${pendingDeposits.length} pending deposits`);

    for (const deposit of pendingDeposits) {
      const depositBlock = deposit.blockNumber;
      if (!depositBlock) {
        log.debug('Deposit missing block number, skipping', { depositId: deposit.id });
        continue;
      }

      const confirmations = Number(currentBlock) - depositBlock;
      log.debug('Deposit confirmations', { depositId: deposit.id, confirmations, required: this.requiredConfirmations });

      if (confirmations >= this.requiredConfirmations) {
        // Enough confirmations – credit user and mark confirmed
        log.info('Deposit reached required confirmations, confirming', { depositId: deposit.id, confirmations });
        await this._confirmDeposit(deposit);
      } else {
        // Update confirmations count
        await db.update(schema.deposits)
          .set({ confirmations })
          .where(eq(schema.deposits.id, deposit.id));
        log.debug('Updated deposit confirmations', { depositId: deposit.id, confirmations });
      }
    }
  }

  /**
   * Mark a deposit as confirmed and credit the user's internal balance.
   */
  async _confirmDeposit(deposit) {
    try {
      await DatabaseUtils.withTransaction(async (tx) => {
        const existingBalance = await tx.select()
          .from(schema.userBalances)
          .where(eq(schema.userBalances.userId, deposit.userId))
          .for('update');

        if (!existingBalance.length) {
          await tx.insert(schema.userBalances).values({
            userId: deposit.userId,
            balance: '0',
          });
        }

        // 2. Update deposit status
        await tx.update(schema.deposits)
          .set({ status: 'confirmed', updatedAt: new Date() })
          .where(eq(schema.deposits.id, deposit.id));


        await DatabaseUtils.updateBalanceWithTransaction(
          tx,
          deposit.userId,
          deposit.amount,
          'deposit',
          deposit.id
        );
      });

      // 3. Get the updated balance after transaction
      const balanceRow = await DatabaseUtils.getUserBalance(deposit.userId);
      const newBalance = balanceRow.balance;

      this.emit('balanceUpdate', { userId: deposit.userId, balance: newBalance });
      
      this.emit('depositConfirmed', {
        depositId: deposit.id,
        userId: deposit.userId,
        amount: deposit.amount,
        txHash: deposit.txHash,
      });
      log.info('Deposit confirmation transaction completed', { depositId: deposit.id });
    } catch (err) {
      log.error('Deposit confirmation failed', { depositId: deposit.id, error: err.message });
    }
  }

  /**
   * Gracefully shut down the monitor.
   */
  shutdown() {
    log.info('Shutting down DepositMonitorService');
    if (this.unwatch) {
      this.unwatch();
      this.unwatch = null;
    }
    if (this.confirmationInterval) {
      clearInterval(this.confirmationInterval);
      this.confirmationInterval = null;
    }
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

// Singleton instance
let depositMonitor = null;

export async function getDepositMonitorService() {
  if (!depositMonitor) {
    const evmService = await getEVMService();
    depositMonitor = new DepositMonitorService({
      evmService,
      platformAddress: ENV.PLATFORM_WALLET_ADDRESS,
      requiredConfirmations: 0,
    });
  }
  return depositMonitor;
}