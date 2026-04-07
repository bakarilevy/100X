import { persist } from 'zustand/middleware';

export const createPredictionSlice = (set, get) => ({
  markets: [],
  selectedMarket: null,
  marketPrices: {}, // keyed by marketId: { yes: string, no: string }
  userPositions: [],
  marketOrderBook: {}, // keyed by marketId: { bids, asks }

  setMarketOrderBook: (marketId, orderBook) =>
    set((state) => ({
      marketOrderBook: {
        ...state.marketOrderBook,
        [marketId]: orderBook,
      },
    })),
  setMarkets: (markets) => set({ markets }),
  setSelectedMarket: (market) => set({ selectedMarket: market }),
  setMarketPrice: (marketId, prices) =>
    set((state) => {
      state.marketPrices[marketId] = prices;
    }),
  setUserPositions: (positions) => set({ userPositions: positions }),

  updateUserPosition: (marketId, position) =>
    set((state) => {
      const idx = state.userPositions.findIndex(p => p.marketId === marketId);
      if (idx >= 0) {
        state.userPositions[idx] = { ...state.userPositions[idx], ...position };
      } else {
        state.userPositions.push({ marketId, ...position });
      }
    }),
});