import { useState, useEffect } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { xLendABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { Button } from 'reend-components';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;

export function CallButton({ loanId, onSuccess }) {
  const { writeContract: call, data: hash, isPending, error } = useWriteContract();
  const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleCall = () => {
    call({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'call',
      args: [BigInt(loanId)],
    });
  };

  useEffect(() => {
    if (isSuccess) onSuccess?.();
  }, [isSuccess, onSuccess]);

  return (
    <div className="space-y-2">
      <Button
        size="sm"
        onClick={handleCall}
        disabled={isPending || isLoading}
        className="bg-red-700 hover:bg-red-600 text-white transition-colors"
      >
        {isPending || isLoading ? 'Calling...' : 'Call Loan'}
      </Button>
      {error && (
        <p className="text-red-600 text-xs">{error.message}</p>
      )}
      {isSuccess && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-800 text-sm">Loan called. Auction started.</p>
        </div>
      )}
    </div>
  );
}