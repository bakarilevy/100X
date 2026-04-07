import { DatabaseUtils } from '../models/database.js';
import { getPredictionMarketService } from '../services/prediction.market.js';


const predictionMarketService = await getPredictionMarketService();

// Admin Only
export const createMarket = async (req, res) => {
    try {
      const userId = req.userId;
      const { title, description, category, resolutionSource, expiresAt } = req.body;

      const marketData = {
          title,
          description,
          category,
          resolutionSource,
          expiresAt,
      }

      const market = await predictionMarketService.createMarket(marketData, userId);

      res.status(200).json({
        success: true,
        market: market,
      });

    } catch(error) {
    console.error(`Error in prediction.market.controller createMarket: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
    }
}

// Admin Only
export const resolveMarket = async (req, res) => {
  try {

    const {id} = req.params;
    const {outcome} = req.body;

    if (!outcome || !['YES', 'NO'].includes(outcome)) {
      return res.status(400).json({ success: false, error: 'Invalid outcome' });
    }

    const market = await predictionMarketService.resolveMarket(id, outcome);

    res.status(200).json({
      success: true,
      market: market,
    });

  } catch(error) {
    console.error(`Error in prediction.market.controller resolveMarket: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
}

// Admin Only
export const processPayouts = async (req, res) => {
  try {
    const { marketId, useOnChain=false } = req.body;

    const payout = await predictionMarketService.processPayouts(marketId, useOnChain);

    res.status(200).json({
      success: true,
      payout: payout,
    });

  } catch(error) {
    console.error(`Error in prediction.market.controller processPayouts: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
}

export const getMarkets = async (req, res) => {
  try {
    const { search = '', sort = 'createdAt', order = 'desc', page = 1, limit = 20 } = req.query;
    const { markets, total } = await DatabaseUtils.getMarketsPaginated({
      search,
      sort,
      order,
      page: parseInt(page),
      limit: parseInt(limit),
    });
    res.json({ success: true, markets, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (error) {
    console.error('Error in getMarkets:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getMarket = async (req, res) => {
    try {
      const {id} = req.params;
      const market = await predictionMarketService.getMarket(id);

      res.status(200).json({
        success: true,
        market: market,
      });

    } catch(error) {
      console.error(`Error in prediction.market.controller getMarket: ${error}`);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });
    }
}

export const getExpiringMarkets = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const markets = await DatabaseUtils.getExpiringMarkets(days);
    res.status(200).json({ success: true, markets });
  } catch (error) {
    console.error('Error in prediction.market.controller getExpiringMarkets:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getAllActiveMarkets = async (req, res) => {
  try {
    const markets = await DatabaseUtils.getActiveMarkets();
    res.status(200).json({ success: true, markets });
  } catch (error) {
    console.error('Error in getAllActiveMarkets:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getMarketsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const { limit, offset } = req.query;
    const markets = await DatabaseUtils.getMarketsByCategory(category, limit, offset);
    res.json({ success: true, markets });
  } catch (error) { 
      console.error(`Error in prediction.market.controller getMarketsByCategory: ${error}`);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });
   }
};

export const addComment = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const { content, parentId } = req.body;
    const comment = await DatabaseUtils.addComment(id, userId, content, parentId);
    res.json({ success: true, comment });
  } catch (error) { 
      console.error(`Error in prediction.market.controller addComment: ${error}`);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });
   }
};

export const getComments = async (req, res) => {
  try {
    const { id } = req.params;
    const { limit, offset } = req.query;
    const comments = await DatabaseUtils.getCommentsForMarket(id, limit, offset);
    res.json({ success: true, comments });
  } catch (error) { 
      console.error(`Error in prediction.market.controller getComments: ${error}`);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });
   }
};

export const getMarketPrices = async (req, res) => {
    try {
      const {id} = req.params;
      
      const prices = await predictionMarketService.getMarketPrices(id);

      res.status(200).json({
        success: true,
        prices: prices,
      });

    } catch(error) {
    console.error(`Error in prediction.market.controller getMarketPrices: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
    }
}

export const getMarketOrderBook = async (req, res) => {
  try {
    const { id } = req.params;
    const { levels = 5, spreadBps = 50, amountPerLevel = 100 } = req.query;
    const service = getPredictionMarketService();
    const orderBook = await service.getMarketOrderBook(
      id,
      parseInt(levels),
      parseInt(spreadBps),
      parseInt(amountPerLevel)
    );
    res.status(200).json({ success: true, orderBook });
  } catch (error) {
    console.error('Error in prediction.market.controller getMarketOrderBook:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getMarketPriceHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const { from, to, limit, order } = req.query;
    const history = await DatabaseUtils.getMarketPriceHistory(id, { from, to, limit, order });
    res.json({ success: true, history });
  } catch (error) {
    console.error(`Error in prediction.market.controller getMarketPriceHistory: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
};

export const buyShares = async (req, res) => {
    try {
      const userId = req.userId;
      const {marketId, outcome, quantity} = req.body;

      const transaction = await predictionMarketService.buyShares(userId, marketId, outcome, quantity);

      res.status(200).json({
        success: true,
        transaction: transaction,
      });


    } catch(error) {
    console.error(`Error in prediction.market.controller buyShares: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
    }
}

export const sellShares = async (req, res) => {
    try {
      const userId = req.userId;
      const {marketId, outcome, quantity} = req.body;

      const transaction = await predictionMarketService.sellShares(userId, marketId, outcome, quantity);

      res.status(200).json({
        success: true,
        transaction: transaction,
      });
    } catch(error) {
    console.error(`Error in prediction.market.controller sellShares: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
    }
}

export const claimWinnings = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const amount = await predictionMarketService.claimWinnings(userId, id);

    res.status(200).json({
      success: true,
      amount: amount,
    });

  } catch(error) {
    console.error(`Error in prediction.market.controller claimWinnings: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
}

export const getUserPositions = async (req, res) => {
  try {
    const userId = req.userId;

    const positions = await DatabaseUtils.getPredictionPositions(userId);

    res.status(200).json({
      success: true,
      positions: positions,
    });

  } catch(error) {
    console.error(`Error in prediction.market.controller claimWinnings: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
}