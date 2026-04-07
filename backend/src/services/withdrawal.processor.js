import EventEmitter from 'events';
import { parseUnits } from 'viem';
import { DatabaseUtils } from '../models/database.js';
import { getEVMService, EVMService } from './evm.service.js';
import { ENV } from '../utils/env.js';
import { db } from '../utils/db.js';
import { eq, and } from 'drizzle-orm';
import * as schema from '../models/schema.js';

const log = {
  info: (...args) => console.log('[WithdrawalProcessorService]', ...args),
  error: (...args) => console.error('[WithdrawalProcessorService]', ...args),
  debug: (...args) => console.debug('[WithdrawalProcessorService]', ...args),
  warn: (...args) => console.warn('[WithdrawalProcessorService]', ...args),
};

/**
 * WithdrawalProcessorService - Handles user withdrawal requests:
 * - Picks up pending withdrawals
 * - Sends stablecoin transfer transaction
 * - Updates status based on confirmation
 */
export class WithdrawalProcessorService extends EventEmitter {
  /**
   * @param {Object} options
   * @param {EVMService} options.evmService - EVMService instance
   * @param {string} options.platformAddress - Platform's wallet address (source of funds)
   * @param {number} options.processingIntervalMs - How often to check for pending withdrawals (default 10s)
   * @param {number} options.confirmationCheckIntervalMs - How often to check confirmations of sent withdrawals (default 30s)
   * @param {number} options.requiredConfirmations - Confirmations needed to mark completed (default 1)
   */
  constructor(options = {}) {
    super();
    this.evmService = options.evmService;
    this.platformAddress = options.platformAddress || ENV.PLATFORM_WALLET_ADDRESS;
    this.processingIntervalMs = options.processingIntervalMs || 10000; // 10 seconds
    this.confirmationCheckIntervalMs = options.confirmationCheckIntervalMs || 30000; // 30 seconds
    this.requiredConfirmations = options.requiredConfirmations || 0;

    this.processingInterval = null;
    this.confirmationInterval = null;

    log.info('Initialized WithdrawalProcessorService', {
      platformAddress: this.platformAddress,
      processingIntervalMs: this.processingIntervalMs,
      confirmationCheckIntervalMs: this.confirmationCheckIntervalMs,
      requiredConfirmations: this.requiredConfirmations,
      evmServiceAvailable: !!this.evmService,
    });

    // Start loops
    this._startProcessingLoop();
    this._startConfirmationLoop();

    // Also check for any stuck withdrawals on startup
    this._checkPendingConfirmations();
  }

  /**
   * Main loop: pick up pending withdrawals and process them.
   */
  _startProcessingLoop() {
    log.debug('Starting processing loop', { interval: this.processingIntervalMs });
    this.processingInterval = setInterval(() => {
      this._processPendingWithdrawals().catch(err => {
        log.error('Processing loop error', { error: err.message });
        this.emit('error', { type: 'processingLoop', error: err });
      });
    }, this.processingIntervalMs);
  }

  async _processPendingWithdrawals() {
    log.debug('Checking for pending withdrawals');
    // Find withdrawals with status 'pending'
    const pending = await db.select()
      .from(schema.withdrawals)
      .where(eq(schema.withdrawals.status, 'pending'));

    if (pending.length > 0) {
      log.info(`Found ${pending.length} pending withdrawals to process`);
    } else {
      log.debug('No pending withdrawals found');
    }

    for (const withdrawal of pending) {
      await this._processSingleWithdrawal(withdrawal);
    }
  }

