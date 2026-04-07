import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { api } from '@/lib/api';
import { on } from '@/lib/eventBus';
import { subscribeToTopic, unsubscribeFromTopic } from '@/lib/websocket';
import { Button } from 'reend-components';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const MAX_POINTS = 1000;

const RANGES = {
  '5m': 5 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
  'all': Infinity,
};

export default function MarketChart({ marketId }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState('all');

  // Fetch initial history
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await api.get(`/prediction/market/${marketId}/history?limit=${MAX_POINTS}`);
        const points = res.history.map(point => ({
          timestamp: new Date(point.timestamp),
          yesPrice: parseFloat(point.yesPrice),
          noPrice: parseFloat(point.noPrice),
        }));
        points.sort((a, b) => a.timestamp - b.timestamp);
        setHistory(points);
      } catch (err) {
        console.error('Failed to fetch price history:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [marketId]);

  // Subscribe to real‑time updates
  useEffect(() => {
    if (!marketId) return;

    subscribeToTopic(`market:${marketId}:prices`);

    const handlePriceUpdate = (msg) => {
      if (msg.marketId !== marketId) return;
      setHistory(prev => {
        const newPoint = {
          timestamp: new Date(),
          yesPrice: parseFloat(msg.prices.yes),
          noPrice: parseFloat(msg.prices.no),
        };
        const last = prev[prev.length - 1];
        if (last && last.yesPrice === newPoint.yesPrice && last.noPrice === newPoint.noPrice) {
          return prev;
        }
        const updated = [...prev, newPoint];
        return updated.length > MAX_POINTS ? updated.slice(-MAX_POINTS) : updated;
      });
    };

    const unsubscribe = on('priceUpdate', handlePriceUpdate);

    return () => {
      unsubscribeFromTopic(`market:${marketId}:prices`);
      unsubscribe();
    };
  }, [marketId]);

  // Filter history based on selected range, anchored to the latest point
  const filteredHistory = useMemo(() => {
    if (!history.length) return [];

    const latestTimestamp = history[history.length - 1].timestamp.getTime();
    const rangeMs = RANGES[selectedRange];

    if (rangeMs === Infinity) return history;

    const cutoff = latestTimestamp - rangeMs;
    let filtered = history.filter(point => point.timestamp.getTime() >= cutoff);

    // If no points in the range, at least show the latest point
    if (filtered.length === 0 && history.length > 0) {
      filtered = [history[history.length - 1]];
    }

    // If we end up with exactly one point, duplicate it to create a flat line
    if (filtered.length === 1) {
      const onlyPoint = filtered[0];
      const earlierPoint = {
        ...onlyPoint,
        timestamp: new Date(onlyPoint.timestamp.getTime() - 1), // 1ms earlier
      };
      // Return both points sorted
      return [earlierPoint, onlyPoint].sort((a, b) => a.timestamp - b.timestamp);
    }

    return filtered;
  }, [history, selectedRange]);

  // Prepare chart data
  const chartData = useMemo(() => {
    if (filteredHistory.length === 0) return null;

    const labels = filteredHistory.map(point => point.timestamp.toLocaleTimeString());
    const yesData = filteredHistory.map(point => point.yesPrice);

    return {
      labels,
      datasets: [
        {
          label: 'YES Probability',
          data: yesData,
          borderColor: 'rgb(34, 197, 94)', // green-500
          backgroundColor: 'rgba(34, 197, 94, 0.1)',
          tension: 0.2,
          fill: true,
          pointRadius: 2,
          pointHoverRadius: 5,
        },
      ],
    };
  }, [filteredHistory]);

  // Chart options – now with light colors for dark background
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        min: 0,
        max: 1,
        grid: { color: 'rgba(255, 255, 255, 0.1)' },
        title: { 
          display: true, 
          text: 'Probability',
          color: '#fff'
        },
        ticks: {
          callback: (value) => `${(value * 100).toFixed(0)}%`,
          stepSize: 0.25,
          color: '#fff',
        },
      },
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.1)' },
        ticks: { 
          maxRotation: 45, 
          minRotation: 45,
          color: '#fff'
        },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        titleColor: '#f3f4f6',
        bodyColor: '#d1d5db',
        borderColor: '#374151',
        borderWidth: 1,
        callbacks: {
          label: (context) => {
            const value = context.raw;
            return `YES: ${(value * 100).toFixed(2)}%`;
          },
        },
      },
    },
  };

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center rounded-xl">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-4 border-gray-300 border-t-green-500 rounded-full animate-spin dark:border-gray-600 dark:border-t-green-400"></div>
          <p className="text-sm text-gray-500 dark:text-white">Loading chart...</p>
        </div>
      </div>
    );
  }

  // No data state
  if (!chartData) {
    return (
      <div className="h-64 flex items-center justify-center rounded-xl">
        <p className="text-sm text-gray-500 dark:text-white">No price history available</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl p-4 shadow-sm">
      {/* Range Selector */}
      <div className="flex justify-end space-x-1 mb-4">
        {Object.keys(RANGES).map(key => (
          <Button
            key={key}
            onClick={() => setSelectedRange(key)}
            variant={selectedRange === key ? 'default' : 'outline'}
            size="sm"
            className={`px-3 py-1 text-xs ${
              selectedRange === key
                ? 'bg-green-600 text-white border-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700'
                : ''
            }`}
          >
            {key.toUpperCase()}
          </Button>
        ))}
      </div>

      {/* Chart container */}
      <div className="h-64 w-full">
        <Line data={chartData} options={options} />
      </div>
    </div>
  );
}