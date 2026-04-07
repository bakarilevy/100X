'use client';

import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { CDPEngineABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { useCDPData } from '@/hooks/useCDPData';
import { Button, Input, Label } from 'reend-components';

const CDP_ENGINE_ADDRESS = ENV.VITE_CDP_ENGINE_ADDRESS;
const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;
const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;
const LIQUIDATION_THRESHOLD = 80;

export function BurnForm() {
  const { address } = useAccount();
  const [collateralType, setCollateralType] = useState('PAXG');
  const [burnAmount, setBurnAmount] = useState('');
  const [collateralAmount, setCollateralAmount] = useState('');
  const [isAwaitingApproval, setIsAwaitingApproval] = useState(false);
  const [redeemTriggered, setRedeemTriggered] = useState(false);

  const {
    xusdBalance,
    depositedPaxg,
    depositedXaut,
    mintedXusd,
    totalCollateralUsdValue,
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
  const depositedCollateral = collateralType === 'PAXG' ? depositedPaxg : depositedXaut;

  const { data: tokenAmountFromUsd } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getTokenAmountFromUsd',
    args: [collateralAddress, burnAmount ? parseUnits(burnAmount, 18) : 0n],
    query: {
      enabled: Boolean(burnAmount && parseUnits(burnAmount, 18) > 0n),
    },
  });

  const { data: usdValueFromCollateral } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getUSDValue',
    args: [collateralAddress, collateralAmount ? parseUnits(collateralAmount, 18) : 0n],
    query: {
      enabled: Boolean(collateralAmount && parseUnits(collateralAmount, 18) > 0n),
    },
  });

  const { data: maxRedeemableUsd } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getUSDValue',
    args: [collateralAddress, parseUnits(depositedCollateral || '0', 18)],
    query: {
      enabled: Boolean(depositedCollateral && parseFloat(depositedCollateral) > 0),
    },
  });

  const maxRedeemableUsdValue = (() => {
    if (!totalCollateralUsdValue || !mintedXusd) return 0n;
    const minted = parseUnits(mintedXusd, 18);
    const totalCollateral = parseUnits(totalCollateralUsdValue, 18);
    const requiredMin = (minted * BigInt(LIQUIDATION_THRESHOLD)) / 100n;
    const excess = totalCollateral > requiredMin ? totalCollateral - requiredMin : 0n;
    return excess;
  })();

  const { data: maxRedeemableCollateral } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getTokenAmountFromUsd',
    args: [collateralAddress, maxRedeemableUsdValue],
    query: {
      enabled: maxRedeemableUsdValue > 0n,
    },
  });

  const formattedMaxRedeemable = maxRedeemableCollateral ? formatUnits(maxRedeemableCollateral, 18) : '0';

  // When collateral amount changes, set burn amount to 80% of its USD value (human‑readable)
  useEffect(() => {
    if (usdValueFromCollateral && collateralAmount) {
      const usd = parseFloat(formatUnits(usdValueFromCollateral, 18));
      const burn = (usd * LIQUIDATION_THRESHOLD) / 100;
      // Format for display: integer → no decimals, otherwise up to 2 decimals
      let burnStr;
      if (Number.isInteger(burn)) {
        burnStr = burn.toString();
      } else {
        burnStr = burn.toFixed(2).replace(/\.0+$|0+$/, '');
      }
      setBurnAmount(burnStr);
    }
  }, [usdValueFromCollateral, collateralAmount]);

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: XUSD_ADDRESS,
    abi: erc20ABI,
    functionName: 'allowance',
    args: [address, CDP_ENGINE_ADDRESS],
    watch: true,
  });

  const burnAmountParsed = burnAmount ? parseUnits(burnAmount, 18) : 0n;
  const needsApproval = allowance !== undefined && allowance < burnAmountParsed;

  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { isLoading: isConfirmingApprove, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({
    hash: approveHash,
  });

  const { writeContract: redeem, data: redeemHash, isPending: isRedeeming, error: redeemError } = useWriteContract();
  const { isLoading: isConfirmingRedeem, isSuccess: isRedeemSuccess } = useWaitForTransactionReceipt({
    hash: redeemHash,
  });

  useEffect(() => {
    if (isApproveSuccess && isAwaitingApproval) {
      setRedeemTriggered(true);
      redeem({
        address: CDP_ENGINE_ADDRESS,
        abi: CDPEngineABI,
        functionName: 'redeemCollateralForxUSD',
        args: [collateralAddress, parseUnits(collateralAmount, 18), burnAmountParsed],
      });
      setIsAwaitingApproval(false);
    }
  }, [isApproveSuccess, isAwaitingApproval, collateralAddress, collateralAmount, burnAmountParsed, redeem]);

  useEffect(() => {
    if (isRedeemSuccess) {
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
  }, [isRedeemSuccess, refetchXusd, refetchPaxg, refetchXaut]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!burnAmount || !collateralAmount) return;

    if (parseFloat(collateralAmount) > parseFloat(depositedCollateral)) {
      alert('Insufficient deposited collateral');
      return;
    }
    if (parseFloat(burnAmount) > parseFloat(xusdBalance || '0')) {
      alert('Insufficient xUSD balance');
      return;
    }

    if (needsApproval) {
      setIsAwaitingApproval(true);
      approve({
        address: XUSD_ADDRESS,
        abi: erc20ABI,
        functionName: 'approve',
        args: [CDP_ENGINE_ADDRESS, burnAmountParsed],
      });
    } else {
      setRedeemTriggered(true);
      redeem({
        address: CDP_ENGINE_ADDRESS,
        abi: CDPEngineABI,
        functionName: 'redeemCollateralForxUSD',
        args: [collateralAddress, parseUnits(collateralAmount, 18), burnAmountParsed],
      });
    }
  };

  const isLoading = isApproving || isConfirmingApprove || isRedeeming || isConfirmingRedeem;
  const buttonText = () => {
    if (isApproving || isConfirmingApprove) return 'Approving...';
    if (isRedeeming || isConfirmingRedeem) return 'Redeeming...';
    if (isAwaitingApproval) return 'Awaiting approval...';
    return 'Redeem Collateral';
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
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Deposited: {depositedCollateral} {collateralType}
        </p>
        {maxRedeemableCollateral && parseFloat(formattedMaxRedeemable) > 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Max redeemable: {parseFloat(formattedMaxRedeemable).toFixed(4)} {collateralType}
          </p>
        )}
      </div>

      {/* Collateral Amount */}
      <div className="space-y-2">
        <Label htmlFor="collateralAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {collateralType} to Redeem
        </Label>
        <Input
          id="collateralAmount"
          value={collateralAmount}
          onChange={(e) => setCollateralAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
      </div>

      {/* Burn Amount */}
      <div className="space-y-2">
        <Label htmlFor="burnAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          xUSD to Burn
        </Label>
        <Input
          id="burnAmount"
          value={burnAmount}
          onChange={(e) => setBurnAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          (Entering collateral automatically sets burn to 80% of its USD value - maintains 125% ratio)
        </p>
      </div>

      {/* Success Message */}
      {isRedeemSuccess && (
        <div className="rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4">
          <p className="text-sm text-green-800 dark:text-green-300">Transaction successful! Collateral redeemed.</p>
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={!burnAmount || !collateralAmount || isLoading}
        className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {buttonText()}
      </Button>
    </form>
  );
}