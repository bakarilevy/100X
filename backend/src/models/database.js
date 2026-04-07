import * as schema from '../models/schema.js';
import { eq, and, sql, desc, asc, gte, lte, isNull } from 'drizzle-orm';
import { db } from '../utils/db.js';
import Decimal from 'decimal.js';


/**
 * DatabaseUtils - Static utility class for database operations
 * All methods are async and throw errors that should be handled by the caller.
 */
export class DatabaseUtils {
  // ------------------------------------------------------------
  // USERS
  // ------------------------------------------------------------
  static async createUser(walletAddress, role="user") {
    const [user] = await db.insert(schema.users).values({ walletAddress, role }).returning();
    // Initialize balance for new user
    await db.insert(schema.userBalances).values({ userId: user.id, balance: '0' });
    return user;
  }

  static async getUserByWallet(walletAddress) {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.walletAddress, walletAddress));
    return user;
  }

  static async getUserById(userId) {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
    return user;
  }

  static async getPrimaryAdmin() {
    const admins = await db.select().from(schema.users).where(eq(schema.users.role, 'admin')).limit(1);
    return admins[0] || null;
  }

  // ------------------------------------------------------------
  // BALANCES
  // ------------------------------------------------------------
  static async getUserBalance(userId) {
    const [balance] = await db.select().from(schema.userBalances).where(eq(schema.userBalances.userId, userId));
    return balance;
  }

  /**
   * Update user balance and record transaction atomically
   * Use within a transaction to ensure consistency
   */
  static async updateBalanceWithTransaction(tx, userId, amount, type, referenceId = null) {
    // Attempt to select the balance row with a lock
    let balanceRow = await tx.select()
      .from(schema.userBalances)
      .where(eq(schema.userBalances.userId, userId))
      .for('update');

    if (!balanceRow.length) {
      // If row is missing – insert a new one with zero balance
      await tx.insert(schema.userBalances).values({ userId, balance: '0' });
      // Refetch
      balanceRow = await tx.select()
        .from(schema.userBalances)
        .where(eq(schema.userBalances.userId, userId))
        .for('update');
      if (!balanceRow.length) {
        throw new Error('Failed to create user balance');
      }
    }

    const currentBalance = balanceRow[0].balance;
    const newBalance = new Decimal(currentBalance).plus(amount).toString();

    await tx.update(schema.userBalances)
      .set({ balance: newBalance, updatedAt: sql`NOW()` })
      .where(eq(schema.userBalances.userId, userId));

    await tx.insert(schema.transactions).values({
      userId,
      type,
      amount,
      balanceAfter: newBalance,
      referenceId,
    });

    return newBalance;
  }

  // ------------------------------------------------------------
  // DEPOSITS
  // ------------------------------------------------------------
  static async createDeposit(data) {
    const [deposit] = await db.insert(schema.deposits).values(data).returning();
    return deposit;
  }

  static async updateDepositStatus(id, status, updates = {}) {
    const [deposit] = await db.update(schema.deposits)
      .set({ status, ...updates, updatedAt: sql`NOW()` })
      .where(eq(schema.deposits.id, id))
      .returning();
    return deposit;
  }

  static async getDepositByTxHash(txHash) {
    const [deposit] = await db.select().from(schema.deposits).where(eq(schema.deposits.txHash, txHash));
    return deposit;
  }

  static async getUserDeposits(userId, limit = 10) {
    return db.select()
      .from(schema.deposits)
      .where(eq(schema.deposits.userId, userId))
      .orderBy(desc(schema.deposits.createdAt))
      .limit(limit);
  }
  // ------------------------------------------------------------
  // WITHDRAWALS
  // ------------------------------------------------------------
  static async createWithdrawal(data) {
    const [withdrawal] = await db.insert(schema.withdrawals).values(data).returning();
    return withdrawal;
  }

  static async updateWithdrawalStatus(id, status, updates = {}) {
    const [withdrawal] = await db.update(schema.withdrawals)
      .set({ status, ...updates, updatedAt: sql`NOW()` })
      .where(eq(schema.withdrawals.id, id))
      .returning();
    return withdrawal;
  }

  // ------------------------------------------------------------
  // PREDICTION MARKETS
  // ------------------------------------------------------------
  static async createMarket(data) {
    const [market] = await db.insert(schema.markets).values(data).returning();
    return market;
  }

  static async getMarket(id) {
    const [market] = await db.select().from(schema.markets).where(eq(schema.markets.id, id));
    return market;
  }

  static async getActiveMarkets() {
    return db.select().from(schema.markets).where(sql`${schema.markets.resolvedAt} IS NULL`);
  }

  static async getMarketsByCategory(category, limit = 50, offset = 0) {
    return db.select()
      .from(schema.markets)
      .where(eq(schema.markets.category, category))
      .orderBy(desc(schema.markets.createdAt))
      .limit(limit)
      .offset(offset);
  }

  /**
   * Search markets by keyword, with optional sorting and active filter.
   * @param {string} search - search term (can be empty)
   * @param {string} sort - sort field ('volume' or 'createdAt')
   * @param {string} order - sort order ('asc' or 'desc'), defaults to 'desc'
   * @param {boolean} activeOnly - if true, only return unresolved markets
   */
  static async searchMarkets(search = '', sort = 'volume', order = 'desc', activeOnly = true) {
    let query = db.select().from(schema.markets);
    const conditions = [];

    if (search) {
      conditions.push(
        sql`${schema.markets.title} ILIKE ${'%' + search + '%'} OR 
            ${schema.markets.description} ILIKE ${'%' + search + '%'} OR 
            ${schema.markets.category} ILIKE ${'%' + search + '%'}`
      );
    }

    if (activeOnly) {
      conditions.push(isNull(schema.markets.resolvedAt));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    if (sort === 'volume') {
      query = query.orderBy(order === 'desc' ? desc(schema.markets.volume) : asc(schema.markets.volume));
    } else {
      query = query.orderBy(order === 'desc' ? desc(schema.markets.createdAt) : asc(schema.markets.createdAt));
    }

    const markets = await query;
    return markets;
  }

  static async getMarketsPaginated({ search = '', sort = 'createdAt', order = 'desc', page = 1, limit = 20, activeOnly = true }) {
    const offset = (page - 1) * limit;
    const conditions = [sql`${schema.markets.resolvedAt} IS NULL`];

    if (activeOnly) {
      conditions.push(isNull(schema.markets.resolvedAt));
    }

    if (search) {
      conditions.push(
        sql`(${schema.markets.title} ILIKE ${'%' + search + '%'} OR ${schema.markets.description} ILIKE ${'%' + search + '%'} OR ${schema.markets.category} ILIKE ${'%' + search + '%'})`
      );
    }

    const orderBy = order === 'desc' ? desc(schema.markets[sort]) : asc(schema.markets[sort]);

    const markets = await db.select()
      .from(schema.markets)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    const total = await db.$count(schema.markets, and(...conditions));

    return { markets, total };
  }

  /**
   * Update market inventory atomically (for LMSR)
   */
  static async updateMarketInventory(marketId, yesDelta, noDelta) {
    const [market] = await db.update(schema.markets)
      .set({
        currentYesQuantity: sql`${schema.markets.currentYesQuantity} + ${yesDelta}`,
        currentNoQuantity: sql`${schema.markets.currentNoQuantity} + ${noDelta}`,
        updatedAt: sql`NOW()`,
      })
      .where(eq(schema.markets.id, marketId))
      .returning();
    return market;
  }

  /**
   * For market volume updates (called after each trade)
   */
  static async updateMarketVolume(marketId, tradeAmount) {
    const [market] = await db.update(schema.markets)
      .set({
        volume: sql`${schema.markets.volume} + ${tradeAmount}`,
      })
      .where(eq(schema.markets.id, marketId))
      .returning();
    return market;
  }

  static async addComment(marketId, userId, content, parentId = null) {
    const [comment] = await db.insert(schema.marketComments)
      .values({ marketId, userId, content, parentId })
      .returning();
    return comment;
  }

  static async getCommentsForMarket(marketId, limit = 50, offset = 0) {
    return db.select()
      .from(schema.marketComments)
      .where(eq(schema.marketComments.marketId, marketId))
      .orderBy(desc(schema.marketComments.createdAt))
      .limit(limit)
      .offset(offset);
  }

  static async resolveMarket(marketId, outcome) {
    const [market] = await db.update(schema.markets)
      .set({
        resolvedOutcome: outcome,
        resolvedAt: sql`NOW()`,
        updatedAt: sql`NOW()`,
      })
      .where(eq(schema.markets.id, marketId))
      .returning();
    return market;
  }

  /**
   * Get markets created by a user.
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  static async getUserCreatedMarkets(userId) {
    return db.select()
      .from(schema.markets)
      .where(eq(schema.markets.createdBy, userId))
      .orderBy(desc(schema.markets.createdAt));
  }

  /**
   * Get resolved markets (with optional outcome filter).
   * @param {string} [outcome] - 'YES' or 'NO'
   * @returns {Promise<Array>}
   */
  static async getResolvedMarkets(outcome = null) {
    const conditions = [sql`${schema.markets.resolvedAt} IS NOT NULL`];
    if (outcome) conditions.push(eq(schema.markets.resolvedOutcome, outcome));
    return db.select()
      .from(schema.markets)
      .where(and(...conditions))
      .orderBy(desc(schema.markets.resolvedAt));
  }

  static async getExpiringMarkets(days = 7) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + days);
    return db.select()
      .from(schema.markets)
      .where(and(
        sql`${schema.markets.resolvedAt} IS NULL`,
        lte(schema.markets.expiresAt, cutoff)
      ))
      .orderBy(asc(schema.markets.expiresAt));
  }

  // ------------------------------------------------------------
  // PREDICTION POSITIONS
  // ------------------------------------------------------------

  static async getPredictionPositions(userId, limit = 20) {
    return db.select()
      .from(schema.predictionPositions)
      .where(eq(schema.predictionPositions.userId, userId))
      .limit(limit);
  }

  static async getPredictionPosition(userId, marketId) {
    const [position] = await db.select()
      .from(schema.predictionPositions)
      .where(and(
        eq(schema.predictionPositions.userId, userId),
        eq(schema.predictionPositions.marketId, marketId)
      ));
    return position;
  }

  /**
   * Update user's prediction position atomically (used when buying/selling shares)
   */
  static async updatePredictionPosition(userId, marketId, yesDelta, noDelta) {
    // Use upsert: if position exists, update; else insert
    const existing = await this.getPredictionPosition(userId, marketId);
    if (existing) {
      const [updated] = await db.update(schema.predictionPositions)
        .set({
          yesShares: sql`${schema.predictionPositions.yesShares} + ${yesDelta}`,
          noShares: sql`${schema.predictionPositions.noShares} + ${noDelta}`,
          updatedAt: sql`NOW()`,
        })
        .where(and(
          eq(schema.predictionPositions.userId, userId),
          eq(schema.predictionPositions.marketId, marketId)
        ))
        .returning();
      return updated;
    } else {
      const [inserted] = await db.insert(schema.predictionPositions)
        .values({
          userId,
          marketId,
          yesShares: yesDelta,
          noShares: noDelta,
        })
        .returning();
      return inserted;
    }
  }

  // ------------------------------------------------------------
  // MARKET PRICE HISTORY
  // ------------------------------------------------------------
  static async recordMarketPrice(marketId, yesPrice, noPrice) {
    const [record] = await db.insert(schema.marketPriceHistory)
      .values({
        marketId,
        yesPrice: yesPrice.toString(),
        noPrice: noPrice.toString(),
      })
      .returning();
    return record;
  }

  /**
   * Fetch price history for a market, optionally filtered by time range and limited.
   * @param {string} marketId
   * @param {Object} options
   * @param {Date} [options.from] - start time
   * @param {Date} [options.to] - end time
   * @param {number} [options.limit=1000] - max records
   * @param {string} [options.order='asc'] - 'asc' or 'desc'
   */
  static async getMarketPriceHistory(marketId, options = {}) {
    const { from, to, limit = 1000, order = 'asc' } = options;
    const conditions = [eq(schema.marketPriceHistory.marketId, marketId)];
    if (from) conditions.push(gte(schema.marketPriceHistory.timestamp, from));
    if (to) conditions.push(lte(schema.marketPriceHistory.timestamp, to));

    const query = db.select()
      .from(schema.marketPriceHistory)
      .where(and(...conditions))
      .orderBy(order === 'asc' ? asc(schema.marketPriceHistory.timestamp) : desc(schema.marketPriceHistory.timestamp))
      .limit(limit);

    const records = await query;
    return records.map(r => ({
      ...r,
      yesPrice: r.yesPrice.toString(),
      noPrice: r.noPrice.toString(),
      timestamp: r.timestamp.toISOString(),
    }));
  }

  // ------------------------------------------------------------
  // TRANSACTIONS (generic)
  // ------------------------------------------------------------
  static async getTransactions(userId, limit = 50, offset = 0) {
    return db.select()
      .from(schema.transactions)
      .where(eq(schema.transactions.userId, userId))
      .orderBy(desc(schema.transactions.createdAt))
      .limit(limit)
      .offset(offset);
  }

  // ------------------------------------------------------------
  // UTILITY: Run operations in a database transaction
  // ------------------------------------------------------------
  static async withTransaction(callback) {
    return await db.transaction(async (tx) => {
      // Pass the transaction object to the callback so it can use the tx version of methods
      // For simplicity, we wrap the callback and provide a tx-aware context
      // You can also pass a special object that has all methods but uses tx internally
      return callback(tx);
    });
  }
}
