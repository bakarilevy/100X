import { db } from '../utils/db.js';
import * as schema from './schema.js';
import { faker } from '@faker-js/faker';
import { Decimal } from 'decimal.js';

export async function clearTables() {
  console.log('Clearing existing data...');
  // Order matters due to foreign keys
  await db.delete(schema.marketPriceHistory);
  await db.delete(schema.predictionPositions);
  await db.delete(schema.marketComments);
  await db.delete(schema.markets);
  await db.delete(schema.withdrawals);
  await db.delete(schema.deposits);
  await db.delete(schema.transactions);
  await db.delete(schema.userBalances);
  await db.delete(schema.users);
  console.log('Cleared all tables.');
}

// Helper to generate balanced inventories for markets
function randomBalancedQuantities(min = 100, max = 5000) {
  const q1 = faker.number.float({ min, max, precision: 0.01 });
  const factor = faker.number.float({ min: 0.2, max: 5 });
  let q2 = q1 * factor;
  q2 = Math.min(max, Math.max(min, q2));
  return [q1.toFixed(18), q2.toFixed(18)];
}

// Helper to generate random number between min and max as string with 18 decimals
function randomDecimal(min, max, decimals = 18) {
  const val = faker.number.float({ min, max, precision: 0.000001 });
  return val.toFixed(decimals);
}

