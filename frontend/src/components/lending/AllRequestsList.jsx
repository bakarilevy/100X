import { useState } from 'react';
import { useXLendData } from '@/hooks/useXLendData';
import { OfferForm } from './OfferForm';
import { ENV } from '@/lib/env';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';

const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;

export function AllRequestsList() {
  const { allActiveRequests } = useXLendData();
  const [selectedRequest, setSelectedRequest] = useState(null);

  const tokenSymbol = (addr) => {
    if (addr === PAXG_ADDRESS) return 'PAXG';
    if (addr === XAUT_ADDRESS) return 'XAUt';
    return 'Unknown';
  };

  if (!allActiveRequests?.length) {
    return (
      <p className="text-gray-400 text-center py-8">
        No open loan requests available.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {allActiveRequests.map((req) => (
        <Card
          key={req.id}
          className="border border-gray-800 bg-black shadow-sm hover:shadow-md transition-shadow"
        >
          <CardHeader className="border-b border-gray-800 pb-3">
            <CardTitle className="text-white">
              Request #{req.id}
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-2 pt-3">
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Borrower:</span>{' '}
              {req.borrower.slice(0, 6)}...{req.borrower.slice(-4)}
            </p>
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Collateral:</span>{' '}
              {tokenSymbol(req.collateralToken)} ({req.collateralAmount})
            </p>
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Minimum Duration:</span>{' '}
              {req.minimumDuration} seconds
            </p>
            <Button
              size="sm"
              onClick={() => setSelectedRequest(req.id)}
              className="mt-2 bg-gray-800 text-white hover:bg-gray-700 transition-colors"
            >
              Make Offer
            </Button>
            {selectedRequest === req.id && (
              <div className="mt-4 border-t border-gray-800 pt-4">
                <OfferForm
                  requestId={req.id}
                  collateralToken={req.collateralToken}
                  onSuccess={() => setSelectedRequest(null)}
                />
              </div>
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}