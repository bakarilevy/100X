import { formatToCurrency, formatTransactionAmount, normalizeDate } from '@/lib/utils';
import React from 'react';
import { Card, CardHeader, CardTitle, CardBody } from 'reend-components';
import TradeForm from './TradeForm';
import { BarChart, Calendar, Link, Wallet, Lock } from 'lucide-react';
import { useStore } from '@/store';

const MarketDetailCard = ({ market, prices, userPos }) => {
  const { isAuthenticated, balance } = useStore();

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-xl">
          Market Details
        </CardTitle>
      </CardHeader>
      <CardBody className="space-y-6">
        {/* Market info grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Expires */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/30">
            <div className="text-gray-500 dark:text-gray-400">
              <Calendar size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Expires
              </p>
              <p className="text-base font-medium">{normalizeDate(market.expiresAt)}</p>
            </div>
          </div>

          {/* Total Volume */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/30">
            <div className="text-gray-500 dark:text-gray-400">
              <BarChart size={20} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Total Volume
              </p>
              <p className="text-base font-medium">{formatToCurrency(market.volume)} xUSD</p>
            </div>
          </div>

          {/* Resolution Source */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/30">
            <div className="text-gray-500 dark:text-gray-400">
              <Link size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Resolution Source
              </p>
              <p className="text-base font-medium truncate" title={market.resolutionSource}>
                {market.resolutionSource}
              </p>
            </div>
          </div>

          {/* Trading Balance */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/30">
            <div className="text-gray-500 dark:text-gray-400">
              {isAuthenticated ? <Wallet size={20} /> : <Lock size={20} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
                Trading Balance
              </p>
              {isAuthenticated ? (
                <p className="text-base font-medium truncate" title={`${balance} xUSD`}>
                  {formatTransactionAmount(balance)} xUSD
                </p>
              ) : (
                <p className="text-base font-medium text-gray-400 dark:text-gray-500">
                  Sign in to view
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200 dark:border-gray-700"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white dark:bg-gray-900 px-3 text-gray-500 dark:text-gray-400">
              Trade
            </span>
          </div>
        </div>

        {/* Trade form */}
        <TradeForm marketId={market.id} prices={prices} userPos={userPos} />
      </CardBody>
    </Card>
  );
};

export default MarketDetailCard;