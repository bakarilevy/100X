import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { subscribeToTopic, unsubscribeFromTopic } from '@/lib/websocket';
import { Button, Card, CardHeader, CardTitle, CardBody, Input, Label } from 'reend-components';
import UserPosition from './UserPosition';

export function MarketDetail() {
  const { id } = useParams();
  const { selectedMarket, setSelectedMarket, marketPrices, userPositions, updateUserPosition } = useStore();
  const [outcome, setOutcome] = useState('YES');
  const [quantity, setQuantity] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (id) {
      subscribeToTopic(`market:${id}:prices`);
      subscribeToTopic(`market:${id}:trades`);
      return () => {
        unsubscribeFromTopic(`market:${id}:prices`);
        unsubscribeFromTopic(`market:${id}:trades`);
      };
    }
  }, [id]);

  useEffect(() => {
    // Fetch market details
    api.get(`/prediction/markets/${id}`)
      .then(data => setSelectedMarket(data))
      .catch(console.error);

    // Fetch user position for this market
    api.get('/prediction/positions')
      .then(positions => {
        const pos = positions.find(p => p.marketId === id);
        if (pos) updateUserPosition(id, pos);
      });
  }, [id]);

  const handleBuy = async () => {
    if (!quantity || parseFloat(quantity) <= 0) return;
    setLoading(true);
    try {
      const result = await api.post('/prediction/buy', {
        marketId: id,
        outcome,
        quantity,
      });
      updateUserPosition(id, { yesShares: result.newYesShares, noShares: result.newNoShares });
      // Refresh position
      const positions = await api.get('/prediction/positions');
      const pos = positions.find(p => p.marketId === id);
      updateUserPosition(id, pos);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSell = async () => {
    if (!quantity || parseFloat(quantity) <= 0) return;
    setLoading(true);
    try {
      const result = await api.post('/prediction/sell', {
        marketId: id,
        outcome,
        quantity,
      });
      // Refresh position
      const positions = await api.get('/prediction/positions');
      const pos = positions.find(p => p.marketId === id);
      updateUserPosition(id, pos);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!selectedMarket) return <div>Loading...</div>;

  const userPos = userPositions.find(p => p.marketId === id) || { yesShares: '0', noShares: '0' };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{selectedMarket.title}</CardTitle>
        </CardHeader>
        <CardBody>
          <p>{selectedMarket.description}</p>
          <p>Expires: {new Date(selectedMarket.expiresAt).toLocaleString()}</p>
          {selectedMarket.resolvedAt ? (
            <p className="font-bold">Resolved: {selectedMarket.resolvedOutcome}</p>
          ) : (
            <p>Status: Active</p>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Prices & Stats */}
        <Card>
          <CardHeader>
            <CardTitle>Market Prices</CardTitle>
          </CardHeader>
          <CardBody>
            <p>YES: {marketPrices.yes}</p>
            <p>NO: {marketPrices.no}</p>
          </CardBody>
        </Card>

        {/* User Position */}
          <UserPosition marketId={id}/>
      </div>

      {!selectedMarket.resolvedAt && (
        <Card>
          <CardHeader>
            <CardTitle>Trade</CardTitle>
          </CardHeader>
          <CardBody>
            {/* Outcome selection - replaced RadioGroup with plain HTML */}
            <div className="flex space-x-4">
              <Label className="flex items-center space-x-2 cursor-pointer">
                <Input
                  type="radio"
                  name="outcome"
                  value="YES"
                  checked={outcome === 'YES'}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <span>YES</span>
              </Label>
              <Label className="flex items-center space-x-2 cursor-pointer">
                <Input
                  type="radio"
                  name="outcome"
                  value="NO"
                  checked={outcome === 'NO'}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <span>NO</span>
              </Label>
            </div>

            <div className="mt-4">
              <Label htmlFor="quantity" className="block text-sm font-medium text-gray-700 mb-1">
                Quantity
              </Label>
              <Input
                id="quantity"
                type="number"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="0.0"
              />
            </div>

            <div className="flex space-x-2 mt-4">
              <Button onClick={handleBuy} disabled={loading}>
                Buy {outcome}
              </Button>
              <Button variant="outline" onClick={handleSell} disabled={loading}>
                Sell {outcome}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}