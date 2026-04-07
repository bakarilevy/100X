import { useAccount, useBalance, useReadContract } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';
import { CDPEngineABI, xUSDABI, erc20ABI } from '@/lib/abi';
import { ENV } from '@/lib/env';
import { formatSmartNotation, formatSmartMoney, formatTransactionAmount } from '@/lib/utils';

const CDP_ENGINE_ADDRESS = ENV.VITE_CDP_ENGINE_ADDRESS;
const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;
const PAXG_ADDRESS = ENV.VITE_PAXG_ADDRESS;
const XAUT_ADDRESS = ENV.VITE_XAUT_ADDRESS;

export function useCDPData() {
  const { address } = useAccount();

  // Collateral balances
  const { data: paxgBalance, refetch: refetchPaxg } = useReadContract({
    address: PAXG_ADDRESS,
    abi: erc20ABI,
    functionName: "balanceOf",
    args: [address],
    watch: true,
  });

  const { data: xautBalance, refetch: refetchXaut } = useReadContract({
    address: XAUT_ADDRESS,
    abi: erc20ABI,
    functionName: "balanceOf",
    args: [address],
    watch: true,
  });

  // xUSD balance
  const { data: xusdBalance, refetch: refetchXusd } = useReadContract({
    address: XUSD_ADDRESS,
    abi: erc20ABI,
    functionName: "balanceOf",
    args: [address],
    watch: true,
  });

  // CDPEngine data
  const { data: depositedPaxg, refetch: refetchDepositedPaxg } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 's_collateralDeposited',
    args: [address, PAXG_ADDRESS],
    watch: true,
  });

  const { data: depositedXaut, refetch: refetchDepositedXaut } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 's_collateralDeposited',
    args: [address, XAUT_ADDRESS],
    watch: true,
  });

  const { data: mintedXUSD, refetch: refetchMintedXusd } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 's_XUSDMinted',
    args: [address],
    watch: true,
  });

  // USD value of deposited collateral
  const { data: paxgDepositedUsdValue, refetch: refetchPaxgDepositedUsdValue } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getUSDValue',
    args: [PAXG_ADDRESS, depositedPaxg || 0n],
    watch: true,
    enabled: !!depositedPaxg,
  });

  const { data: xautDepositedUsdValue, refetch: refetchXautDepositedUsdValue } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getUSDValue',
    args: [XAUT_ADDRESS, depositedXaut || 0n],
    watch: true,
    enabled: !!depositedXaut,
  });

  // Total collateral value in USD
  const { data: totalCollateralUsdValue, refetch: refetchTotalCollateralUsdValue } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getAccountCollateralValue',
    args: [address],
    watch: true,
  });

  // Total supply circulating
  const { data: xusdTotalSupply, refetch: refetchXusdTotalSupply } = useReadContract({
    address: XUSD_ADDRESS,
    abi: xUSDABI,
    functionName: 'totalSupply',
    watch: true,
  });

  const { data: healthFactor, refetch: refetchHealthFactor } = useReadContract({
    address: CDP_ENGINE_ADDRESS,
    abi: CDPEngineABI,
    functionName: 'getHealthFactor',
    args: [address],
    watch: true,
  });

  // Format amounts (collateral tokens have 18 decimals)
  const userPaxgBalanceFormatted = paxgBalance ? formatUnits(paxgBalance, 18) : '0';
  const userXautBalanceFormatted = xautBalance ? formatUnits(xautBalance, 18) : '0';
  const userXusdBalanceFormatted = xusdBalance ? formatTransactionAmount(formatUnits(xusdBalance, 18)) : '0';
  const depositedPaxgFormatted = depositedPaxg ? formatUnits(depositedPaxg, 18) : '0';
  const depositedXautFormatted = depositedXaut ? formatUnits(depositedXaut, 18) : '0';
  const mintedXUSDFormatted = mintedXUSD ? formatUnits(mintedXUSD, 18) : '0';
  const healthFactorFormatted = healthFactor ? formatSmartNotation(Number(healthFactor)) : '∞';
  const paxgDepositedUsdValueFormatted = formatSmartMoney(paxgDepositedUsdValue);
  const xautDepositedUsdValueFormatted = formatSmartMoney(xautDepositedUsdValue);
  const totalCollateralUsdValueFormatted = formatSmartMoney(totalCollateralUsdValue);
  const xusdTotalSupplyFormatted = formatSmartMoney(xusdTotalSupply);

  return {
    paxgBalance: userPaxgBalanceFormatted,
    paxgDepositedUsdValue: paxgDepositedUsdValueFormatted,
    xautBalance: userXautBalanceFormatted,
    xautDepositedUsdValue: xautDepositedUsdValueFormatted,
    xusdBalance: userXusdBalanceFormatted,
    depositedPaxg: depositedPaxgFormatted,
    depositedXaut: depositedXautFormatted,
    totalCollateralUsdValue: totalCollateralUsdValueFormatted,
    mintedXUSD: mintedXUSDFormatted,
    xusdTotalSupply: xusdTotalSupplyFormatted,
    healthFactor: healthFactorFormatted,
    raw: {
      xusdBalance,
      depositedPaxg,
      depositedXaut,
      mintedXUSD,
      healthFactor,
    },
    refetchXusd,
    refetchPaxg,
    refetchXaut,
    refetchDepositedPaxg,
    refetchDepositedXaut,
    refetchMintedXusd,
    refetchPaxgDepositedUsdValue,
    refetchXautDepositedUsdValue,
    refetchTotalCollateralUsdValue,
    refetchXusdTotalSupply,
    refetchHealthFactor,
  };
}