import EventEmitter from 'events';
import { Decimal } from 'decimal.js';
import { LmsrCalculator } from '@binyyds/lmsr-calculator';
import { DatabaseUtils } from '../models/database.js';
import { EVMService, getEVMService } from './evm.service.js';
import * as schema from '../models/schema.js';
import { eq, and, sql } from 'drizzle-orm';
import { db } from '../utils/db.js';

const log = {
  info: (...args) => console.log('[PredictionMarketService]', ...args),
  error: (...args) => console.error('[PredictionMarketService]', ...args),
  debug: (...args) => console.debug('[PredictionMarketService]', ...args),
};

const ADMIN_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

/**
 * PredictionMarketService - Handles all prediction market operations
 * Uses LMSR algorithm for pricing, DatabaseUtils for persistence, and EVMService for stablecoin settlement.
 * Extends EventEmitter to emit market events.
 */
export class PredictionMarketService extends EventEmitter {
  /**
   * @param {Object} options
   * @param {EVMService} options.evmService - Instance of EVMService for stablecoin interactions
   * @param {boolean} options.useOnChainSettlement - Whether to settle with on-chain transfers (MVP may keep internal balances)
   */
  constructor(options = {}) {
    super();
    this.evmService = options.evmService;
    this.useOnChainSettlement = options.useOnChainSettlement || false;
    this.feeBasisPoints = options.feeBasisPoints || 30;
    this._adminCache = {
      admin: null,
      timestamp: 0,
    };
    log.info('Initialized PredictionMarketService', {
      useOnChainSettlement: this.useOnChainSettlement,
      evmServiceAvailable: !!this.evmService,
    });
  }

  // ---------- Helper: Get platform admin from database or cache ----------
  async _getAdmin() {
    const now = Date.now();
    // If cache is still valid, return cached admin
    if (now - this._adminCache.timestamp < ADMIN_CACHE_TTL) {
      return this._adminCache.admin;
    }
    // Cache expired – fetch from database
    const admin = await DatabaseUtils.getPrimaryAdmin();
    this._adminCache = {
      admin,
      timestamp: now,
    };
    return admin;
  }

  // ---------- Helper: calculate fees ----------
  _calculateFee(amount) {
    return amount.mul(this.feeBasisPoints).div(10000);
  }

  // ---------- Helper: Get market with calculator ----------
  async _getMarketWithCalculator(marketId) {
    log.debug('Fetching market with calculator', { marketId });
    const market = await DatabaseUtils.getMarket(marketId);
    if (!market) {
      log.error('Market not found', { marketId });
      throw new Error(`Market ${marketId} not found`);
    }

    // Create calculator with market's liquidity parameter B
    const calculator = new LmsrCalculator(new Decimal(market.liquidityParameterB));

    // Convert inventory to Decimal for calculator
    const inventory = {
      yesQuantity: new Decimal(market.currentYesQuantity),
      noQuantity: new Decimal(market.currentNoQuantity),
    };

    log.debug('Market retrieved', { marketId, liquidityParameterB: market.liquidityParameterB, inventory: { yes: inventory.yesQuantity.toString(), no: inventory.noQuantity.toString() } });
    return { market, calculator, inventory };
  }

  // ---------- Helper: Broadcast orderbook updates ----------
  async _broadcastOrderBook(marketId) {
    try {
      const orderBook = await this.getMarketOrderBook(marketId);
      console.log("Orderbook inside prediction.market.service before broadcast: ", orderBook)
      this.emit('orderBookUpdate', { marketId, orderBook });
      log.debug('Broadcasted order book update', { marketId });
    } catch (err) {
      log.error('Failed to broadcast order book', { marketId, error: err.message });
    }
  }

