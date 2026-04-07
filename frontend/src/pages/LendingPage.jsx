import { useState } from 'react';
import { RequestForm } from '@/components/lending/RequestForm';
import { UserRequestsList } from '@/components/lending/UserRequestsList';
import { AllRequestsList } from '@/components/lending/AllRequestsList';
import { LoansList } from '@/components/lending/LoansList';
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from 'reend-components';

export default function LendingPage() {
  const [activeTab, setActiveTab] = useState('browse');

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6 text-center">xLend P2P Lending</h1>
      
      {/* Tab navigation */}
      <div className="grid w-full grid-cols-4 gap-2 bg-muted p-1 rounded-lg mb-6">
        {['browse', 'request', 'my-requests', 'my-loans'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`
              px-3 py-2 text-sm font-medium rounded-md transition-colors
              ${activeTab === tab
                ? 'bg-background text-foreground shadow'
                : 'text-muted-foreground hover:text-foreground'
              }
            `}
          >
            {tab === 'browse' && 'Browse Requests'}
            {tab === 'request' && 'Create Request'}
            {tab === 'my-requests' && 'My Requests'}
            {tab === 'my-loans' && 'My Loans'}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="mt-4">
        {activeTab === 'browse' && (
          <Card>
            <CardHeader>
              <CardTitle>Open Loan Requests</CardTitle>
              <CardDescription>Browse requests from other users and make offers</CardDescription>
            </CardHeader>
            <CardBody>
              <AllRequestsList />
            </CardBody>
          </Card>
        )}

        {activeTab === 'request' && (
          <Card>
            <CardHeader>
              <CardTitle>Create Loan Request</CardTitle>
              <CardDescription>Deposit collateral and request a loan</CardDescription>
            </CardHeader>
            <CardBody>
              <RequestForm />
            </CardBody>
          </Card>
        )}

        {activeTab === 'my-requests' && (
          <Card>
            <CardHeader>
              <CardTitle>My Loan Requests</CardTitle>
              <CardDescription>View your requests and offers</CardDescription>
            </CardHeader>
            <CardBody>
              <UserRequestsList />
            </CardBody>
          </Card>
        )}

        {activeTab === 'my-loans' && (
          <Card>
            <CardHeader>
              <CardTitle>My Loans</CardTitle>
              <CardDescription>Active loans</CardDescription>
            </CardHeader>
            <CardBody>
              <LoansList />
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}