import { useState, useEffect } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { xLendABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { Button } from 'reend-components';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;

export function ReclaimButton({ loanId, onSuccess }) {
  const { writeContract: reclaim, data: hash, isPending, error } = useWriteContract();
  const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleReclaim = () => {
    reclaim({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'reclaim',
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
        onClick={handleReclaim}
        disabled={isPending || isLoading}
        className="bg-gray-800 text-white hover:bg-gray-700 transition-colors"
      >
        {isPending || isLoading ? 'Reclaiming...' : 'Reclaim Collateral'}
      </Button>
      {error && (
        <p className="text-red-600 text-xs">{error.message}</p>
      )}
      {isSuccess && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-800 text-sm">Collateral reclaimed!</p>
        </div>
      )}
    </div>
  );
}