  // ---------- Market Creation ----------
  /**
   * Create a new prediction market
   * @param {Object} marketData
   * @param {string} marketData.title
   * @param {string} marketData.description
   * @param {string} marketData.resolutionSource
   * @param {Date}   marketData.expiresAt
   * @param {string} createdBy - User ID of admin creating the market
   */
  async createMarket(marketData, createdBy) {
    log.info('Creating market', { marketData, createdBy });
    
    let expiresAt = marketData.expiresAt;
    if (typeof expiresAt === 'string') {
      expiresAt = new Date(expiresAt);
    }
    
    const market = await DatabaseUtils.createMarket({
      title: marketData.title,
      description: marketData.description,
      category: marketData.category,
      resolutionSource: marketData.resolutionSource,
      expiresAt,
      liquidityParameterB: '250',
      currentYesQuantity: '0',
      currentNoQuantity: '0',
      volume: '0',
      feeBasisPoints: 30,
      createdBy,
    });

    log.info('Market created', { marketId: market.id, title: market.title });
    this.emit('marketCreated', market);
    return market;
  }

  // ---------- Get Market Info ----------
  async getMarket(marketId) {
    log.debug('Getting market info', { marketId });
    const { market } = await this._getMarketWithCalculator(marketId);
    log.debug('Market info retrieved', { marketId, resolved: market.resolvedAt ? true : false });
    return market;
  }

  // ---------- Get Current Prices ----------
  async getMarketPrices(marketId) {
    log.debug('Getting market prices', { marketId });
    const { calculator, inventory } = await this._getMarketWithCalculator(marketId);
    const prices = calculator.calculateFairPrices(inventory);
    log.debug('Prices calculated', { marketId, yes: prices.priceYes.toString(), no: prices.priceNo.toString() });
    return {
      yes: prices.priceYes.toString(),
      no: prices.priceNo.toString(),
    };
  }

  // ---------- Generate Order Book ----------
  async getMarketOrderBook(marketId, levels = 5, spreadBps = 50, amountPerLevel = 100) {
    log.debug('Generating order book', { marketId, levels, spreadBps, amountPerLevel });
    const { calculator, inventory, market } = await this._getMarketWithCalculator(marketId);
    const config = {
      liquidityParameterB: new Decimal(market.liquidityParameterB),
      orderDepthLevels: levels,
      orderSpreadPerLevelBps: spreadBps,
      orderAmountPerLevel: new Decimal(amountPerLevel),
      maxInventoryExposure: new Decimal(1000000), // high for now
    };
    const orderBook = calculator.generateOrderBook(inventory, config);
    // Convert Decimal objects to strings for JSON
    const result = {
      bids: orderBook.bids.map(b => ({ price: b.price.toString(), quantity: b.quantity.toString(), outcome: b.outcome })),
      asks: orderBook.asks.map(a => ({ price: a.price.toString(), quantity: a.quantity.toString(), outcome: a.outcome })),
    };
    log.debug('Order book generated', { marketId, bidCount: result.bids.length, askCount: result.asks.length });
    return result;
  }

  // ---------- Get User Position ----------
  async getUserPosition(userId, marketId) {
    log.debug('Getting user position', { userId, marketId });
    const position = await DatabaseUtils.getPredictionPosition(userId, marketId);
    if (!position) {
      log.debug('No position found, returning default', { userId, marketId });
      return { yesShares: '0', noShares: '0', claimed: false };
    }
    log.debug('User position retrieved', { userId, marketId, yesShares: position.yesShares, noShares: position.noShares, claimed: position.claimed });
    return position;
  }

  async _recordPriceHistory(marketId) {
    try {
      const prices = await this.getMarketPrices(marketId);
      await DatabaseUtils.recordMarketPrice(marketId, prices.yes, prices.no);
      log.debug('Recorded price history', { marketId, ...prices });
    } catch (err) {
      log.error('Failed to record price history', { marketId, error: err.message });
    }
  }

