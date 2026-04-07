import { useState, useEffect } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';
import { xLendABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { Button, Input, Label } from 'reend-components';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;

export function TransferForm({ loanId, onSuccess }) {
  const [newRate, setNewRate] = useState('');
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);

  const rateParsed = newRate ? parseUnits(newRate, 18) : 0n;

  const { writeContract: transfer, data: hash, isPending, error } = useWriteContract();
  const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleTransfer = () => {
    transfer({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'transfer',
      args: [BigInt(loanId), rateParsed],
    });
  };

  useEffect(() => {
    if (isSuccess) onSuccess?.();
  }, [isSuccess, onSuccess]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleTransfer();
      }}
      className="space-y-4 border-t border-gray-800 pt-4 mt-4"
    >
      <h4 className="font-semibold text-white">Transfer Loan (Auction Bid)</h4>
      <div className="space-y-2">
        <Label htmlFor="newRate" className="text-sm font-medium text-gray-300">
          New Interest Rate (as multiplier, e.g. 1.02)
        </Label>
        <Input
          id="newRate"
          type="number"
          step="0.01"
          min="1.0"
          value={newRate}
          onChange={(e) => setNewRate(e.target.value)}
          placeholder="1.05"
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        />
        <p className="text-xs text-gray-400">
          Rate must be ≤ current auction rate (decreasing over time).
        </p>
      </div>
      {error && (
        <p className="text-red-400 text-xs">{error.message}</p>
      )}
      {isSuccess && (
        <div className="p-4 bg-green-900/20 border border-green-800 rounded-lg">
          <p className="text-green-300 text-sm">Loan transferred successfully!</p>
        </div>
      )}
      <Button
        type="submit"
        disabled={!newRate || isPending || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isPending || isLoading ? 'Transferring...' : 'Bid & Transfer'}
      </Button>
    </form>
  );
}