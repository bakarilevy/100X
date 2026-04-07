import { WebSocketServer } from 'ws';
import { getEVMService } from '../services/evm.service.js';
import { getPredictionMarketService } from '../services/prediction.market.js';
import { getDepositMonitorService } from '../services/deposit.monitor.js';
import { getWithdrawalProcessorService } from '../services/withdrawal.processor.js';

// Global subscription maps
const topicToConnections = new Map(); // topic -> Set of WebSocket
const connectionToTopics = new Map(); // WebSocket -> Set of topics
const connectionToUserId = new Map(); // WebSocket -> userId (after auth)

export const createWebSocketServer = async (server) => {
  const wss = new WebSocketServer({ server });

  // Get service singletons
  const evm = await getEVMService();
  const pm = await getPredictionMarketService();
  const dp = await getDepositMonitorService();
  const wp = await getWithdrawalProcessorService();

  // Set up listeners for service events
  setupEventListeners(evm, pm, dp, wp);

  wss.on('connection', (ws) => {
    console.log('WebSocket client connected');

    // Initialize per‑connection storage
    connectionToTopics.set(ws, new Set());

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await handleMessage(ws, message);
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: err.message }));
      }
    });

    ws.on('close', () => {
      // Clean up subscriptions
      const topics = connectionToTopics.get(ws) || new Set();
      for (const topic of topics) {
        const conns = topicToConnections.get(topic);
        if (conns) {
          conns.delete(ws);
          if (conns.size === 0) topicToConnections.delete(topic);
        }
      }
      connectionToTopics.delete(ws);
      connectionToUserId.delete(ws);
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (err) => {
      console.error('WebSocket error:', err);
    });
  });
};

// ----------------------------------------------------------------------
// Message handling
// ----------------------------------------------------------------------
async function handleMessage(ws, msg) {
  const { type } = msg;
  if (!type) throw new Error('Missing message type');

  switch (type) {
    case 'auth':
      // Simple authentication – expects { userId }
      const { userId } = msg;
      if (!userId) throw new Error('Missing userId');
      connectionToUserId.set(ws, userId);
      ws.send(JSON.stringify({ type: 'auth', success: true, userId }));
      break;

    case 'subscribe': {
      const { topic } = msg;
      if (!topic) throw new Error('Missing topic');
      const topics = connectionToTopics.get(ws);
      if (!topics.has(topic)) {
        topics.add(topic);
        if (!topicToConnections.has(topic)) {
          topicToConnections.set(topic, new Set());
        }
        topicToConnections.get(topic).add(ws);
      }
      ws.send(JSON.stringify({ type: 'subscribed', topic }));
      break;
    }

    case 'unsubscribe': {
      const { topic } = msg;
      if (!topic) throw new Error('Missing topic');
      const topics = connectionToTopics.get(ws);
      if (topics && topics.has(topic)) {
        topics.delete(topic);
        const conns = topicToConnections.get(topic);
        if (conns) {
          conns.delete(ws);
          if (conns.size === 0) topicToConnections.delete(topic);
        }
      }
      ws.send(JSON.stringify({ type: 'unsubscribed', topic }));
      break;
    }

    // Prediction market actions
    case 'buyShares': {
      const { marketId, outcome, quantity } = msg;
      const userId = connectionToUserId.get(ws);
      if (!userId) throw new Error('Not authenticated');
      const result = await pm.buyShares(userId, marketId, outcome, quantity);
      ws.send(JSON.stringify({ type: 'buySharesResult', ...result }));
      break;
    }

    case 'sellShares': {
      const { marketId, outcome, quantity } = msg;
      const userId = connectionToUserId.get(ws);
      if (!userId) throw new Error('Not authenticated');
      const result = await pm.sellShares(userId, marketId, outcome, quantity);
      ws.send(JSON.stringify({ type: 'sellSharesResult', ...result }));
      break;
    }

    default:
      throw new Error(`Unknown message type: ${type}`);
  }
}