  // ---------- Buy Shares ----------
  /**
   * Buy shares of a given outcome
   * @param {string} userId
   * @param {string} marketId
   * @param {'YES'|'NO'} outcome
   * @param {string|number} quantity - Number of shares to buy
   */
  async buyShares(userId, marketId, outcome, quantity) {
    log.info('Buy shares request', { userId, marketId, outcome, quantity });
    const balanceBeforeTrade = await DatabaseUtils.getUserBalance(userId);
    log.info('User balance at beginning of buyShares function call: ',balanceBeforeTrade )
    const quantityDecimal = new Decimal(quantity);
    if (quantityDecimal.lte(0)) {
      log.error('Buy shares failed: quantity must be positive', { quantity });
      throw new Error('Quantity must be positive');
    }

    const result = await DatabaseUtils.withTransaction(async (tx) => {
      log.debug('Transaction started for buyShares', { userId, marketId, outcome, quantity });
      // Lock market and user balance
      const market = await tx.select().from(schema.markets).where(eq(schema.markets.id, marketId)).for('update');
      if (!market.length) throw new Error('Market not found');
      if (market[0].resolvedAt) throw new Error('Market already resolved');

      const balanceRow = await tx.select().from(schema.userBalances).where(eq(schema.userBalances.userId, userId)).for('update');
      if (!balanceRow.length) throw new Error('User balance not found');
      const userBalance = new Decimal(balanceRow[0].balance);

      // Compute cost using LMSR
      const calculator = new LmsrCalculator(new Decimal(market[0].liquidityParameterB));
      const inventory = {
        yesQuantity: new Decimal(market[0].currentYesQuantity),
        noQuantity: new Decimal(market[0].currentNoQuantity),
      };
      const cost = calculator.calculatePurchaseCost(inventory, outcome, quantityDecimal);
      log.debug('LMSR cost calculated', { marketId, outcome, quantity: quantityDecimal.toString(), cost: cost.toString() });

      // Calculate fee
      let totalDeduction = cost;
      let fee = new Decimal(0);
      const admin = await this._getAdmin();
      if (admin) {
        fee = this._calculateFee(cost);
        totalDeduction = cost.plus(fee);
      } else {
        log.warn('No admin user found; skipping fee collection');
      }

      // Check balance
      if (userBalance.lt(totalDeduction)) {
        log.error('Buy shares failed: insufficient balance', { userId, balance: userBalance.toString(), cost: cost.toString(), fee: fee.toString() });
        throw new Error('Insufficient balance');
      }

      // Determine inventory deltas
      const yesDelta = outcome === 'YES' ? quantityDecimal : new Decimal(0);
      const noDelta = outcome === 'NO' ? quantityDecimal : new Decimal(0);

      // Update market inventory
      const [updatedMarket] = await tx.update(schema.markets)
        .set({
          currentYesQuantity: sql`${schema.markets.currentYesQuantity} + ${yesDelta.toString()}`,
          currentNoQuantity: sql`${schema.markets.currentNoQuantity} + ${noDelta.toString()}`,
          volume: sql`${schema.markets.volume} + ${cost.toString()}`,
          updatedAt: sql`NOW()`,
        })
        .where(eq(schema.markets.id, marketId))
        .returning();

      // Update user position
      const existingPos = await tx.select()
        .from(schema.predictionPositions)
        .where(and(eq(schema.predictionPositions.userId, userId), eq(schema.predictionPositions.marketId, marketId)))
        .for('update');

      if (existingPos.length) {
        await tx.update(schema.predictionPositions)
          .set({
            yesShares: sql`${schema.predictionPositions.yesShares} + ${yesDelta.toString()}`,
            noShares: sql`${schema.predictionPositions.noShares} + ${noDelta.toString()}`,
            updatedAt: sql`NOW()`,
          })
          .where(and(eq(schema.predictionPositions.userId, userId), eq(schema.predictionPositions.marketId, marketId)));
      } else {
        await tx.insert(schema.predictionPositions).values({
          userId,
          marketId,
          yesShares: yesDelta.toString(),
          noShares: noDelta.toString(),
        });
      }

      // Deduct total cost + fee from user balance
      const newBalance = await DatabaseUtils.updateBalanceWithTransaction(tx, userId, totalDeduction.negated().toString(), 'trade', marketId);

      // If fee charged, credit it to the platform user (admin) and record a fee transaction
      if (admin && fee.gt(0)) {
        await DatabaseUtils.updateBalanceWithTransaction(tx, admin.id, fee.toString(), 'fee', marketId);
      }

      return {
        market: updatedMarket,
        cost: cost.toString(),
        fee: fee.toString(),
        totalPaid: totalDeduction.toString(),
        newYesShares: (existingPos.length ? new Decimal(existingPos[0].yesShares).plus(yesDelta) : yesDelta).toString(),
        newNoShares: (existingPos.length ? new Decimal(existingPos[0].noShares).plus(noDelta) : noDelta).toString(),
        newBalance,
      };
    });

    log.info('Buy shares successful', { userId, marketId, outcome, quantity, cost: result.cost, fee: result.fee, newBalance: result.newBalance });
    this.emit('sharesBought', { userId, marketId, outcome, quantity, cost: result.cost, fee: result.fee, newBalance: result.newBalance });
    // Record price history after successful trade
    await this._recordPriceHistory(marketId);
    await this._broadcastOrderBook(marketId);
    return result;
  }

