import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';
import { Button, Input, Label } from 'reend-components';
import { xLendABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;
const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;

export function RequestForm() {
  const { address } = useAccount();
  const [collateralType, setCollateralType] = useState('PAXG');
  const [collateralAmount, setCollateralAmount] = useState('');
  const [minimumDuration, setMinimumDuration] = useState('');
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);
  const [requestTriggered, setRequestTriggered] = useState(false);

  const collateralAddress = collateralType === 'PAXG' ? PAXG_ADDRESS : XAUT_ADDRESS;

  // Check collateral allowance
  const { data: allowance } = useReadContract({
    address: collateralAddress,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [address, XLEND_ADDRESS],
    watch: true,
  });

  const collateralAmountParsed = collateralAmount ? parseUnits(collateralAmount, 18) : 0n;
  const needsApproval = allowance !== undefined && allowance < collateralAmountParsed;

  // Approve transaction
  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { isLoading: isConfirmingApprove, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });

  // Request transaction
  const { writeContract: request, data: requestHash, isPending: isRequesting } = useWriteContract();
  const { isLoading: isConfirmingRequest, isSuccess: isRequestSuccess } = useWaitForTransactionReceipt({ hash: requestHash });

  // After approval, trigger request
  useEffect(() => {
    if (isApproveSuccess && isAwaitingApproval) {
      request({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'request',
        args: [collateralAddress, collateralAmountParsed, parseUnits(minimumDuration || '0', 0)],
      });
      setIsAwaitingApproval(false);
      setRequestTriggered(true);
    }
  }, [isApproveSuccess, isAwaitingApproval, collateralAddress, collateralAmountParsed, minimumDuration, request]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!collateralAmount || !minimumDuration) return;

    if (needsApproval) {
      setIsAwaitingApproval(true);
      approve({
        address: collateralAddress,
        abi: erc20ABI,
        functionName: 'approve',
        args: [XLEND_ADDRESS, collateralAmountParsed],
      });
    } else {
      setRequestTriggered(true);
      request({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'request',
        args: [collateralAddress, collateralAmountParsed, parseUnits(minimumDuration || '0', 0)],
      });
    }
  };

  const isLoading = isApproving || isConfirmingApprove || isRequesting || isConfirmingRequest;
  const buttonText = () => {
    if (isApproving || isConfirmingApprove) return 'Approving...';
    if (isRequesting || isConfirmingRequest) return 'Creating request...';
    if (isAwaitingApproval) return 'Awaiting approval...';
    return 'Create Loan Request';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="collateralType" className="text-sm font-medium text-gray-300">
          Collateral Type
        </Label>
        <select
          id="collateralType"
          value={collateralType}
          onChange={(e) => setCollateralType(e.target.value)}
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        >
          <option value="PAXG">PAXG</option>
          <option value="XAUt">XAUt</option>
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="collateralAmount" className="text-sm font-medium text-gray-300">
          Collateral Amount
        </Label>
        <Input
          id="collateralAmount"
          value={collateralAmount}
          onChange={(e) => setCollateralAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="minimumDuration" className="text-sm font-medium text-gray-300">
          Minimum Duration (seconds)
        </Label>
        <Input
          id="minimumDuration"
          value={minimumDuration}
          onChange={(e) => setMinimumDuration(e.target.value)}
          placeholder="e.g. 86400 for 1 day"
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        />
      </div>

      {isRequestSuccess && (
        <div className="rounded-lg bg-green-900/20 border border-green-800 p-4">
          <p className="text-green-300 text-sm">Loan request created successfully!</p>
        </div>
      )}

      <Button
        type="submit"
        disabled={!collateralAmount || !minimumDuration || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {buttonText()}
      </Button>
    </form>
  );
}