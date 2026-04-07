import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { xLendABI, xUSDABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { Button, Input, Label } from 'reend-components';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;
const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;
const SECONDS_PER_YEAR = 31536000n; // 365 * 24 * 60 * 60
const INTEREST_ONE = 10n ** 18n; // 1e18

export function OfferForm({ requestId, collateralToken, onSuccess }) {
  const { address } = useAccount();
  const [loanAmount, setLoanAmount] = useState('');
  const [apr, setApr] = useState(''); // APR in percent (e.g., 5 for 5%)
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);

  // Compute per-second rate from APR
  const computeRate = (aprStr) => {
    if (!aprStr) return 0n;
    const aprNum = parseFloat(aprStr);
    if (isNaN(aprNum) || aprNum < 0) return 0n;
    // rate = 1e18 + (apr/100) * 1e18 / seconds_per_year
    const aprPerSecond = (aprNum * Number(INTEREST_ONE)) / (100 * Number(SECONDS_PER_YEAR));
    return INTEREST_ONE + BigInt(Math.floor(aprPerSecond));
  };

  const loanAmountParsed = loanAmount ? parseUnits(loanAmount, 18) : 0n;
  const rateParsed = computeRate(apr);

  // Check xUSD allowance
  const { data: allowance } = useReadContract({
    address: XUSD_ADDRESS,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [address, XLEND_ADDRESS],
    watch: true,
  });

  const needsApproval = allowance !== undefined && allowance < loanAmountParsed;

  // Approve transaction
  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { isLoading: isConfirmingApprove, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({
    hash: approveHash,
  });

  // Offer transaction
  const { writeContract: offer, data: offerHash, isPending: isOffering, error: offerError } = useWriteContract();
  const { isLoading: isConfirmingOffer, isSuccess: isOfferSuccess } = useWaitForTransactionReceipt({
    hash: offerHash,
  });

  useEffect(() => {
    if (isApproveSuccess && isAwaitingApproval) {
      offer({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'offer',
        args: [BigInt(requestId), loanAmountParsed, rateParsed],
      });
      setIsAwaitingApproval(false);
    }
  }, [isApproveSuccess, isAwaitingApproval, requestId, loanAmountParsed, rateParsed, offer]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loanAmount || !apr) return;
    if (rateParsed === 0n) {
      alert('Invalid APR');
      return;
    }

    if (needsApproval) {
      setIsAwaitingApproval(true);
      approve({
        address: XUSD_ADDRESS,
        abi: erc20ABI,
        functionName: 'approve',
        args: [XLEND_ADDRESS, loanAmountParsed],
      });
    } else {
      offer({
        address: XLEND_ADDRESS,
        abi: xLendABI,
        functionName: 'offer',
        args: [BigInt(requestId), loanAmountParsed, rateParsed],
      });
    }
  };

  const isLoading = isApproving || isConfirmingApprove || isOffering || isConfirmingOffer;
  const buttonText = () => {
    if (isApproving || isConfirmingApprove) return 'Approving...';
    if (isOffering || isConfirmingOffer) return 'Creating offer...';
    if (isAwaitingApproval) return 'Awaiting approval...';
    return 'Submit Offer';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border border-gray-800 rounded-lg p-4 bg-black">
      <h3 className="font-semibold text-white">
        Make an Offer for Request #{requestId}
      </h3>

      <div className="space-y-2">
        <Label htmlFor="loanAmount" className="text-sm font-medium text-gray-300">
          Loan Amount (xUSD)
        </Label>
        <Input
          id="loanAmount"
          value={loanAmount}
          onChange={(e) => setLoanAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="apr" className="text-sm font-medium text-gray-300">
          APR (%)
        </Label>
        <Input
          id="apr"
          value={apr}
          onChange={(e) => setApr(e.target.value)}
          placeholder="e.g., 5 for 5%"
          className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 transition-colors"
        />
        <p className="text-xs text-gray-400">
          Annual percentage rate (e.g., 5 for 5% per year)
        </p>
      </div>

      {offerError && (
        <div className="p-3 bg-red-900/20 border border-red-800 rounded-lg">
          <p className="text-red-300 text-sm">{offerError.message}</p>
        </div>
      )}

      {isOfferSuccess && (
        <div className="p-3 bg-green-900/20 border border-green-800 rounded-lg">
          <p className="text-green-300 text-sm">Offer submitted successfully!</p>
        </div>
      )}

      <Button
        type="submit"
        disabled={!loanAmount || !apr || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {buttonText()}
      </Button>
    </form>
  );
}