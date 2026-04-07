import { pgTable, pgEnum, uuid, varchar, text, timestamp, numeric, boolean, integer, primaryKey, uniqueIndex, index, } from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';


// ------------------------------------------------------------
// ENUMS
// ------------------------------------------------------------
export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);
export const transactionTypeEnum = pgEnum('transaction_type', ['deposit', 'withdrawal', 'fee', 'trade', 'payout', 'refund']);
export const depositStatusEnum = pgEnum('deposit_status', ['pending', 'confirmed', 'failed']);
export const withdrawalStatusEnum = pgEnum('withdrawal_status', ['pending', 'processing', 'completed', 'failed']);
export const marketOutcomeEnum = pgEnum('market_outcome', ['YES', 'NO']);

// ------------------------------------------------------------
// USERS
// ------------------------------------------------------------
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  walletAddress: varchar('wallet_address', { length: 42 }).notNull().unique(),
  role: userRoleEnum('user_role').default('user'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ------------------------------------------------------------
// INTERNAL BALANCES (one row per user)
// ------------------------------------------------------------
export const userBalances = pgTable('user_balances', {
  userId: uuid('user_id').references(() => users.id).primaryKey(),
  balance: numeric('balance', { precision: 40, scale: 18 }).notNull().default('0'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ------------------------------------------------------------
// TRANSACTIONS (ledger)
// ------------------------------------------------------------
export const transactions = pgTable('transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  type: transactionTypeEnum('type').notNull(),
  amount: numeric('amount', { precision: 40, scale: 18 }).notNull(),
  balanceAfter: numeric('balance_after', { precision: 40, scale: 18 }).notNull(),
  referenceId: text('reference_id'), // e.g., deposit_id, order_id, trade_id
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => {
  return {
    // Index for faster queries on user and time range
    transactionsIndex: index('transactions_user_created_idx').on(table.userId, table.createdAt),
  };
});

// ------------------------------------------------------------
// DEPOSITS
// ------------------------------------------------------------
export const deposits = pgTable('deposits', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  txHash: varchar('tx_hash', { length: 66 }).notNull().unique(),
  fromAddress: varchar('from_address', { length: 42 }).notNull(),
  amount: numeric('amount', { precision: 40, scale: 18 }).notNull(),
  blockNumber: integer('block_number'),
  status: depositStatusEnum('status').notNull().default('pending'),
  confirmations: integer('confirmations').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ------------------------------------------------------------
// WITHDRAWALS
// ------------------------------------------------------------
export const withdrawals = pgTable('withdrawals', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  toAddress: varchar('to_address', { length: 42 }).notNull(),
  amount: numeric('amount', { precision: 40, scale: 18 }).notNull(),
  txHash: varchar('tx_hash', { length: 66 }),
  status: withdrawalStatusEnum('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ------------------------------------------------------------
// PREDICTION MARKETS
// ------------------------------------------------------------
export const markets = pgTable('markets', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  category: varchar('category', { length: 100 }),
  volume: numeric('volume', { precision: 40, scale: 18 }).notNull().default('0'),
  feeBasisPoints: integer('fee_basis_points').notNull().default(30),
  resolutionSource: text('resolution_source'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolvedOutcome: marketOutcomeEnum('resolved_outcome'),
  liquidityParameterB: numeric('liquidity_parameter_b', { precision: 40, scale: 18 }).notNull().default('250'),
  currentYesQuantity: numeric('current_yes_quantity', { precision: 40, scale: 18 }).notNull().default('0'),
  currentNoQuantity: numeric('current_no_quantity', { precision: 40, scale: 18 }).notNull().default('0'),
  createdBy: uuid('created_by').references(() => users.id).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb('metadata').default('{}'),
}, (table) => {
  return {
    // Index for active markets
    marketsActiveIndex: index('markets_active_idx').on(table.expiresAt).where(sql`${table.resolvedAt} IS NULL`),
  }
});

// ------------------------------------------------------------
// Comments (user opinions per market)
// ------------------------------------------------------------
export const marketComments = pgTable('market_comments', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').references(() => markets.id).notNull(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  content: text('content').notNull(),
  parentId: uuid('parent_id'), // for replies, self‑reference
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  marketIdx: index('market_comments_market_idx').on(table.marketId),
  userIdx: index('market_comments_user_idx').on(table.userId),
}));

// ------------------------------------------------------------
// PREDICTION POSITIONS (user holdings per market)
// ------------------------------------------------------------
export const predictionPositions = pgTable('prediction_positions', {
  userId: uuid('user_id').references(() => users.id).notNull(),
  marketId: uuid('market_id').references(() => markets.id).notNull(),
  yesShares: numeric('yes_shares', { precision: 40, scale: 18 }).notNull().default('0'),
  noShares: numeric('no_shares', { precision: 40, scale: 18 }).notNull().default('0'),
  claimed: boolean('claimed').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.marketId] }),
}));

// ------------------------------------------------------------
// MARKET PRICE HISTORY (for prediction markets)
// ------------------------------------------------------------
export const marketPriceHistory = pgTable('market_price_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  marketId: uuid('market_id').references(() => markets.id).notNull(),
  yesPrice: numeric('yes_price', { precision: 40, scale: 18 }).notNull(),
  noPrice: numeric('no_price', { precision: 40, scale: 18 }).notNull(),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
}, (table) => {
  return {
    // Index for fast time‑series queries per market
    marketTimeIndex: index('market_price_history_market_time_idx').on(table.marketId, table.timestamp),
  };
});

// ------------------------------------------------------------
// RELATIONS
// ------------------------------------------------------------
export const usersRelations = relations(users, ({ one, many }) => ({
  balances: one(userBalances),
  comments: many(marketComments),
  transactions: many(transactions),
  deposits: many(deposits),
  withdrawals: many(withdrawals),
  predictionPositions: many(predictionPositions),
}));