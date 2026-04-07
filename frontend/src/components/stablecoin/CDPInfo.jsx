import { useCDPData } from '@/hooks/useCDPData';
import { Card, CardBody, CardHeader, CardTitle, SkeletonCard } from 'reend-components';
import CollateralCard from './CollateralCard';
import StablecoinCard from './StablecoinCard';
import HealthFactorCard from './HealthFactorCard';
import { useAccount } from 'wagmi';

export function CDPInfo() {
  const { isConnected } = useAccount();
  const {
    paxgBalance,
    paxgDepositedUsdValue,
    xautBalance,
    xautDepositedUsdValue,
    xusdBalance,
    depositedPaxg,
    depositedXaut,
    totalCollateralUsdValue,
    mintedXUSD,
    xusdTotalSupply,
    raw,
  } = useCDPData();

  if (!paxgBalance) {
    return <SkeletonCard className="h-32 w-full" />;
  }

  if (!isConnected) {
    return (
      <div className="flex justify-center items-center min-h-50">
        <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm max-w-md w-full">
          <CardBody className="p-4 text-center text-gray-500">
            Connect wallet to view your vault
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* PAXG Card */}
      <CollateralCard collateralName={"PAXG"} depositedCollateral={depositedPaxg} collateralBalance={paxgBalance} collateralValue={paxgDepositedUsdValue} />

      {/* XAUt Card */}
      <CollateralCard collateralName={"XAUt"} depositedCollateral={depositedXaut} collateralBalance={xautBalance} collateralValue={xautDepositedUsdValue} />

      {/* xUSD Card */}
      <StablecoinCard balance={xusdBalance} minted={mintedXUSD} totalSupply={xusdTotalSupply} totalColValue={totalCollateralUsdValue}/>

      {/* Health Factor Card */}
      <HealthFactorCard healthFactor={raw.healthFactor}/>
    </div>
  );
}