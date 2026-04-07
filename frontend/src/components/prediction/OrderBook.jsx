import React, { useEffect } from 'react';
import { useStore } from '@/store';
import { on } from '@/lib/eventBus';
import { Card, CardBody, CardHeader, CardTitle } from 'reend-components';
import { formatPrice, formatQuantity } from '@/lib/utils';

export default function OrderBook({ marketId }) {
  const orderBook = useStore(state => state.marketOrderBook[marketId]) || { bids: [], asks: [] };
  const setMarketOrderBook = useStore(state => state.setMarketOrderBook);

  // Listen for real‑time updates
  useEffect(() => {
    const handleUpdate = (msg) => {
      if (msg.marketId === marketId) {
        setMarketOrderBook(marketId, msg.orderBook);
      }
    };
    const unsubscribe = on('orderBookUpdate', handleUpdate);
    return () => unsubscribe();
  }, [marketId, setMarketOrderBook]);

  const bids = orderBook.bids || [];
  const asks = orderBook.asks || [];

  const maxQuantity = [...bids, ...asks].reduce(
    (max, item) => Math.max(max, parseFloat(item.quantity)),
    0
  );

  const getBarWidth = (quantity) => (maxQuantity ? (quantity / maxQuantity) * 100 : 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order Book</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="grid grid-cols-2 gap-4 text-sm">
          {/* Bids */}
          <div>
            <div className="flex justify-between font-semibold mb-2 text-green-600">
              <span>Bid (YES)</span>
              <span>Qty</span>
            </div>
            {bids.length === 0 ? (
              <p className="text-muted-foreground">No bids</p>
            ) : (
              bids.map((bid, idx) => (
                <div key={idx} className="flex items-center justify-between mb-1 relative">
                  <span className="z-10">{formatPrice(bid.price)}¢</span>
                  <span className="z-10">{formatQuantity(bid.quantity)}</span>
                  <div
                    className="absolute right-0 top-0 h-full bg-green-100 opacity-30"
                    style={{ width: `${getBarWidth(parseFloat(bid.quantity))}%` }}
                  />
                </div>
              ))
            )}
          </div>
          {/* Asks */}
          <div>
            <div className="flex justify-between font-semibold mb-2 text-red-600">
              <span>Ask (NO)</span>
              <span>Qty</span>
            </div>
            {asks.length === 0 ? (
              <p className="text-muted-foreground">No asks</p>
            ) : (
              asks.map((ask, idx) => (
                <div key={idx} className="flex items-center justify-between mb-1 relative">
                  <span className="z-10">{formatPrice(ask.price)}¢</span>
                  <span className="z-10">{formatQuantity(ask.quantity)}</span>
                  <div
                    className="absolute right-0 top-0 h-full bg-red-100 opacity-30"
                    style={{ width: `${getBarWidth(parseFloat(ask.quantity))}%` }}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