  // ---------- Sell Shares ----------
  /**
   * Sell shares of a given outcome (redeem back to market)
   * @param {string} userId
   * @param {string} marketId
   * @param {'YES'|'NO'} outcome
   * @param {string|number} quantity - Number of shares to sell
   */
  async sellShares(userId, marketId, outcome, quantity) {
    log.info('Sell shares request', { userId, marketId, outcome, quantity });
    const quantityDecimal = new Decimal(quantity);
    if (quantityDecimal.lte(0)) {
      log.error('Sell shares failed: quantity must be positive', { quantity });
      throw new Error('Quantity must be positive');
    }

    const result = await DatabaseUtils.withTransaction(async (tx) => {
      log.debug('Transaction started for sellShares', { userId, marketId, outcome, quantity });
      // Lock market and user position
      const market = await tx.select().from(schema.markets).where(eq(schema.markets.id, marketId)).for('update');
      if (!market.length) throw new Error('Market not found');
      if (market[0].resolvedAt) throw new Error('Market already resolved');

      const position = await tx.select()
        .from(schema.predictionPositions)
        .where(and(eq(schema.predictionPositions.userId, userId), eq(schema.predictionPositions.marketId, marketId)))
        .for('update');
      if (!position.length) throw new Error('No shares to sell');

      const currentShares = outcome === 'YES' ? new Decimal(position[0].yesShares) : new Decimal(position[0].noShares);
      if (currentShares.lt(quantityDecimal)) throw new Error('Insufficient shares');

      // Compute credit using LMSR
      const calculator = new LmsrCalculator(new Decimal(market[0].liquidityParameterB));
      const inventory = {
        yesQuantity: new Decimal(market[0].currentYesQuantity),
        noQuantity: new Decimal(market[0].currentNoQuantity),
      };
      const inventoryAfter = {
        yesQuantity: outcome === 'YES' ? inventory.yesQuantity.minus(quantityDecimal) : inventory.yesQuantity,
        noQuantity: outcome === 'NO' ? inventory.noQuantity.minus(quantityDecimal) : inventory.noQuantity,
      };
      const marketScoreBefore = calculator.calculateMarketScore(inventory);
      const marketScoreAfter = calculator.calculateMarketScore(inventoryAfter);
      const credit = marketScoreBefore.minus(marketScoreAfter); // positive
      log.debug('LMSR credit calculated', { marketId, outcome, quantity: quantityDecimal.toString(), credit: credit.toString() });

      // Calculate fee if admin is set
      let netCredit = credit;
      let fee = new Decimal(0);
      const admin = await this._getAdmin();
      if (admin) {
        fee = this._calculateFee(credit);
        netCredit = credit.minus(fee);
      } else {
        log.warn('No admin user found; skipping fee collection');
      }

      // Update market inventory (decrease)
      const yesDelta = outcome === 'YES' ? quantityDecimal.negated() : new Decimal(0);
      const noDelta = outcome === 'NO' ? quantityDecimal.negated() : new Decimal(0);

      await tx.update(schema.markets)
        .set({
          currentYesQuantity: sql`${schema.markets.currentYesQuantity} + ${yesDelta.toString()}`,
          currentNoQuantity: sql`${schema.markets.currentNoQuantity} + ${noDelta.toString()}`,
          volume: sql`${schema.markets.volume} + ${credit.toString()}`,
          updatedAt: sql`NOW()`,
        })
        .where(eq(schema.markets.id, marketId));

      // Update user position (decrease)
      await tx.update(schema.predictionPositions)
        .set({
          yesShares: outcome === 'YES' ? sql`${schema.predictionPositions.yesShares} - ${quantity}` : sql`${schema.predictionPositions.yesShares}`,
          noShares: outcome === 'NO' ? sql`${schema.predictionPositions.noShares} - ${quantity}` : sql`${schema.predictionPositions.noShares}`,
          updatedAt: sql`NOW()`,
        })
        .where(and(eq(schema.predictionPositions.userId, userId), eq(schema.predictionPositions.marketId, marketId)));

      // Add net credit to user balance
      const newBalance = await DatabaseUtils.updateBalanceWithTransaction(tx, userId, netCredit.toString(), 'trade', marketId);

      // If fee charged, credit it to platform user
      if (admin && fee.gt(0)) {
        await DatabaseUtils.updateBalanceWithTransaction(tx, admin.id, fee.toString(), 'fee', marketId);
      }

      return {
        credit: credit.toString(),
        fee: fee.toString(),
        netCredit: netCredit.toString(),
        newBalance,
      };
    });

    log.info('Sell shares successful', { userId, marketId, outcome, quantity, credit: result.credit, fee: result.fee, newBalance: result.newBalance });
    this.emit('sharesSold', { userId, marketId, outcome, quantity, credit: result.credit, fee: result.fee, newBalance: result.newBalance });
    await this._recordPriceHistory(marketId);
    await this._broadcastOrderBook(marketId);
    return result;
  }

