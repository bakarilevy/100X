import React, { useState } from 'react';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { Button, Input, Label } from 'reend-components';
import { formatPrice, formatToCurrency } from '@/lib/utils';

export default function TradeForm({ marketId, prices }) {
  const { isAuthenticated } = useStore();
  const [outcome, setOutcome] = useState('YES');
  const [quantity, setQuantity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { userPositions, updateUserPosition } = useStore();
  
  const userPos = userPositions?.find(p => p.marketId === marketId) || {
    yesShares: '0',
    noShares: '0',
    claimed: false,
  };

  const currentShares = outcome === 'YES' ? userPos.yesShares : userPos.noShares;

  const estimate =
    quantity && !isNaN(parseFloat(quantity))
      ? parseFloat(quantity) * parseFloat(prices[outcome.toLowerCase()])
      : 0;

  const handleBuy = async () => {
    if (!isAuthenticated) {
      setError('Please connect your wallet first');
      return;
    }
    if (!quantity || parseFloat(quantity) <= 0) {
      setError('Please enter a valid quantity');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/prediction/market/buy', {
        marketId,
        outcome,
        quantity,
      });
      const { newYesShares, newNoShares } = response.transaction;
      updateUserPosition(marketId, { yesShares: newYesShares, noShares: newNoShares });
      setQuantity('');
    } catch (err) {
      setError(err.message || 'Transaction failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSell = async () => {
    if (!isAuthenticated) {
      setError('Please connect your wallet first');
      return;
    }
    if (!quantity || parseFloat(quantity) <= 0) {
      setError('Please enter a valid quantity');
      return;
    }
    const currentSharesNum = parseFloat(currentShares);
    if (currentSharesNum < parseFloat(quantity)) {
      setError(`Insufficient ${outcome} shares`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/prediction/market/sell', {
        marketId,
        outcome,
        quantity,
      });
      setQuantity('');
    } catch (err) {
      setError(err.message || 'Transaction failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 mt-4">
      {/* Outcome selection - Cards with integrated shares */}
      <div className="grid grid-cols-2 gap-3">
        {/* YES Card */}
        <div
          onClick={() => setOutcome('YES')}
          className={`
            p-4 rounded-xl border-2 cursor-pointer transition-all
            ${outcome === 'YES'
              ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
              : 'border-gray-200 dark:border-gray-700 hover:border-green-200 dark:hover:border-green-800'
            }
          `}
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold text-green-600 dark:text-green-400">YES</span>
            <span className="text-lg font-medium text-green-400">{formatPrice(prices.yes)}¢</span>
          </div>
          {isAuthenticated && (
            <div className="mt-2 text-md text-green-600/70 dark:text-green-400/70">
              Your shares: {Number(userPos.yesShares)}
            </div>
          )}
        </div>

        {/* NO Card */}
        <div
          onClick={() => setOutcome('NO')}
          className={`
            p-4 rounded-xl border-2 cursor-pointer transition-all
            ${outcome === 'NO'
              ? 'border-red-500 bg-red-50 dark:bg-red-900/20'
              : 'border-gray-200 dark:border-gray-700 hover:border-red-200 dark:hover:border-red-800'
            }
          `}
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold text-red-600 dark:text-red-400">NO</span>
            <span className="text-lg font-medium text-red-400">{formatPrice(prices.no)}¢</span>
          </div>
          {isAuthenticated && (
            <div className="mt-2 text-md text-red-600/70 dark:text-red-400/70">
              Your shares: {Number(userPos.noShares)}
            </div>
          )}
        </div>
      </div>

      {/* Quantity input */}
      <div>
        <Label htmlFor="quantity">Quantity</Label>
        <Input
          id="quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Enter amount"
          className="mt-1"
        />
      </div>

      {/* Estimate */}
      {quantity && parseFloat(quantity) > 0 && (
        <div className="p-3 bg-gray-800/30 text-sm">
          <span className="font-medium">
            Estimated {outcome === 'YES' ? 'cost' : 'credit'}:
          </span>{' '}
          <span className="text-lg font-bold text-foreground">
            {formatToCurrency(estimate)} xUSD
          </span>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-red-800 bg-red-100 rounded-lg dark:bg-red-900/30 dark:text-red-200">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">...</svg>
          {error}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex space-x-2">
        <Button onClick={handleBuy} disabled={loading || !isAuthenticated} className="flex-1">
          {loading ? 'Processing...' : `Buy ${outcome}`}
        </Button>
        <Button
          variant="outline"
          onClick={handleSell}
          disabled={loading || !isAuthenticated || parseFloat(quantity) <= 0}
          className="flex-1"
        >
          {loading ? 'Processing...' : `Sell ${outcome}`}
        </Button>
      </div>
    </div>
  );
}