  /**
   * Process a single withdrawal: update status to 'processing', send tx, record txHash.
   */
  async _processSingleWithdrawal(withdrawal) {
    let shouldSend = false;

    // Step 1: Atomically check and update status
    await DatabaseUtils.withTransaction(async (tx) => {
      const [locked] = await tx.select()
        .from(schema.withdrawals)
        .where(eq(schema.withdrawals.id, withdrawal.id))
        .for('update');

      if (!locked || locked.status !== 'pending') {
        log.debug('Withdrawal already processed or status changed', {
          withdrawalId: withdrawal.id,
          status: locked?.status,
        });
        return;
      }

      await tx.update(schema.withdrawals)
        .set({ status: 'processing', updatedAt: new Date() })
        .where(eq(schema.withdrawals.id, withdrawal.id));

      shouldSend = true;
    });

    if (!shouldSend) return;

    // Step 2: Send the transaction on chain
    try {
      const { toAddress, amount, id } = withdrawal;

      // Convert amount from xUSD (with decimals) to wei
      const amountWei = parseUnits(amount, 18);

      const nonce = await this.evmService.publicClient.getTransactionCount({
        address: this.evmService.account.address,
      });

      const txHash = await this.evmService.writeContract(
        'xUSD',
        'transfer',
        [toAddress, amountWei]
      );

      await db.update(schema.withdrawals)
        .set({ txHash, updatedAt: new Date() })
        .where(eq(schema.withdrawals.id, id));

      this.emit('withdrawalSent', { withdrawalId: id, txHash, toAddress, amount });

    } catch (error) {
      log.error('Withdrawal transaction failed', { withdrawalId: withdrawal.id, error: error.message });

      await DatabaseUtils.withTransaction(async (tx) => {
        await tx.update(schema.withdrawals)
          .set({ status: 'failed', updatedAt: new Date() })
          .where(eq(schema.withdrawals.id, withdrawal.id));

        await DatabaseUtils.updateBalanceWithTransaction(
          tx,
          withdrawal.userId,
          withdrawal.amount,
          'refund',
          withdrawal.id
        );
      });

      this.emit('withdrawalFailed', { withdrawalId: withdrawal.id, error: error.message });

      const balanceRow = await DatabaseUtils.getUserBalance(withdrawal.userId);
      const newBalance = balanceRow.balance;

      this.emit('balanceUpdate', { userId: withdrawal.userId, balance: newBalance });
    }
  }

  /**
   * Loop to check confirmations of 'processing' withdrawals.
   */
  _startConfirmationLoop() {
    log.debug('Starting confirmation loop', { interval: this.confirmationCheckIntervalMs });
    this.confirmationInterval = setInterval(() => {
      this._checkPendingConfirmations().catch(err => {
        log.error('Confirmation loop error', { error: err.message });
        this.emit('error', { type: 'confirmationLoop', error: err });
      });
    }, this.confirmationCheckIntervalMs);
  }

  async _checkPendingConfirmations() {
    const processing = await db.select()
      .from(schema.withdrawals)
      .where(and(
        eq(schema.withdrawals.status, 'processing'),
        // txHash is not null
      ));

    const currentBlock = await this.evmService.publicClient.getBlockNumber();

    for (const w of processing) {
      if (!w.txHash) continue;

      try {
        const receipt = await this.evmService.publicClient.getTransactionReceipt({ hash: w.txHash });
        if (!receipt) continue;

        // Both are bigint – subtract safely
        const confirmations = currentBlock - receipt.blockNumber;
        
        if (confirmations >= BigInt(this.requiredConfirmations)) {
          await db.update(schema.withdrawals)
            .set({ status: 'completed', updatedAt: new Date() })
            .where(eq(schema.withdrawals.id, w.id));
          const balanceRow = await DatabaseUtils.getUserBalance(w.userId);
          this.emit('balanceUpdate', { userId: w.userId, balance: balanceRow.balance });

          this.emit('withdrawalCompleted', { withdrawalId: w.id, txHash: w.txHash });
        }

      } catch (err) {
        // Log but don't throw – receipt may not be available yet
        this.emit('error', { type: 'confirmationCheck', error: err.message, withdrawalId: w.id });
      }
    }
  }

  /**
   * Graceful shutdown.
   */
  shutdown() {
    log.info('Shutting down WithdrawalProcessorService');
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }
    if (this.confirmationInterval) {
      clearInterval(this.confirmationInterval);
      this.confirmationInterval = null;
    }
  }
}

// Singleton Instance
let withdrawalProcessor = null;

export async function getWithdrawalProcessorService(options = {}) {
  if (!withdrawalProcessor) {
    const evmService = await getEVMService();
    withdrawalProcessor = new WithdrawalProcessorService({
      evmService,
      platformAddress: options.platformAddress || ENV.PLATFORM_WALLET_ADDRESS,
      processingIntervalMs: options.processingIntervalMs || 10000,
      confirmationCheckIntervalMs: options.confirmationCheckIntervalMs || 30000,
      requiredConfirmations: options.requiredConfirmations || 0,
    });
  }
  return withdrawalProcessor;
}