// ----------------------------------------------------------------------
// Event broadcasting from services
// ----------------------------------------------------------------------
function setupEventListeners(evm, pm, dp, wp) {
  // ---------- EVM events ----------
  evm.on('block', (block) => {
    broadcastToTopic('blocks', { type: 'block', blockNumber: block.number });
  });

  // ---------- Prediction market events ----------
  pm.on('marketCreated', (market) => {
    broadcastToTopic('markets', { type: 'marketCreated', market });
  });

  pm.on('sharesBought', ({ userId, marketId, outcome, quantity, cost, newBalance }) => {
    // Public trade feed
    broadcastToTopic(`market:${marketId}:trades`, {
      type: 'trade',
      userId,
      outcome,
      quantity,
      cost,
      side: 'buy',
    });
    // Private user updates
    broadcastToUser(userId, { type: 'positionUpdate', marketId, outcome, quantity, cost, action: 'buy' });
    broadcastToUser(userId, { type: 'balanceUpdate', balance: newBalance });
    // Price update
    updateMarketPrices(marketId);
  });

  pm.on('sharesSold', ({ userId, marketId, outcome, quantity, credit, newBalance }) => {
    broadcastToTopic(`market:${marketId}:trades`, {
      type: 'trade',
      userId,
      outcome,
      quantity,
      credit,
      side: 'sell',
    });
    broadcastToUser(userId, { type: 'positionUpdate', marketId, outcome, quantity, credit, action: 'sell' });
    broadcastToUser(userId, { type: 'balanceUpdate', balance: newBalance });
    updateMarketPrices(marketId);
  });

  pm.on('marketResolved', ({ marketId, outcome }) => {
    broadcastToTopic(`market:${marketId}`, { type: 'marketResolved', marketId, outcome });
  });

  pm.on('payoutsProcessed', ({ marketId, totalPayout, count }) => {
    broadcastToTopic(`market:${marketId}`, { type: 'payoutsProcessed', marketId, totalPayout, count });
  });

  pm.on('orderBookUpdate', ({ marketId, orderBook }) => {
    broadcastToTopic(`market:${marketId}:orderbook`, {
      type: 'orderBookUpdate',
      marketId,
      orderBook,
    });
  });

  dp.on('balanceUpdate', ({ userId, balance }) => {
    broadcastToUser(userId, { type: 'balanceUpdate', balance });
  });

  wp.on('balanceUpdate', ({ userId, balance }) => {
    broadcastToUser(userId, { type: 'balanceUpdate', balance });
  });
  
}

// ----------------------------------------------------------------------
// Broadcasting helpers
// ----------------------------------------------------------------------
function broadcastToTopic(topic, message) {
  const conns = topicToConnections.get(topic);
  if (!conns) return;
  const data = JSON.stringify(message, (key, value) =>
      typeof value === 'bigint' ? value.toString() : value
    );
  for (const ws of conns) {
    if (ws.readyState === ws.OPEN) {
      ws.send(data);
    }
  }
  console.log(`[Backend WS] Broadcasting to topic ${topic}:`, data);
}

function broadcastToUser(userId, message) {
  const data = JSON.stringify(message, (key, value) =>
    typeof value === 'bigint' ? value.toString() : value
  );
  for (const [ws, uid] of connectionToUserId.entries()) {
    if (uid === userId && ws.readyState === ws.OPEN) {
      ws.send(data);
    }
  }
  console.log(`[Backend WS] Broadcasting to user ${userId}:`, data);
}

async function updateMarketPrices(marketId) {
  try {
    const pm = await getPredictionMarketService();
    const prices = await pm.getMarketPrices(marketId);
    broadcastToTopic(`market:${marketId}:prices`, { type: 'priceUpdate', marketId, prices });
  } catch (err) {
    console.error('Error updating market prices:', err);
  }
}