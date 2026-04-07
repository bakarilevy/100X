import { Decimal } from 'decimal.js';
import { useStore } from '../store';
import toast from "react-hot-toast";
import { emit } from './eventBus';
import { ENV } from './env';

let socket = null;
let reconnectTimer = null;

const logStoreState = (context) => {
  const state = useStore.getState();
  console.log(`[Store after ${context}]`, {
    balance: state.balance,
    positions: state.positions,
  });
};

function getWebSocketUrl() {
  if (ENV.VITE_WS_URL) {
    return ENV.VITE_WS_URL;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

export function connectWebSocket() {
  if (socket?.readyState === WebSocket.OPEN) return;

  const wsUrl = getWebSocketUrl();
  socket = new WebSocket(wsUrl);

  socket.onopen = () => {
    console.log('[WebSocket] Connected');
    // Authenticate after connection
    const token = useStore.getState().token;
    const userId = useStore.getState().userId;
    if (token) {
      socket.send(JSON.stringify({ type: 'auth', token, userId }));
      console.log('[WebSocket] Sent auth with userId:', userId);
    } else {
      console.log('[WebSocket] No token available for auth');
    }
  };

  socket.onmessage = (event) => {
    console.log('[WebSocket] Raw message:', event.data);
    try {
      const message = JSON.parse(event.data);
      console.log('[WebSocket] Parsed message type:', message.type, message);
      handleMessage(message);
    } catch (err) {
      console.error('[WebSocket] Message parse error:', err);
    }
  };

  socket.onclose = () => {
    console.log('[WebSocket] Disconnected, reconnecting...');
    reconnectTimer = setTimeout(connectWebSocket, 3000);
  };

  socket.onerror = (err) => {
    console.error('[WebSocket] Error:', err);
    socket.close();
  };
}

function handleMessage(msg) {
  const store = useStore.getState();
  console.log(`[WebSocket] Handling message type: ${msg.type}`);

  switch (msg.type) {
    case 'auth':
      if (msg.success) {
        console.log('[WebSocket] Authentication successful');
      } else {
        console.warn('[WebSocket] Authentication failed', msg);
      }
      break;

    case 'trade':
      console.log('[WebSocket] Received trade:', msg);
      store.addTrade(msg);
      store.setLastPrice(msg.price);
      console.log('[WebSocket] Updated lastTrade and lastPrice');
      logStoreState('trade');
      break;

    case 'positionUpdate':
      console.log('[WebSocket] Received positionUpdate:', msg);
      const { marketId, outcome, quantity, action } = msg;
      const quantityDecimal = new Decimal(quantity);
      const currentState = useStore.getState();

      const currentPos = currentState.userPositions.find(p => p.marketId === marketId) || {
        yesShares: '0',
        noShares: '0',
        claimed: false,
      };

      let newYesShares = new Decimal(currentPos.yesShares);
      let newNoShares = new Decimal(currentPos.noShares);

      if (outcome === 'YES') {
        if (action === 'buy') {
          newYesShares = newYesShares.plus(quantityDecimal);
        } else if (action === 'sell') {
          newYesShares = newYesShares.minus(quantityDecimal);
        }
      } else if (outcome === 'NO') {
        if (action === 'buy') {
          newNoShares = newNoShares.plus(quantityDecimal);
        } else if (action === 'sell') {
          newNoShares = newNoShares.minus(quantityDecimal);
        }
      }

      currentState.updateUserPosition(marketId, {
        yesShares: newYesShares.toString(),
        noShares: newNoShares.toString(),
      });
      break;

    case 'orderBookUpdate':
      console.log('[WebSocket] Received orderBookUpdate:', msg);
      store.setMarketOrderBook(msg.marketId, msg.orderBook);
      logStoreState('orderBookUpdate');
      break;

    case 'balanceUpdate':
      console.log('[WebSocket] Received balanceUpdate:', msg.balance);
      store.setBalance(msg.balance);
      console.log('[WebSocket] Updated balance in store');
      emit('balanceUpdate', msg.balance);
      logStoreState('balanceUpdate');
      break;

    case 'priceUpdate':
      console.log('[WebSocket] Received priceUpdate:', msg);
      if (msg.marketId && msg.prices) {
        const { setMarketPrice } = useStore.getState();
        setMarketPrice(msg.marketId, msg.prices);
        console.log('[WebSocket] Price updated in store:', msg.marketId, msg.prices);
      }
      break;

    case 'marketResolved':
      toast.info(`Market ${msg.marketId} resolved to ${msg.outcome}`);
      console.log('[WebSocket] Market resolved:', msg);
      break;

    default:
      console.log('[WebSocket] Unknown message type:', msg.type);
  }
  emit('websocket:message', msg);
  emit(msg.type, msg);
  console.log('[WebSocket] Emitting event:', msg.type);
}

export function disconnectWebSocket() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (socket) socket.close();
  console.log('[WebSocket] Disconnected manually');
}

export function subscribeToMarket(symbol) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'subscribe', topic: `orderbook:${symbol}` }));
    socket.send(JSON.stringify({ type: 'subscribe', topic: `trades:${symbol}` }));
    console.log(`[WebSocket] Subscribed to orderbook and trades for ${symbol}`);
  }
}

export function unsubscribeFromMarket(symbol) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'unsubscribe', topic: `orderbook:${symbol}` }));
    socket.send(JSON.stringify({ type: 'unsubscribe', topic: `trades:${symbol}` }));
    console.log(`[WebSocket] Unsubscribed from orderbook and trades for ${symbol}`);
  }
}

export function subscribeToTopic(topic) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'subscribe', topic }));
    console.log(`[WebSocket] Subscribed to topic: ${topic}`);
  }
}

export function unsubscribeFromTopic(topic) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'unsubscribe', topic }));
    console.log(`[WebSocket] Unsubscribed from topic: ${topic}`);
  }
}