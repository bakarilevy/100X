import { api } from '@/lib/api';
import React, { useState } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Textarea,
  Label,
  notify,
} from 'reend-components';

export default function CreateMarketForm() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    resolutionSource: '',
    expiresAt: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCreateMarket = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/prediction/market', formData);
      setFormData({
        title: '',
        description: '',
        category: '',
        resolutionSource: '',
        expiresAt: '',
      });
      notify.info('Market created successfully');
    } catch (err) {
      setError(err.message || 'Failed to create market');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border border-gray-800 bg-black shadow-sm">
      <CardHeader className="border-b border-gray-800 pb-3">
        <CardTitle className="text-white">Create New Prediction Market</CardTitle>
      </CardHeader>
      <CardBody className="pt-3">
        <form onSubmit={handleCreateMarket} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-medium text-gray-300">
              Title*
            </Label>
            <Input
              id="title"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              required
              className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-medium text-gray-300">
              Description
            </Label>
            <Textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              rows="3"
              className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category" className="text-sm font-medium text-gray-300">
                Category
              </Label>
              <Input
                id="category"
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                placeholder="e.g., crypto, politics"
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resolutionSource" className="text-sm font-medium text-gray-300">
                Resolution Source
              </Label>
              <Input
                id="resolutionSource"
                name="resolutionSource"
                value={formData.resolutionSource}
                onChange={handleInputChange}
                placeholder="e.g., CoinMarketCap"
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="expiresAt" className="text-sm font-medium text-gray-300">
                Expiry Date*
              </Label>
              <Input
                id="expiresAt"
                name="expiresAt"
                type="datetime-local"
                value={formData.expiresAt}
                onChange={handleInputChange}
                required
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
              />
            </div>
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Creating...' : 'Create Market'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}