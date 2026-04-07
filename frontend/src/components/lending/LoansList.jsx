import { useState } from 'react';
import { useXLendData } from '@/hooks/useXLendData';
import { CallButton } from './CallButton';
import { RepayForm } from './RepayForm';
import { TransferForm } from './TransferForm';
import { ReclaimButton } from './ReclaimButton';
import { ENV } from '@/lib/env';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';

export function LoansList() {
  const { userLoansAsBorrower, userLoansAsLender, refetch } = useXLendData();
  const [activeTab, setActiveTab] = useState('borrower');
  const [expandedLoan, setExpandedLoan] = useState(null);

  const handleSuccess = () => {
    setExpandedLoan(null);
    refetch?.(); // if refetch is exposed from hook
  };

  const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
  const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;

  const tokenSymbol = (addr) => {
    if (addr === PAXG_ADDRESS) return 'PAXG';
    if (addr === XAUT_ADDRESS) return 'XAUt';
    return 'Unknown';
  };

  return (
    <div>
      {/* Custom Tabs */}
      <div className="border-b border-gray-800 mb-4">
        <nav className="-mb-px flex space-x-8">
          <Button
            onClick={() => setActiveTab('borrower')}
            className={`
              bg-transparent py-2 px-1 border-b-2 font-medium text-sm transition-colors
              ${
                activeTab === 'borrower'
                  ? 'border-gray-300 text-white'
                  : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-700'
              }
            `}
          >
            As Borrower
          </Button>
          <Button
            onClick={() => setActiveTab('lender')}
            className={`
              bg-transparent py-2 px-1 border-b-2 font-medium text-sm transition-colors
              ${
                activeTab === 'lender'
                  ? 'border-gray-300 text-white'
                  : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-700'
              }
            `}
          >
            As Lender
          </Button>
        </nav>
      </div>

      {/* Borrower tab content */}
      {activeTab === 'borrower' && (
        <div className="space-y-4">
          {userLoansAsBorrower?.length > 0 ? (
            userLoansAsBorrower.map((loan) => (
              <Card
                key={loan.id}
                className="border border-gray-800 bg-black shadow-sm hover:shadow-md transition-shadow"
              >
                <CardHeader className="border-b border-gray-800 pb-3">
                  <CardTitle className="text-white">
                    Loan #{loan.id}
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-2 pt-3">
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Lender:</span>{' '}
                    {loan.lender.slice(0, 6)}...{loan.lender.slice(-4)}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Collateral:</span>{' '}
                    {tokenSymbol(loan.collateralToken)} ({loan.collateralAmount})
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Loan Amount:</span>{' '}
                    {loan.loanAmount} xUSD
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Rate:</span> {loan.rate}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Start:</span>{' '}
                    {new Date(loan.startTime * 1000).toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Minimum Duration:</span>{' '}
                    {loan.minimumDuration} seconds
                  </p>
                  {loan.callTime > 0 && (
                    <p className="text-red-400 text-sm">
                      Called at: {new Date(loan.callTime * 1000).toLocaleString()}
                    </p>
                  )}

                  {loan.callTime === 0 && (
                    <Button
                      onClick={() => setExpandedLoan(loan.id)}
                      className="mt-2 px-3 py-1 text-sm bg-gray-800 text-white rounded hover:bg-gray-700 transition-colors"
                    >
                      Repay
                    </Button>
                  )}

                  {expandedLoan === loan.id && (
                    <div className="mt-4 border-t border-gray-800 pt-4">
                      <RepayForm
                        loanId={loan.id}
                        loanAmount={loan.loanAmount}
                        rate={loan.rate}
                        startTime={loan.startTime}
                        callTime={loan.callTime}
                        onSuccess={handleSuccess}
                      />
                    </div>
                  )}
                </CardBody>
              </Card>
            ))
          ) : (
            <p className="text-gray-400 text-center py-8">No loans as borrower.</p>
          )}
        </div>
      )}

      {/* Lender tab content */}
      {activeTab === 'lender' && (
        <div className="space-y-4">
          {userLoansAsLender?.length > 0 ? (
            userLoansAsLender.map((loan) => (
              <Card
                key={loan.id}
                className="border border-gray-800 bg-black shadow-sm hover:shadow-md transition-shadow"
              >
                <CardHeader className="border-b border-gray-800 pb-3">
                  <CardTitle className="text-white">
                    Loan #{loan.id}
                  </CardTitle>
                </CardHeader>
                <CardBody className="space-y-2 pt-3">
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Borrower:</span>{' '}
                    {loan.borrower.slice(0, 6)}...{loan.borrower.slice(-4)}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Collateral:</span>{' '}
                    {tokenSymbol(loan.collateralToken)} ({loan.collateralAmount})
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Loan Amount:</span>{' '}
                    {loan.loanAmount} xUSD
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Rate:</span> {loan.rate}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Start:</span>{' '}
                    {new Date(loan.startTime * 1000).toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="font-medium text-gray-200">Minimum Duration:</span>{' '}
                    {loan.minimumDuration} seconds
                  </p>
                  {loan.callTime > 0 && (
                    <>
                      <p className="text-red-400 text-sm">
                        Called at: {new Date(loan.callTime * 1000).toLocaleString()}
                      </p>
                      <div className="flex gap-2 mt-2">
                        <Button
                          onClick={() => setExpandedLoan(`transfer-${loan.id}`)}
                          className="px-3 py-1 text-sm bg-gray-800 text-white rounded hover:bg-gray-700 transition-colors"
                        >
                          Transfer (Bid)
                        </Button>
                        <ReclaimButton loanId={loan.id} onSuccess={handleSuccess} />
                      </div>
                    </>
                  )}

                  {loan.callTime === 0 && new Date().getTime() / 1000 > loan.startTime + loan.minimumDuration && (
                    <div className="mt-2">
                      <CallButton loanId={loan.id} onSuccess={handleSuccess} />
                    </div>
                  )}

                  {expandedLoan === `transfer-${loan.id}` && (
                    <div className="mt-4 border-t border-gray-800 pt-4">
                      <TransferForm loanId={loan.id} onSuccess={handleSuccess} />
                    </div>
                  )}
                </CardBody>
              </Card>
            ))
          ) : (
            <p className="text-gray-400 text-center py-8">No loans as lender.</p>
          )}
        </div>
      )}
    </div>
  );
}