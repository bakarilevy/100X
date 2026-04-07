import { Router } from "express";
import {
    createMarket,
    getMarket,
    getMarkets,
    getAllActiveMarkets,
    getExpiringMarkets,
    getMarketPrices,
    getMarketPriceHistory,
    buyShares,
    sellShares,
    resolveMarket,
    processPayouts,
    claimWinnings,
    getUserPositions,
    getMarketsByCategory,
    addComment,
    getComments,
    getMarketOrderBook,
} from "../controllers/prediction.market.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";


const router = Router();

router.post('/market', authenticate, createMarket);
router.get('/positions', authenticate, getUserPositions);
router.get('/market/:id', getMarket);
router.get('/markets', getMarkets);
router.get('/markets/:id/orderbook', getMarketOrderBook);
router.get('/markets/active', getAllActiveMarkets);
router.get('/markets/category/:category', getMarketsByCategory);
router.post('/market/:id/comments', authenticate, addComment);
router.get('/market/:id/comments', getComments);
router.get('/market/prices/:id', getMarketPrices);
router.get('/market/:id/history', getMarketPriceHistory);
router.post('/market/buy', authenticate, buyShares);
router.post('/market/sell', authenticate, sellShares);
router.post('/market/claim/:id', authenticate, claimWinnings);
router.get('/markets/expiring', getExpiringMarkets);
router.post('/market/:id/resolve', authenticate, authorize, resolveMarket);
router.post('/market/payout', authenticate, processPayouts);

export default router;