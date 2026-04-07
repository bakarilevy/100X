import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PredictionMarketDetails } from '@/components/prediction/PredictionMarketDetails';
import { useParams } from 'react-router-dom';

export default function MarketDetailPage() {
  const {id} = useParams();
  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api.get(`/prediction/market/${id}`)
      .then(data => {
        setMarket(data.market);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div>Loading...</div>;
  if (!market) return <div>Market not found</div>;

  return <PredictionMarketDetails market={market} />;
}