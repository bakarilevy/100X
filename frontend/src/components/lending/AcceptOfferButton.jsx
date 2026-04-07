import { useState, useEffect } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';
import { Button } from 'reend-components';
import { xLendABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;
const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;

export function AcceptOfferButton({ offerId, lender, loanAmount, onSuccess }) {
  const [checkingAllowance, setCheckingAllowance] = useState(true);
  const [allowanceOk, setAllowanceOk] = useState(false);

  const formattedLoanAmount = parseUnits(loanAmount, 18);
  const formattedOfferId = BigInt(offerId);

  const { data: allowance } = useReadContract({
    address: XUSD_ADDRESS,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [lender, XLEND_ADDRESS],
    query: {
      enabled: Boolean(lender),
    },
  });

  useEffect(() => {
    if (allowance !== undefined && formattedLoanAmount) {
      try {
        setAllowanceOk(allowance >= formattedLoanAmount);
      } catch (e) {
        console.error('Error in allowance check: ', e);
        setAllowanceOk(false);
      } finally {
        setCheckingAllowance(false);
      }
    }
  }, [allowance, formattedLoanAmount]);

  const { writeContract: accept, data: hash, isPending, error } = useWriteContract();
  const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleAccept = async () => {
    accept({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'accept',
      args: [formattedOfferId],
    });
  };

  useEffect(() => {
    if (isSuccess) {
      onSuccess?.();
    }
  }, [isSuccess, onSuccess]);

  if (checkingAllowance) {
    return (
      <Button size="sm" disabled className="opacity-50 cursor-not-allowed">
        Checking...
      </Button>
    );
  }

  if (!allowanceOk) {
    return (
      <div className="space-y-2">
        <p className="text-red-600 text-xs">
          Lender has insufficient xUSD allowance.
        </p>
        <Button size="sm" disabled className="opacity-50 cursor-not-allowed">
          Accept Offer
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        size="sm"
        onClick={handleAccept}
        disabled={isPending || isLoading}
        className="bg-gray-800 text-white hover:bg-gray-700 transition-colors"
      >
        {isPending || isLoading ? 'Accepting...' : 'Accept Offer'}
      </Button>
      {error && (
        <p className="text-red-600 text-xs">{error.message}</p>
      )}
      {isSuccess && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-800 text-sm">Loan created successfully!</p>
        </div>
      )}
    </div>
  );
}