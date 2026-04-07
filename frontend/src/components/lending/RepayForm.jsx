import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { xLendABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { Button, Input, Label } from 'reend-components';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;
const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;
const PAYBACK_BUFFER = 60;

export function RepayForm({ loanId, loanAmount, rate, startTime, callTime, onSuccess }) {
  const { address } = useAccount();
  const [repayTimestamp, setRepayTimestamp] = useState('');
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);

  // Fetch loan details to get callTime if not provided via props
  const { data: loan } = useReadContract({
    address: XLEND_ADDRESS,
    abi: xLendABI,
    functionName: 'loans',
    args: [BigInt(loanId)],
    query: {
      enabled: Boolean(loanId),
    },
  });

  const loanCallTime = loan?.[6] ? Number(loan[6]) : 0;

  useEffect(() => {
    if (loanCallTime && loanCallTime > 0) {
      setRepayTimestamp(loanCallTime.toString());
    } else {
      setRepayTimestamp(Math.floor(Date.now() / 1000).toString());
    }
  }, [loanCallTime]);

  // Fetch amount owed based on selected timestamp
  const { data: owedAmount, refetch: refetchOwed } = useReadContract({
    address: XLEND_ADDRESS,
    abi: xLendABI,
    functionName: 'getAmountOwed',
    args: [BigInt(loanId), BigInt(repayTimestamp || '0')],
    query: {
      enabled: Boolean(repayTimestamp),
    },
  });

  const owedFormatted = owedAmount ? formatUnits(owedAmount, 18) : '0';

  // Check xUSD allowance
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: XUSD_ADDRESS,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [address, XLEND_ADDRESS],
    watch: true,
  });

  const approvalNeeded = allowance !== undefined && owedAmount && allowance < owedAmount;

  // Approve
  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { isLoading: isConfirmingApprove, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });

  // Repay
  const { writeContract: repay, data: repayHash, isPending: isRepaying } = useWriteContract();
  const { isLoading: isConfirmingRepay, isSuccess: isRepaySuccess } = useWaitForTransactionReceipt({ hash: repayHash });

  // After approval succeeds, trigger repay
  useEffect(() => {
    if (isApproveSuccess && isAwaitingApproval && owedAmount) {
      repay({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'repay',
        args: [BigInt(loanId), BigInt(repayTimestamp)],
      });
      setIsAwaitingApproval(false);
    }
  }, [isApproveSuccess, isAwaitingApproval, repayTimestamp, loanId, owedAmount, repay]);

  // After repay success, call onSuccess and reset
  useEffect(() => {
    if (isRepaySuccess && onSuccess) {
      onSuccess();
    }
  }, [isRepaySuccess, onSuccess]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!repayTimestamp) return;

    if (approvalNeeded) {
      setIsAwaitingApproval(true);
      // Add a 1% buffer to allowance to accommodate minor interest drift
      const approveAmount = owedAmount ? owedAmount + (owedAmount / 100n) : 0n;
      approve({
        address: XUSD_ADDRESS,
        abi: erc20ABI,
        functionName: 'approve',
        args: [XLEND_ADDRESS, approveAmount],
      });
    } else {
      repay({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'repay',
        args: [BigInt(loanId), BigInt(repayTimestamp)],
      });
    }
  };

  const isLoading = isApproving || isConfirmingApprove || isRepaying || isConfirmingRepay;
  const isTimestampEditable = loanCallTime === 0; // only editable if loan not called

  const buttonText = () => {
    if (isApproving || isConfirmingApprove) return 'Approving...';
    if (isRepaying || isConfirmingRepay) return 'Repaying...';
    if (isAwaitingApproval) return 'Awaiting approval...';
    return 'Repay Loan';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-gray-800 pt-4 mt-4">
      <h4 className="font-semibold text-white">Repay Loan</h4>
      <div className="space-y-2">
        <Label htmlFor="repayTimestamp" className="text-sm font-medium text-gray-300">
          Repay Timestamp (Unix seconds)
        </Label>
        <Input
          id="repayTimestamp"
          type="number"
          value={repayTimestamp}
          onChange={(e) => isTimestampEditable && setRepayTimestamp(e.target.value)}
          disabled={isLoading || !isTimestampEditable}
          readOnly={!isTimestampEditable}
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        />
        {loanCallTime > 0 && (
          <p className="text-xs text-amber-400">
            This loan has been called. Repayment must occur at the exact call timestamp.
          </p>
        )}
        {loanCallTime === 0 && (
          <p className="text-xs text-gray-400">
            For uncalled loans, timestamp must be within {PAYBACK_BUFFER / 60} minutes of current block time.
          </p>
        )}
        <p className="text-xs text-gray-300">
          <span className="font-medium">Amount owed:</span> {owedFormatted} xUSD
        </p>
      </div>

      {isRepaySuccess && (
        <div className="rounded-lg bg-green-900/20 border border-green-800 p-4">
          <p className="text-green-300 text-sm">Loan repaid successfully!</p>
        </div>
      )}

      {approvalNeeded && !isLoading && (
        <p className="text-xs text-amber-400">
          Approval required before repayment. You will need to sign two transactions.
        </p>
      )}

      <Button
        type="submit"
        disabled={!repayTimestamp || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {buttonText()}
      </Button>
    </form>
  );
}