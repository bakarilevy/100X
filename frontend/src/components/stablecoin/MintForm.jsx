'use client';

import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { CDPEngineABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { useCDPData } from '@/hooks/useCDPData';
import { Button, Input, Label } from 'reend-components';

const CDP_ENGINE_ADDRESS = ENV.VITE_CDP_ENGINE_ADDRESS;
const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;
const LIQUIDATION_THRESHOLD = 80; // 80% → 125% overcollateralization

export function MintForm() {
  const { address } = useAccount();
  const [collateralType, setCollateralType] = useState('PAXG');
  const [collateralAmount, setCollateralAmount] = useState('');
  const [mintAmount, setMintAmount] = useState('');
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);
  const [mintTriggered, setMintTriggered] = useState(false);

  const { 
    xusdBalance,
    paxgBalance, 
    xautBalance, 
    refetchXusd, 
    refetchPaxg, 
    refetchXaut, 
    refetchDepositedPaxg, 
    refetchDepositedXaut, 
    refetchHealthFactor, 
    refetchXusdTotalSupply,
    refetchTotalCollateralUsdValue,
    refetchMintedXusd, 
  } = useCDPData();

  const collateralAddress = collateralType === 'PAXG' ? PAXG_ADDRESS : XAUT_ADDRESS;
  const balance = collateralType === 'PAXG' ? paxgBalance : xautBalance;

  // Check allowance
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: collateralAddress,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [address, CDP_ENGINE_ADDRESS],
    watch: true,
  });

  const collateralAmountParsed = collateralAmount ? parseUnits(collateralAmount, 18) : 0n;
  const needsApproval = allowance !== undefined && allowance < collateralAmountParsed;

  // Get USD value of collateral
  const { data: usdValue, isLoading: isUsdValueLoading } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getUSDValue',
    args: [collateralAddress, collateralAmountParsed],
    query: {
      enabled: Boolean(collateralAmount && collateralAmountParsed > 0n),
    },
  });

  // Get current fee basis points
  const { data: feeBasisPoints } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getFeeBasisPoints',
  });

  // Compute maximum total debt (principal + fee) allowed
  const maxTotalDebt = usdValue ? (usdValue * BigInt(LIQUIDATION_THRESHOLD)) / 100n : 0n;
  const feeDivisor = feeBasisPoints ? 10000n + feeBasisPoints : 10000n;
  const maxPrincipal = maxTotalDebt ? (maxTotalDebt * 10000n) / feeDivisor : 0n;
  const formattedMaxPrincipal = maxPrincipal ? formatUnits(maxPrincipal, 18) : '0';

  // Compute a safe principal (0.1% below max to avoid rounding issues)
  const safePrincipal = maxPrincipal > 0n ? (maxPrincipal * 999n) / 1000n : 0n;
  const formattedSafePrincipal = safePrincipal ? formatUnits(safePrincipal, 18) : '0';

  // Convert user input to BigInt for exact comparison
  const mintAmountParsed = mintAmount ? parseUnits(mintAmount, 18) : 0n;
  const exceedsMax = mintAmountParsed > maxPrincipal;

  // Auto‑populate mint amount when collateral changes (with safe rounded number)
  useEffect(() => {
    if (safePrincipal > 0n) {
      // Format to a nice human-readable number with 2 decimals
      const safeNumber = parseFloat(formattedSafePrincipal);
      // Round down to 2 decimals to keep it safe
      const rounded = Math.floor(safeNumber * 100) / 100;
      setMintAmount(rounded.toString());
    }
  }, [collateralAmount, formattedSafePrincipal]);

  // Approve transaction
  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { isLoading: isConfirmingApprove, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({
    hash: approveHash,
  });

  // Mint transaction
  const { writeContract: mint, data: mintHash, isPending: isMinting, error: mintError } = useWriteContract();
  const { isLoading: isConfirmingMint, isSuccess: isMintSuccess } = useWaitForTransactionReceipt({
    hash: mintHash,
  });

  // After approval succeeds, trigger mint automatically
  useEffect(() => {
    if (isApproveSuccess && isAwaitingApproval) {
      setMintTriggered(true);
      mint({
        address: CDP_ENGINE_ADDRESS,
        abi: CDPEngineABI,
        functionName: 'depositCollateralAndMintxUSD',
        args: [collateralAddress, collateralAmountParsed, parseUnits(mintAmount, 18)],
      });
      setIsAwaitingApproval(false);
    }
  }, [isApproveSuccess, isAwaitingApproval, collateralAddress, collateralAmountParsed, mintAmount, mint]);

  // Refetch balances after successful mint
  useEffect(() => {
    if (isMintSuccess) {
      refetchXusd();
      refetchPaxg();
      refetchXaut();
      refetchDepositedPaxg();
      refetchDepositedXaut();
      refetchHealthFactor();
      refetchXusdTotalSupply();
      refetchTotalCollateralUsdValue();
      refetchMintedXusd();
    }
  }, [isMintSuccess, refetchXusd, refetchPaxg, refetchXaut]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!collateralAmount || !mintAmount) return;
    if (exceedsMax) return; // prevent submission if over limit

    if (needsApproval) {
      setIsAwaitingApproval(true);
      approve({
        address: collateralAddress,
        abi: erc20ABI,
        functionName: 'approve',
        args: [CDP_ENGINE_ADDRESS, collateralAmountParsed],
      });
    } else {
      setMintTriggered(true);
      mint({
        address: CDP_ENGINE_ADDRESS,
        abi: CDPEngineABI,
        functionName: 'depositCollateralAndMintxUSD',
        args: [collateralAddress, collateralAmountParsed, parseUnits(mintAmount, 18)],
      });
    }
  };

  const isLoading = isApproving || isConfirmingApprove || isMinting || isConfirmingMint;
  const buttonText = () => {
    if (isApproving || isConfirmingApprove) return 'Approving...';
    if (isMinting || isConfirmingMint) return 'Minting...';
    if (isAwaitingApproval) return 'Awaiting approval...';
    return 'Mint xUSD';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Collateral Type */}
      <div className="space-y-2">
        <Label htmlFor="collateralType" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Collateral Type
        </Label>
        <select
          id="collateralType"
          value={collateralType}
          onChange={(e) => setCollateralType(e.target.value)}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        >
          <option value="PAXG">PAXG</option>
          <option value="XAUt">XAUt</option>
        </select>
      </div>

      {/* Collateral Amount */}
      <div className="space-y-2">
        <Label htmlFor="collateralAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Collateral Amount
        </Label>
        <Input
          id="collateralAmount"
          value={collateralAmount}
          onChange={(e) => setCollateralAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
        {balance && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Balance: {balance}
          </p>
        )}
      </div>

      {/* Mint Amount */}
      <div className="space-y-2">
        <Label htmlFor="mintAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Mint xUSD Amount
        </Label>
        <Input
          id="mintAmount"
          value={mintAmount}
          onChange={(e) => setMintAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          (Automatically set to a safe amount below the maximum. You can adjust up to the actual limit.)
        </p>
        {exceedsMax && (
          <p className="text-sm text-red-600 dark:text-red-400">
            Amount exceeds maximum mintable for this collateral.
          </p>
        )}
      </div>

      {/* Success Alert */}
      {isMintSuccess && (
        <div className="rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4">
          <p className="text-sm text-green-800 dark:text-green-300">Transaction successful! Position updated.</p>
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={!collateralAmount || !mintAmount || isLoading || exceedsMax}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {buttonText()}
      </Button>
    </form>
  );
}