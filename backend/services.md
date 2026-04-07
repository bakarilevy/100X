# Services

## EVM Service
Usage:
```js
import { EVMService } from './services/evm.service.js';
import stablecoinABI from './abis/stablecoin.json' assert { type: 'json' };

const evm = new EVMService({
  privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', // Hardhat account 0
  contracts: {
    stablecoin: {
      address: '0x5FbDB2315678afecb367f032d93F642f64180aa3', // example deployed address
      abi: stablecoinABI,
    },
  },
});

evm.on('block', (block) => console.log('New block:', block.number));
evm.on('transactionConfirmed', (receipt) => console.log('Confirmed:', receipt));

const balance = await evm.getStablecoinBalance('0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
console.log('Balance:', balance);
```

```js
const evm = getEVMService();
await evm.depositCollateralAndMintXUSD(paxgAddress, parseUnits('1', 18), parseUnits('1000', 18));
```

```js
const evm = getEVMService();

// Lender approves xLend to spend xUSD
await evm.writeContract('xUSD', 'approve', [xLendAddress, parseUnits('10000', 18)]);

// Borrower approves xLend to spend PAXG
await evm.writeContract(paxgAddress, 'approve', [xLendAddress, parseUnits('10', 18)]);

// Borrower requests a loan
const requestId = await evm.xLendRequest(paxgAddress, parseUnits('10', 18), 7 * 86400);

// Lender makes an offer
const offerId = await evm.xLendOffer(requestId, parseUnits('5000', 18), InterestLib.ONE * 105 / 100); // 5% per year (approximated)

// Borrower accepts
const loanId = await evm.xLendAccept(offerId);
```

## Prediction Market Service
Usage:
```js
import { EVMService } from './evm.service.js';
import { PredictionMarketService } from './prediction.market.js';

const evm = new EVMService({ /* ... */ });
const pm = new PredictionMarketService({ evmService: evm, useOnChainSettlement: false });

// Admin creates market
const market = await pm.createMarket({
  title: 'Will BTC reach $100k by 2025?',
  description: '...',
  resolutionSource: 'CoinMarketCap',
  expiresAt: new Date('2025-12-31'),
  liquidityParameterB: '100',
}, adminUserId);

// User buys shares
await pm.buyShares(userId, market.id, 'YES', '10');

// Admin resolves
await pm.resolveMarket(market.id, 'YES');

// Admin processes payouts
await pm.processPayouts(market.id);
```

## Deposit Monitor Service
```js
import { getDepositMonitorService } from './services/deposit.monitor.js';

// After initializing other services
const depositMonitor = getDepositMonitorService({
  platformAddress: '0xYourPlatformWalletAddress',
  requiredConfirmations: 12,
});

depositMonitor.on('depositConfirmed', ({ userId, amount }) => {
  console.log(`User ${userId} credited with ${amount}`);
});

// On server shutdown
process.on('SIGTERM', () => {
  depositMonitor.shutdown();
});
```

## Withdrawal Processor Service
```js
import { getWithdrawalProcessorService } from './services/withdrawal.processor.js';

const processor = getWithdrawalProcessorService({
  platformAddress: '0xYourPlatformWalletAddress',
});

processor.on('withdrawalSent', ({ withdrawalId, txHash }) => {
  console.log(`Withdrawal ${withdrawalId} sent: ${txHash}`);
});

processor.on('withdrawalCompleted', ({ withdrawalId }) => {
  console.log(`Withdrawal ${withdrawalId} completed`);
});

processor.on('withdrawalFailed', ({ withdrawalId, error }) => {
  console.error(`Withdrawal ${withdrawalId} failed: ${error}`);
});

// On shutdown
process.on('SIGTERM', () => processor.shutdown());
```