  // ---------- Resolve Market (Admin) ----------
  /**
   * Resolve a market with a winning outcome
   * @param {string} marketId
   * @param {'YES'|'NO'} outcome
   */
  async resolveMarket(marketId, outcome) {
    log.info('Resolving market', { marketId, outcome });
    const market = await DatabaseUtils.getMarket(marketId);
    if (!market) {
      log.error('Resolve market failed: market not found', { marketId });
      throw new Error('Market not found');
    }
    if (market.resolvedAt) {
      log.error('Resolve market failed: market already resolved', { marketId, resolvedAt: market.resolvedAt });
      throw new Error('Market already resolved');
    }

    const resolved = await DatabaseUtils.resolveMarket(marketId, outcome);
    log.info('Market resolved', { marketId, outcome, resolvedAt: resolved.resolvedAt });
    this.emit('marketResolved', { marketId, outcome });
    await this._recordPriceHistory(marketId);
    return resolved;
  }

  // ---------- Process Payouts for All Winning Positions (Admin) ----------
  /**
   * Process payouts for all winning positions in a resolved market.
   * Assumes 1 share = 1 stablecoin unit.
   * @param {string} marketId
   * @param {boolean} useOnChain - Whether to transfer on-chain or update internal balances
   */
  async processPayouts(marketId, useOnChain = false) {
    log.info('Processing payouts', { marketId, useOnChain });
    const market = await DatabaseUtils.getMarket(marketId);
    if (!market) {
      log.error('Process payouts failed: market not found', { marketId });
      throw new Error('Market not found');
    }
    if (!market.resolvedAt) {
      log.error('Process payouts failed: market not resolved yet', { marketId });
      throw new Error('Market not resolved yet');
    }
    if (!market.resolvedOutcome) {
      log.error('Process payouts failed: market resolved outcome missing', { marketId });
      throw new Error('Market resolved outcome missing');
    }

    const winningOutcome = market.resolvedOutcome; // 'YES' or 'NO'
    const shareField = winningOutcome === 'YES' ? 'yesShares' : 'noShares';

    // Get all positions with positive winning shares and not claimed
    const positions = await db.select()
      .from(schema.predictionPositions)
      .where(and(
        eq(schema.predictionPositions.marketId, marketId),
        sql`${schema.predictionPositions[shareField]} > 0`,
        eq(schema.predictionPositions.claimed, false)
      ));

    log.info(`Found ${positions.length} winning positions to process`, { marketId, winningOutcome });

    let totalPayout = new Decimal(0);
    const payouts = [];

    await DatabaseUtils.withTransaction(async (tx) => {
      log.debug('Transaction started for payouts', { marketId });
      for (const pos of positions) {
        const shares = new Decimal(pos[shareField]);
        const payoutAmount = shares; // 1:1 with stablecoin

        // Credit user
        await DatabaseUtils.updateBalanceWithTransaction(tx, pos.userId, payoutAmount.toString(), 'payout', marketId);
        log.debug('User credited', { userId: pos.userId, amount: payoutAmount.toString() });

        // Mark position as claimed
        await tx.update(schema.predictionPositions)
          .set({ claimed: true, updatedAt: sql`NOW()` })
          .where(and(
            eq(schema.predictionPositions.userId, pos.userId),
            eq(schema.predictionPositions.marketId, marketId)
          ));
        log.debug('Position marked claimed', { userId: pos.userId, marketId });

        totalPayout = totalPayout.plus(payoutAmount);
        payouts.push({ userId: pos.userId, amount: payoutAmount.toString() });
      }
    });

    log.info('Payouts processed', { marketId, totalPayout: totalPayout.toString(), count: payouts.length });
    this.emit('payoutsProcessed', { marketId, totalPayout: totalPayout.toString(), count: payouts.length });
    return { totalPayout: totalPayout.toString(), count: payouts.length, payouts };
  }

