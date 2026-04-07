import React from 'react';
import { Card, CardBody, CardHeader, CardTitle } from 'reend-components';
import { Button } from 'reend-components';
import { formatToCurrency } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

export function MarketsList({ markets }) {
  const navigate = useNavigate();

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {markets?.map((market) => (
        <Card
          key={market.id}
          className="cursor-pointer border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
          onClick={() => navigate(`/markets/${market.id}`)}
        >
          <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
            <CardTitle className="text-black dark:text-white text-lg">{market.title}</CardTitle>
          </CardHeader>
          <CardBody className="pt-3 space-y-2">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Expires: {new Date(market.expiresAt).toLocaleDateString()}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Trading Volume: {formatToCurrency(market.volume)}
            </p>
            <Button
              variant="outline"
              className="w-full mt-2 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              View Market
            </Button>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}