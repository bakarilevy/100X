import * as schema from '../src/models/schema.js';
import readline from 'readline';
import { db } from '../src/utils/db.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function clearTables() {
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

async function main() {
  rl.question(
    '⚠️  This will DELETE ALL DATA from the database. Are you sure? (yes/no) ',
    async (answer) => {
      if (answer.toLowerCase() !== 'yes') {
        console.log('Operation cancelled.');
        rl.close();
        return;
      }
      try {
        await clearTables();
        console.log('✅ Database cleared successfully.');
      } catch (error) {
        console.error('❌ Error clearing database:', error);
      } finally {
        rl.close();
      }
    }
  );
}

main();