'use client';

import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';
import { xUSDABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { useCDPData } from '@/hooks/useCDPData';
import { Button, Input, Label } from 'reend-components';

const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;

export function TransferForm() {
  const { isConnected } = useAccount();
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [isPending, setIsPending] = useState(false);

  const { raw, refetchXusd } = useCDPData();
  const xusdBalance = raw?.xusdBalance ? formatUnits(raw.xusdBalance, 18) : '0';

  // Transfer
  const { writeContract: transfer, data: hash, isPending: isTransferring, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!recipient || !amount) return;

    const amountParsed = parseUnits(amount, 18);
    const balanceParsed = parseUnits(xusdBalance, 18);
    
    if (balanceParsed < amountParsed) {
      alert('Insufficient balance');
      return;
    }

    transfer({
      address: XUSD_ADDRESS,
      abi: xUSDABI,
      functionName: 'transfer',
      args: [recipient, amountParsed],
    });
  };

  // Refetch xUSD balance after successful transfer
  useEffect(() => {
    if (isSuccess) {
      refetchXusd();
      setRecipient('');
      setAmount('');
    }
  }, [isSuccess, refetchXusd]);

  const isLoading = isTransferring || isConfirming;

  if (!isConnected) {
    return (
      <div className="rounded-lg border border-gray-800 p-4 text-center">
        <p className="text-sm text-gray-300">
          Please connect your wallet to send xUSD.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Recipient Address */}
      <div className="space-y-2">
        <Label htmlFor="recipient" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Recipient Address
        </Label>
        <Input
          id="recipient"
          type="text"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          placeholder="0x...x0"
          required
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
      </div>

      {/* Amount */}
      <div className="space-y-2">
        <Label htmlFor="amount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Amount (xUSD)
        </Label>
        <Input
          id="amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.0"
          required
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
        {xusdBalance && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Balance: {xusdBalance} xUSD
          </p>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4">
          <p className="text-sm text-red-800 dark:text-red-300">{error.message}</p>
        </div>
      )}

      {/* Success Message */}
      {isSuccess && (
        <div className="rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4">
          <p className="text-sm text-green-800 dark:text-green-300">Transfer successful!</p>
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={!recipient || !amount || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? 'Sending...' : 'Send xUSD'}
      </Button>
    </form>
  );
}