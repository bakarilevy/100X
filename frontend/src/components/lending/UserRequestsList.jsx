import { useState } from 'react';
import { useXLendData } from '@/hooks/useXLendData';
import { OfferForm } from './OfferForm';
import { ENV } from '@/lib/env';
import { AcceptOfferButton } from './AcceptOfferButton';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';

export function UserRequestsList() {
  const { userRequests, offersByRequest, refetchAll } = useXLendData();
  const [selectedRequest, setSelectedRequest] = useState(null);

  if (!userRequests?.length) {
    return (
      <p className="text-gray-400 text-center py-8">
        No loan requests found.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {userRequests.map((req) => (
        <Card
          key={req.id}
          className="border border-gray-800 bg-black shadow-sm hover:shadow-md transition-shadow"
        >
          <CardHeader className="border-b border-gray-800 pb-3">
            <CardTitle className="text-white">Request #{req.id}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-3 pt-3">
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Collateral:</span>{' '}
              {req.collateralToken === ENV.VITE_PAXG_ADDRESS ? 'PAXG' : 'XAUt'}
            </p>
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Collateral Amount:</span>{' '}
              {req.collateralAmount}
            </p>
            <p className="text-sm text-gray-300">
              <span className="font-medium text-gray-200">Minimum Duration:</span>{' '}
              {req.minimumDuration} seconds
            </p>
            <p className="text-sm font-medium text-gray-200 mt-2">Offers:</p>
            {offersByRequest[req.id]?.length > 0 ? (
              <div className="space-y-2">
                {offersByRequest[req.id].map((offer) => (
                  <div
                    key={offer.id}
                    className="border border-gray-700 rounded-lg p-3 bg-gray-900"
                  >
                    <p className="text-xs text-gray-300">
                      <span className="font-medium">Lender:</span> {offer.lender.slice(0, 6)}...
                      {offer.lender.slice(-4)}
                    </p>
                    <p className="text-xs text-gray-300">
                      <span className="font-medium">Loan Amount:</span> {offer.loanAmount} xUSD
                    </p>
                    <p className="text-xs text-gray-300">
                      <span className="font-medium">APR:</span> {offer.apr}%
                    </p>
                    <div className="mt-2">
                      <AcceptOfferButton
                        offerId={offer.id}
                        lender={offer.lender}
                        loanAmount={offer.loanAmount}
                        onSuccess={refetchAll}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400">No offers yet.</p>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedRequest(req.id)}
              className="mt-2 border border-gray-700 text-gray-300 hover:bg-gray-800"
            >
              Make Offer (as lender)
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