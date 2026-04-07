import { useEffect, useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { xUSDABI } from '@/lib/abi';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  notify,
} from 'reend-components';
import { formatTransactionAmount } from '@/lib/utils';
import { ENV } from '@/lib/env';
import { useCDPData } from '@/hooks/useCDPData';
import { on } from '@/lib/eventBus';

const XUSD_ADDRESS = ENV.VITE_XUSD_ADDRESS;
const PLATFORM_ADDRESS = ENV.VITE_PLATFORM_WALLET_ADDRESS;

export default function AccountPage() {
  const { user, balance, transactions, isAuthenticated } = useStore();
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [error, setError] = useState('');

  // On‑chain xUSD balance
  const { xusdBalance, refetchXusd } = useCDPData();

  // Compute parsed amount only when depositAmount changes
  const [parsedAmount, setParsedAmount] = useState(undefined);
  useEffect(() => {
    if (depositAmount && parseFloat(depositAmount) > 0) {
      try {
        setParsedAmount(parseUnits(depositAmount, 18));
      } catch (e) {
        setParsedAmount(undefined);
      }
    } else {
      setParsedAmount(undefined);
    }
  }, [depositAmount]);

  const { writeContract: transfer, data: hash, isPending: isTransferring, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash });

  // Refetch on‑chain balance whenever internal balance updates
  useEffect(() => {
    const unsubscribe = on('balanceUpdate', () => {
      refetchXusd();
    });
    return unsubscribe;
  }, [refetchXusd]);

  useEffect(() => {
    if (isConfirmed) {
      setDepositAmount('');
      notify.info('Deposit queued.');
    }
  }, [isConfirmed]);

  const handleDeposit = async () => {
    if (!parsedAmount) {
      setError('Enter a valid amount');
      return;
    }
    setError('');
    try {
      await transfer({
        address: XUSD_ADDRESS,
        abi: xUSDABI,
        functionName: 'transfer',
        args: [PLATFORM_ADDRESS, parsedAmount],
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      setError('Enter a valid amount');
      return;
    }
    setError('');
    try {
      await api.post('/accounts/withdrawals', { amount: withdrawAmount });
      setWithdrawAmount('');
      notify.info('Withdrawal requested.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto py-8 px-4 text-center text-gray-600 dark:text-gray-400">
        Please connect your wallet and sign in.
      </div>
    );
  }

  const isDepositLoading = isTransferring || isConfirming;
  const isDepositValid = depositAmount && parseFloat(depositAmount) > 0 && parsedAmount;
  const isWithdrawValid = withdrawAmount && parseFloat(withdrawAmount) > 0;

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6 text-black dark:text-white">Account</h1>

      <Tabs defaultValue="overview">
        <TabsList className="grid w-full grid-cols-2 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg mb-6">
          <TabsTrigger
            value="overview"
            className="rounded-md py-2 text-sm font-medium transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-black data-[state=active]:text-black dark:data-[state=active]:text-white data-[state=active]:shadow-sm text-gray-600 dark:text-gray-400"
          >
            Overview
          </TabsTrigger>
          <TabsTrigger
            value="transactions"
            className="rounded-md py-2 text-sm font-medium transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-black data-[state=active]:text-black dark:data-[state=active]:text-white data-[state=active]:shadow-sm text-gray-600 dark:text-gray-400"
          >
            Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Balance Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
              <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
                <CardTitle className="text-black dark:text-white">Internal Balance</CardTitle>
              </CardHeader>
              <CardBody className="pt-3 space-y-2">
                <p className="text-3xl font-bold text-black dark:text-white">
                  {formatTransactionAmount(balance)} xUSD
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Available for trading on xMarkets
                </p>
              </CardBody>
            </Card>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
              <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
                <CardTitle className="text-black dark:text-white">On-Chain xUSD Balance</CardTitle>
              </CardHeader>
              <CardBody className="pt-3 space-y-2">
                <p className="text-3xl font-bold text-black dark:text-white">
                  {xusdBalance ? xusdBalance : '0'} xUSD
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Wallet balance (can be deposited)
                </p>
              </CardBody>
            </Card>
          </div>

          {/* Deposit / Withdraw Forms */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
              <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
                <CardTitle className="text-black dark:text-white">Deposit xUSD</CardTitle>
              </CardHeader>
              <CardBody className="pt-3 space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Send xUSD from your wallet to your xMarkets trading account.
                </p>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="depositAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Amount
                    </Label>
                    <Input
                      id="depositAmount"
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(e.target.value)}
                      placeholder="0.0"
                      className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
                    />
                  </div>
                  {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
                  {writeError && <p className="text-red-600 dark:text-red-400 text-sm">{writeError.message}</p>}
                  <Button
                    onClick={handleDeposit}
                    disabled={!isDepositValid || isDepositLoading}
                    className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isDepositLoading ? 'Processing...' : 'Deposit'}
                  </Button>
                </div>
              </CardBody>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
              <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
                <CardTitle className="text-black dark:text-white">Withdraw xUSD</CardTitle>
              </CardHeader>
              <CardBody className="pt-3 space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Request a withdrawal from your internal balance to your wallet.
                </p>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="withdrawAmount" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Amount
                    </Label>
                    <Input
                      id="withdrawAmount"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      placeholder="0.0"
                      className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
                    />
                  </div>
                  <Button
                    onClick={handleWithdraw}
                    disabled={!isWithdrawValid || isDepositLoading}
                    className="w-full rounded-lg bg-gray-800 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Withdraw
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="transactions">
          <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
            <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
              <CardTitle className="text-black dark:text-white">Transaction History</CardTitle>
            </CardHeader>
            <CardBody className="pt-3">
              {transactions.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">No transactions yet.</p>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center border-b border-gray-100 dark:border-gray-800 py-3 last:border-0">
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx.type}</span>
                      <span
                        className={`text-sm font-semibold ${
                          tx.amount.startsWith('-')
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-green-600 dark:text-green-400'
                        }`}
                      >
                        {formatTransactionAmount(tx.amount)} xUSD
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {new Date(tx.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}