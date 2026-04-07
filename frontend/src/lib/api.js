import { useStore } from '../store';

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

async function request(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export const api = {
  get: (endpoint) => request(endpoint),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};

export const predictionApi = {
  // Get all markets
  getMarkets: () => request('/prediction/markets'),

  // Get single market
  getMarket: (id) => request(`/prediction/markets/${id}`),

  // Get user positions in prediction markets
  getPositions: () => request('/prediction/positions'),

  // Buy shares
  buyShares: (marketId, outcome, quantity) =>
    request('/prediction/buy', {
      method: 'POST',
      body: JSON.stringify({ marketId, outcome, quantity }),
    }),

  // Sell shares
  sellShares: (marketId, outcome, quantity) =>
    request('/prediction/sell', {
      method: 'POST',
      body: JSON.stringify({ marketId, outcome, quantity }),
    }),
};

export const authApi = {
  // Register with username + password + walletAddress (optional)
  register: (data) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  // Login with username + password
  login: (username, password) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  }),

  logout: () => request('/auth/logout', {
    method: 'GET',
  }),

  // Wallet login: send signed message and address
  walletLogin: (address, signature, message) => request('/auth/wallet', {
    method: 'POST',
    body: JSON.stringify({ address, signature, message }),
  }),
};