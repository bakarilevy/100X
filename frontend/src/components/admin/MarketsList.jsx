import React from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Button,
} from 'reend-components';
import { normalizeDate } from '@/lib/utils';

export default function MarketsList({ markets, onResolve, title }) {
  if (!markets || markets.length === 0) {
    return (
      <Card className="border border-gray-800 bg-black shadow-sm">
        <CardHeader className="border-b border-gray-800 pb-3">
          <CardTitle className="text-white">{title || 'Markets'}</CardTitle>
        </CardHeader>
        <CardBody className="pt-3">
          <p className="text-gray-400 text-center py-4">No markets to display</p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="border border-gray-800 bg-black shadow-sm">
      <CardHeader className="border-b border-gray-800 pb-3">
        <CardTitle className="text-white">{title || 'Markets'}</CardTitle>
      </CardHeader>
      <CardBody className="pt-3">
        <div className="space-y-4">
          {markets.map(market => {
            const isExpired = new Date(market.expiresAt) < new Date();
            return (
              <div
                key={market.id}
                className="border border-gray-700 rounded-lg p-4 bg-gray-900"
              >
                <h3 className="font-semibold text-white">{market.title}</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Expires: {normalizeDate(market.expiresAt)}
                </p>
                <p className="text-sm text-gray-300 mt-1">
                  YES: {market.currentYesQuantity} / NO: {market.currentNoQuantity}
                </p>
                {isExpired && (
                  <div className="mt-3 flex space-x-2">
                    <Button
                      size="sm"
                      onClick={() => onResolve(market.id, 'YES')}
                      className="bg-gray-800 text-white hover:bg-gray-700 transition-colors"
                    >
                      Resolve YES
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onResolve(market.id, 'NO')}
                      className="border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors"
                    >
                      Resolve NO
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}