  // ---------- Individual User Claim (if not auto-processed) ----------
  /**
   * Allow a user to claim their winnings for a resolved market
   */
  async claimWinnings(userId, marketId) {
    log.info('Claim winnings', { userId, marketId });
    const market = await DatabaseUtils.getMarket(marketId);
    if (!market || !market.resolvedAt) {
      log.error('Claim failed: market not resolved', { marketId, resolved: !!market?.resolvedAt });
      throw new Error('Market not resolved');
    }

    const winningOutcome = market.resolvedOutcome;
    const shareField = winningOutcome === 'YES' ? 'yesShares' : 'noShares';

    const position = await DatabaseUtils.getPredictionPosition(userId, marketId);
    if (!position || position.claimed) {
      log.error('Claim failed: no claimable shares', { userId, marketId, claimed: position?.claimed });
      throw new Error('No claimable shares');
    }

    const shares = new Decimal(position[shareField]);
    if (shares.lte(0)) {
      log.error('Claim failed: no winning shares', { userId, marketId, shares: shares.toString() });
      throw new Error('No winning shares');
    }

    const payoutAmount = shares;

    await DatabaseUtils.withTransaction(async (tx) => {
      log.debug('Transaction started for claim', { userId, marketId });
      // Credit user
      await DatabaseUtils.updateBalanceWithTransaction(tx, userId, payoutAmount.toString(), 'payout', marketId);
      // Mark claimed
      await tx.update(schema.predictionPositions)
        .set({ claimed: true, updatedAt: sql`NOW()` })
        .where(and(
          eq(schema.predictionPositions.userId, userId),
          eq(schema.predictionPositions.marketId, marketId)
        ));
      log.debug('Claim processed', { userId, marketId, amount: payoutAmount.toString() });
    });

    log.info('Claim successful', { userId, marketId, amount: payoutAmount.toString() });
    this.emit('winningsClaimed', { userId, marketId, amount: payoutAmount.toString() });
    return { amount: payoutAmount.toString() };
  }
}

// Singleton instance
let predictionMarket = null;

export async function getPredictionMarketService() {
  if (!predictionMarket) {
    predictionMarket = new PredictionMarketService({ evmService: await getEVMService(), useOnChainSettlement: false });
  }
  return predictionMarket;
}