export async function seedDatabase() {
  try {
    await clearTables();

    // ---------- USERS ----------
    const [admin] = await db.insert(schema.users).values({
      walletAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      role: 'admin',
    }).returning();

    const [user1] = await db.insert(schema.users).values({
      walletAddress: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      role: 'user',
    }).returning();

    const [user2] = await db.insert(schema.users).values({
      walletAddress: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
      role: 'user',
    }).returning();

    const users = [admin, user1, user2];
    console.log(`Created ${users.length} users.`);

    // ---------- PREDICTION MARKETS ----------
    const categories = ['crypto', 'economy', 'stocks', 'sports', 'politics', 'tech'];
    const marketsData = [];
    const [yesQty, noQty] = randomBalancedQuantities();

    for (const category of categories) {
      for (let i = 0; i < 2; i++) {
        let title, description, resolutionSource;
        switch (category) {
          case 'crypto':
            title = i === 0
              ? 'Will Bitcoin reach $100,000 by the end of 2025?'
              : 'Will Ethereum 2.0 be fully launched by June 2025?';
            description = i === 0
              ? 'Binary market on Bitcoin price reaching the six-figure milestone.'
              : 'Market on the completion of the Ethereum proof-of-stake upgrade.';
            resolutionSource = i === 0 ? 'CoinMarketCap' : 'Ethereum Foundation';
            break;
          case 'economy':
            title = i === 0
              ? 'Will the Fed cut interest rates in Q1 2025?'
              : 'Will the US unemployment rate fall below 4% by December 2025?';
            description = i === 0
              ? 'Market on the US Federal Reserve interest rate decision.'
              : 'Market on US labor market statistics.';
            resolutionSource = i === 0 ? 'Federal Reserve' : 'Bureau of Labor Statistics';
            break;
          case 'stocks':
            title = i === 0
              ? 'Will Apple stock exceed $250 by the end of 2025?'
              : 'Will Nvidia stock double by mid-2025?';
            description = i === 0
              ? 'Market on Apple Inc. share price.'
              : 'Market on NVIDIA Corporation share price performance.';
            resolutionSource = 'NASDAQ';
            break;
          case 'sports':
            title = i === 0
              ? 'Will the Lakers win the NBA championship in 2025?'
              : 'Will the Chiefs win the Super Bowl in 2025?';
            description = i === 0
              ? 'Market on the NBA finals winner.'
              : 'Market on the NFL Super Bowl champion.';
            resolutionSource = 'ESPN';
            break;
          case 'politics':
            title = i === 0
              ? 'Will Donald Trump win the 2024 US presidential election?'
              : 'Will the UK remain in the European Union by 2025?';
            description = i === 0
              ? 'Market on the outcome of the US presidential election.'
              : 'Market on potential UK re-entry into the EU.';
            resolutionSource = i === 0 ? 'Reuters' : 'BBC';
            break;
          case 'tech':
            title = i === 0
              ? 'Will SpaceX land humans on Mars by 2026?'
              : 'Will a commercial quantum computer be available by 2025?';
            description = i === 0
              ? 'Market on SpaceX crewed Mars mission.'
              : 'Market on the availability of quantum computing for business.';
            resolutionSource = i === 0 ? 'SpaceX' : 'IBM';
            break;
        }

        marketsData.push({
          title,
          description,
          category,
          resolutionSource,
          expiresAt: faker.date.future({ years: 2 }),
          liquidityParameterB: faker.number.int({ min: 50, max: 500 }).toString(),
          currentYesQuantity: yesQty,
          currentNoQuantity: noQty,
          volume: '0',
          feeBasisPoints: 30,
          createdBy: admin.id,
        });
      }
    }

    const markets = [];
    for (const data of marketsData) {
      const [market] = await db.insert(schema.markets).values(data).returning();
      markets.push(market);
    }
    console.log(`Created ${markets.length} prediction markets.`);

    // ---------- PREDICTION POSITIONS ----------
    const positionMap = new Map();

    for (const market of markets) {
      const numPositions = faker.number.int({ min: 5, max: 20 });
      for (let j = 0; j < numPositions; j++) {
        const user = faker.helpers.arrayElement(users);
        const key = `${user.id}:${market.id}`;
        const yesShares = new Decimal(randomDecimal(10, 500));
        const noShares = new Decimal(randomDecimal(10, 500));
        const claimed = faker.datatype.boolean(0.1);

        if (positionMap.has(key)) {
          const existing = positionMap.get(key);
          existing.yesShares = existing.yesShares.plus(yesShares);
          existing.noShares = existing.noShares.plus(noShares);
          existing.claimed = existing.claimed || claimed;
        } else {
          positionMap.set(key, {
            userId: user.id,
            marketId: market.id,
            yesShares,
            noShares,
            claimed,
          });
        }
      }
    }

    const predPositions = [];
    for (const entry of positionMap.values()) {
      predPositions.push({
        userId: entry.userId,
        marketId: entry.marketId,
        yesShares: entry.yesShares.toString(),
        noShares: entry.noShares.toString(),
        claimed: entry.claimed,
      });
    }

    for (const pos of predPositions) {
      await db.insert(schema.predictionPositions).values(pos);
    }
    console.log(`Created ${predPositions.length} aggregated prediction positions.`);

    // ---------- MARKET PRICE HISTORY ----------
    const priceHistory = [];
    const now = new Date();
    const startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

    console.log('Generating price history...');

    for (const market of markets) {
      let currentDate = new Date(startDate);
      let yesPrice = parseFloat(market.currentYesQuantity) / (parseFloat(market.currentYesQuantity) + parseFloat(market.currentNoQuantity));
      if (isNaN(yesPrice)) yesPrice = 0.5;
      let noPrice = 1 - yesPrice;

      while (currentDate < now) {
        const hoursAgo = (now - currentDate) / (1000 * 60 * 60);
        let stepMinutes;
        if (hoursAgo < 24) stepMinutes = 1;
        else if (hoursAgo < 7 * 24) stepMinutes = 60;
        else stepMinutes = 6 * 60;

        const drift = (Math.random() - 0.5) * 0.02;
        yesPrice = Math.min(0.999, Math.max(0.001, yesPrice + drift));
        noPrice = 1 - yesPrice;

        priceHistory.push({
          marketId: market.id,
          yesPrice: yesPrice.toFixed(18),
          noPrice: noPrice.toFixed(18),
          timestamp: new Date(currentDate),
        });

        currentDate.setMinutes(currentDate.getMinutes() + stepMinutes);
      }
    }

    const BATCH_SIZE = 500;
    for (let i = 0; i < priceHistory.length; i += BATCH_SIZE) {
      const batch = priceHistory.slice(i, i + BATCH_SIZE);
      await db.insert(schema.marketPriceHistory).values(batch);
    }
    console.log(`Created ${priceHistory.length} price history records.`);

    console.log('✅ Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}