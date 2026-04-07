import React from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
} from 'reend-components';

export default function CollateralManagement({
  collateralForm,
  onInputChange,
  onAddCDP,
  onRemoveCDP,
  onAddXLend,
  onRemoveXLend,
  loading,
  result,
}) {
  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-6">
        {/* CDP Engine Card */}
        <Card className="border border-gray-800 bg-black shadow-sm">
          <CardHeader className="border-b border-gray-800 pb-3">
            <CardTitle className="text-white">xUSD CDP Engine</CardTitle>
          </CardHeader>
          <CardBody className="pt-3 space-y-4">
            <p className="text-sm text-gray-400">
              Manage collateral tokens for minting xUSD. Add a token with its Chainlink price feed.
            </p>
            <div className="space-y-2">
              <Label htmlFor="cdpTokenAddress" className="text-sm font-medium text-gray-300">
                Token Address
              </Label>
              <Input
                id="cdpTokenAddress"
                name="tokenAddress"
                value={collateralForm.tokenAddress}
                onChange={onInputChange}
                placeholder="0x...x0"
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="priceFeedAddress" className="text-sm font-medium text-gray-300">
                Price Feed Address
              </Label>
              <Input
                id="priceFeedAddress"
                name="priceFeedAddress"
                value={collateralForm.priceFeedAddress}
                onChange={onInputChange}
                placeholder="0x...x0"
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600"
              />
            </div>
            <div className="flex space-x-2 pt-2">
              <Button
                onClick={onAddCDP}
                disabled={loading}
                className="flex-1 bg-gray-800 text-white hover:bg-gray-700"
              >
                Add
              </Button>
              <Button
                onClick={onRemoveCDP}
                disabled={loading}
                className="flex-1 border border-gray-700 text-gray-300 hover:bg-gray-800"
              >
                Remove
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* xLend Card */}
        <Card className="border border-gray-800 bg-black shadow-sm">
          <CardHeader className="border-b border-gray-800 pb-3">
            <CardTitle className="text-white">xLend</CardTitle>
          </CardHeader>
          <CardBody className="pt-3 space-y-4">
            <p className="text-sm text-gray-400">
              Manage collateral tokens for borrowing in xLend. Add a token to enable it as collateral.
            </p>
            <div className="space-y-2">
              <Label htmlFor="xlendTokenAddress" className="text-sm font-medium text-gray-300">
                Token Address
              </Label>
              <Input
                id="xlendTokenAddress"
                name="tokenAddress"
                value={collateralForm.tokenAddress}
                onChange={onInputChange}
                placeholder="0x...x0"
                className="w-full rounded-lg border border-gray-700 bg-black px-4 py-2.5 text-sm text-white placeholder-gray-600"
              />
            </div>
            <div className="flex space-x-2 pt-2">
              <Button
                onClick={onAddXLend}
                disabled={loading}
                className="flex-1 bg-gray-800 text-white hover:bg-gray-700"
              >
                Add
              </Button>
              <Button
                onClick={onRemoveXLend}
                disabled={loading}
                className="flex-1 border border-gray-700 text-gray-300 hover:bg-gray-800"
              >
                Remove
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>

      {result && (
        <div className="p-3 bg-gray-900 rounded border border-gray-800 text-sm text-gray-300 break-all">
          {result}
        </div>
      )}
    </div>
  );
}