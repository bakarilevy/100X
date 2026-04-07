import React, { useEffect } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/store';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';

export function PredictionPositions() {

  const { userPositions, setUserPositions } = useStore();

  useEffect(() => {
    Promise.all([
      api.get('/prediction/markets'),
      api.get('/prediction/positions')
    ]).then(([marketsData, positionsData]) => {

      const { positions } = positionsData;
      const { markets } = marketsData;

      const enriched = positions.map(pos => ({
        ...pos,
        marketTitle: markets.find(m => m.id === pos.marketId)?.title || 'Unknown',
        marketResolved: markets.find(m => m.id === pos.marketId)?.resolvedAt !== null,
        winningShares: pos[markets.find(m => m.id === pos.marketId)?.resolvedOutcome === 'YES' ? 'yesShares' : 'noShares'] || 0,
      }));
      setUserPositions(enriched);
    });
  }, []);

  return (
    <div className="space-y-4">
      {userPositions.map(pos => (
        <Card key={pos.marketId}>
          <CardHeader>
            <CardTitle>{pos.marketTitle}</CardTitle>
          </CardHeader>
          <CardBody>
            <p>YES: {pos.yesShares}</p>
            <p>NO: {pos.noShares}</p>
            {pos.claimed && <p>Claimed</p>}
            {pos.marketResolved && !pos.claimed && pos.winningShares > 0 && (
              <Button>Claim Winnings</Button>
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}