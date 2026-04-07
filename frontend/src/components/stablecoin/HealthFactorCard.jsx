import React from 'react';
import { formatHealthFactor } from '@/lib/utils';
import { Card, CardBody, CardHeader, CardTitle } from 'reend-components';

const HealthFactorCard = ({ healthFactor }) => {
  const MIN_HEALTH_FACTOR = 10n ** 18n; // 1e18 = 1.0

  const isHealthy = healthFactor && healthFactor >= MIN_HEALTH_FACTOR;
  const formattedHealthFactor = formatHealthFactor(healthFactor);

  return (
    <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm hover:shadow-md transition-shadow">
      <CardHeader className="pb-2 border-b border-gray-100 dark:border-gray-800">
        <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
          Your Health Factor
        </CardTitle>
      </CardHeader>
      <CardBody className="pt-3 space-y-1">
        <div
          className={`text-2xl font-bold ${
            isHealthy
              ? 'text-green-600 dark:text-green-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {formattedHealthFactor}
        </div>
        {healthFactor ? (
          <p className={isHealthy ? 'text-green-400' : 'text-red-400'}>
            {isHealthy ? 'Health Factor OK' : 'Unhealthy – liquidation risk'}
          </p>
        ) : (
          <p className="text-gray-400">Connect wallet to see health factor</p>
        )}
      </CardBody>
    </Card>
  );
};

export default HealthFactorCard;