import React, { useEffect, useState } from 'react';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from 'reend-components';
import CollateralManagement from '@/components/admin/CollateralManagement';
import CreateMarketForm from '@/components/prediction/CreateMarketForm';
import MarketsList from '@/components/admin/MarketsList';
import { useNavigate } from 'react-router-dom';


export default function AdminPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useStore();
  const [activeTab, setActiveTab] = useState('create');
  const [activeMarkets, setActiveMarkets] = useState([]);
  const [expiringMarkets, setExpiringMarkets] = useState([]);
  const [collateralLoading, setCollateralLoading] = useState(false);
  const [collateralResult, setCollateralResult] = useState('');

  const [collateralForm, setCollateralForm] = useState({
    tokenAddress: '',
    priceFeedAddress: '',
  });

  useEffect(() => {
    if (activeTab === 'active') {
      fetchActiveMarkets();
    } else if (activeTab === 'expiring') {
      fetchExpiringMarkets();
    }
  }, [activeTab]);

  const fetchActiveMarkets = async () => {
    try {
      const res = await api.get('/prediction/markets/active');
      setActiveMarkets(res.markets);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchExpiringMarkets = async () => {
    try {
      const res = await api.get('/prediction/markets/expiring?days=7');
      setExpiringMarkets(res.markets);
    } catch (err) {
      console.error(err);
    }
  };

  const handleResolveMarket = async (marketId, outcome) => {
    if (!confirm(`Resolve market as ${outcome}?`)) return;
    try {
      await api.post(`/prediction/market/${marketId}/resolve`, { outcome });
      fetchActiveMarkets();
      fetchExpiringMarkets();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCollateralInputChange = (e) => {
    const { name, value } = e.target;
    setCollateralForm(prev => ({ ...prev, [name]: value }));
  };

  const handleAddCollateralCDP = async () => {
    if (!collateralForm.tokenAddress || !collateralForm.priceFeedAddress) {
      alert('Please enter token address and price feed address');
      return;
    }
    setCollateralLoading(true);
    setCollateralResult('');
    try {
      const res = await api.post('/evm/collateral/cdp/add', {
        tokenAddress: collateralForm.tokenAddress,
        priceFeedAddress: collateralForm.priceFeedAddress,
      });
      setCollateralResult(`Transaction sent: ${res.txHash}`);
    } catch (err) {
      setCollateralResult(`Error: ${err.message}`);
    } finally {
      setCollateralLoading(false);
    }
  };

  const handleRemoveCollateralCDP = async () => {
    if (!collateralForm.tokenAddress) {
      alert('Please enter token address');
      return;
    }
    setCollateralLoading(true);
    setCollateralResult('');
    try {
      const res = await api.post('/evm/collateral/cdp/remove', {
        tokenAddress: collateralForm.tokenAddress,
      });
      setCollateralResult(`Transaction sent: ${res.txHash}`);
    } catch (err) {
      setCollateralResult(`Error: ${err.message}`);
    } finally {
      setCollateralLoading(false);
    }
  };

  const handleAddCollateralXLend = async () => {
    if (!collateralForm.tokenAddress) {
      alert('Please enter token address');
      return;
    }
    setCollateralLoading(true);
    setCollateralResult('');
    try {
      const res = await api.post('/evm/collateral/xlend/add', {
        tokenAddress: collateralForm.tokenAddress,
      });
      setCollateralResult(`Transaction sent: ${res.txHash}`);
    } catch (err) {
      setCollateralResult(`Error: ${err.message}`);
    } finally {
      setCollateralLoading(false);
    }
  };

  const handleRemoveCollateralXLend = async () => {
    if (!collateralForm.tokenAddress) {
      alert('Please enter token address');
      return;
    }
    setCollateralLoading(true);
    setCollateralResult('');
    try {
      const res = await api.post('/evm/collateral/xlend/remove', {
        tokenAddress: collateralForm.tokenAddress,
      });
      setCollateralResult(`Transaction sent: ${res.txHash}`);
    } catch (err) {
      setCollateralResult(`Error: ${err.message}`);
    } finally {
      setCollateralLoading(false);
    }
  };

  if (!isAuthenticated || user?.role !== 'admin') {
    return <div className="container mx-auto py-8">Redirecting...</div>;
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      <h1 className="text-3xl font-bold mb-6 text-white">Admin Dashboard</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 p-1 bg-gray-800 rounded-lg mb-6">
          <TabsTrigger value="create">Create Market</TabsTrigger>
          <TabsTrigger value="active">Active Markets</TabsTrigger>
          <TabsTrigger value="expiring">Expiring Soon</TabsTrigger>
          <TabsTrigger value="collateral">Collateral Mgmt</TabsTrigger>
        </TabsList>

        <TabsContent value="create">
          <CreateMarketForm/>
        </TabsContent>

        <TabsContent value="active">
          <MarketsList
            markets={activeMarkets}
            onResolve={handleResolveMarket}
            title="Active Markets"
          />
        </TabsContent>

        <TabsContent value="expiring">
          <MarketsList
            markets={expiringMarkets}
            onResolve={handleResolveMarket}
            title="Markets Expiring in Next 7 Days"
          />
        </TabsContent>

        <TabsContent value="collateral">
          <CollateralManagement
            collateralForm={collateralForm}
            onInputChange={handleCollateralInputChange}
            onAddCDP={handleAddCollateralCDP}
            onRemoveCDP={handleRemoveCollateralCDP}
            onAddXLend={handleAddCollateralXLend}
            onRemoveXLend={handleRemoveCollateralXLend}
            loading={collateralLoading}
            result={collateralResult}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}