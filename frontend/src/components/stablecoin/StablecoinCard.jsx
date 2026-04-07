import React from 'react'
import { Card, CardBody, CardHeader, CardTitle } from 'reend-components';

const StablecoinCard = ({balance, minted, totalSupply, totalColValue}) => {
  return (
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="pb-2 border-b border-gray-100 dark:border-gray-800">
          <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Current xUSD Balance
          </CardTitle>
        </CardHeader>
        <CardBody className="pt-3 space-y-1">
          <div className="text-2xl font-bold text-black dark:text-white">{balance || '0'}</div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Amount Minted: ${minted || '0'}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Total Supply: ${totalSupply || '0'}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Total Col. Value: ${totalColValue || '0'}
          </p>
        </CardBody>
      </Card>
  )
}

export default StablecoinCard