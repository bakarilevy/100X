import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { subscribeToTopic, unsubscribeFromTopic } from '@/lib/websocket';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';
import MarketChart from './MarketChart';
import MarketDetailCard from './MarketDetailCard';
import { formatPercentage } from '@/lib/utils';
import MarketCommentList from './MarketCommentList';
import { ArrowLeft, Trophy, Calendar, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Badge = ({ children, variant = 'default' }) => {
  const variantStyles = {
    success: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    default: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantStyles[variant]}`}>
      {children}
    </span>
  );
};

export function PredictionMarketDetails({ market }) {
  const navigate = useNavigate();
  const { marketPrices, setMarketPrice } = useStore();

  const prices = marketPrices[market.id] || { yes: '0.5', no: '0.5' };

  const fetchPrices = useCallback(async () => {
    try {
      const data = await api.get(`/prediction/market/prices/${market.id}`);
      if (data.success && data.prices) {
        setMarketPrice(market.id, data.prices);
      }
    } catch (err) {
      console.error('Failed to fetch market prices:', err);
    }
  }, [market.id, setMarketPrice]);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 30000);
    return () => clearInterval(interval);
  }, [fetchPrices]);

  // WebSocket subscription for real‑time price updates
  useEffect(() => {
    if (!market.id) return;
    const priceTopic = `market:${market.id}:prices`;
    subscribeToTopic(priceTopic);
    return () => {
      unsubscribeFromTopic(priceTopic);
    };
  }, [market.id]);

  const isResolved = !!market.resolvedAt;

  return (
    <div className="space-y-6">
      {/* Back button with icon */}
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-2 -ml-2 flex items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft size={16} />
        Back to markets
      </Button>

      {/* Main market card */}
      <Card className="overflow-hidden border-0 shadow-lg">
        <CardHeader className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl font-bold">{market.title}</CardTitle>
            {isResolved && (
              <Badge variant="success" className="flex items-center gap-1">
                <Trophy size={14} />
                Resolved
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardBody className="space-y-6">
          {market.description && (
            <p className="text-muted-foreground text-base leading-relaxed">{market.description}</p>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {/* Probability Chart */}
            <Card className="border border-gray-200 dark:border-gray-700 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  Chance: {formatPercentage(prices.yes)}
                </CardTitle>
              </CardHeader>
              <CardBody>
                <MarketChart marketId={market.id} />
              </CardBody>
            </Card>

            {/* Market Details + Trade Form */}
            <MarketDetailCard market={market} prices={prices} />
          </div>

          {isResolved && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6 mt-4">
              <h4 className="flex items-center gap-2 font-semibold text-lg mb-3">
                <Calendar size={18} className="text-gray-500" />
                Resolution Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-800/30 rounded-lg p-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Resolved at</p>
                  <p className="text-base font-medium">{new Date(market.resolvedAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Winning outcome</p>
                  <div className="mt-1">
                    <Badge variant="success" className="text-base px-3 py-1">
                      {market.resolvedOutcome}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Comments section */}
      <Card className="border-0 shadow-lg">
        <CardHeader className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <CardTitle className="flex items-center gap-2 text-xl">
            <span>💬</span> Comments
          </CardTitle>
        </CardHeader>
        <CardBody>
          <MarketCommentList marketId={market.id} />
        </CardBody>
      </Card>
    </div>
  );
}