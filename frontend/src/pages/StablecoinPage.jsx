import { useState } from 'react';
import { MintForm } from '@/components/stablecoin/MintForm';
import { BurnForm } from '@/components/stablecoin/BurnForm';
import { TransferForm } from '@/components/stablecoin/TransferForm';
import { CDPInfo } from '@/components/stablecoin/CDPInfo';
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from 'reend-components';

export default function StablecoinPage() {
  const [activeTab, setActiveTab] = useState('mint');

  const tabs = [
    { id: 'mint', label: 'Mint xUSD' },
    { id: 'burn', label: 'Burn xUSD' },
    { id: 'transfer', label: 'Transfer xUSD' },
  ];

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6 text-center">xUSD Stablecoin</h1>
      <CDPInfo />

      <div className="mt-6">
        <div className="grid w-full grid-cols-3 border-b border-gray-200">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                py-3 px-1 text-sm font-medium transition-colors
                ${activeTab === tab.id
                  ? 'border-b-2 border-gray-200 text-gray-100'
                  : 'border-b-2 border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-500'
                }
              `}
              role="tab"
              aria-selected={activeTab === tab.id}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {activeTab === 'mint' && (
            <Card>
              <CardHeader>
                <CardTitle>Mint xUSD</CardTitle>
                <CardDescription>Deposit collateral to mint xUSD</CardDescription>
              </CardHeader>
              <CardBody>
                <MintForm />
              </CardBody>
            </Card>
          )}

          {activeTab === 'burn' && (
            <Card>
              <CardHeader>
                <CardTitle>Burn xUSD</CardTitle>
                <CardDescription>Burn xUSD to redeem collateral</CardDescription>
              </CardHeader>
              <CardBody>
                <BurnForm />
              </CardBody>
            </Card>
          )}

          {activeTab === 'transfer' && (
            <Card>
              <CardHeader>
                <CardTitle>Transfer xUSD</CardTitle>
                <CardDescription>Send xUSD to any Ethereum address</CardDescription>
              </CardHeader>
              <CardBody>
                <TransferForm />
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}