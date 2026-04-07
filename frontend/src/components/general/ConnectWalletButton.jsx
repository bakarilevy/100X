import { useState } from 'react';
import { useAccount, useConnect, useDisconnect, useBalance } from 'wagmi';
import { Button, Dropdown } from 'reend-components';
import { ChevronDown, LogOut, ExternalLink } from 'lucide-react';
import { useWalletAuth } from '@/hooks/useWalletAuth';
import { useStore } from '@/store';
import { disconnectWebSocket } from '@/lib/websocket';
import { truncateEther } from '@/lib/utils';
import { api } from '@/lib/api';
import { ENV } from '@/lib/env';

export default function ConnectWalletButton() {
  const { address, isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });

  const { authenticate, isLoading: authLoading } = useWalletAuth();
  const { isAuthenticated } = useStore();

  const [isOpen, setIsOpen] = useState(false);

  const handleDisconnect = async () => {
    await api.post('/auth/logout');
    useStore.getState().logout();
    disconnectWebSocket();
    disconnect();
  };

  // Not connected: show dropdown with connectors
  if (!isConnected) {
    const connectorItems = connectors.map((connector) => ({
      label: connector.name,
      onClick: () => {
        connect({ connector });
        setIsOpen(false);
      },
    }));

    return (
      <Dropdown
        trigger={
          <Button
            size="md"
            className="text-white hover:bg-gray-900 border border-gray-900 transition-colors"
          >
            Connect Wallet
            <ChevronDown size={16} className="ml-2" />
          </Button>
        }
        groups={[
          {
            label: "Select Wallet",
            items: connectorItems,
          },
        ]}
        align="end"
        open={isOpen}
        onOpenChange={setIsOpen}
        className="border border-gray-700 shadow-lg"
        itemClassName="text-gray-300 hover:bg-gray-900"
      />
    );
  }

  // Connected but not authenticated: show Sign In button
  if (!isAuthenticated && !authLoading) {
    return (
      <Button
        size="md"
        onClick={authenticate}
        className="text-white hover:bg-gray-900 border border-gray-800 transition-colors"
      >
        Sign In with Ethereum
      </Button>
    );
  }

  // Authentication in progress
  if (authLoading) {
    return (
      <Button
        size="md"
        disabled
        className="text-white border border-gray-800 cursor-not-allowed"
      >
        Authenticating...
      </Button>
    );
  }

  // Connected and authenticated – show user dropdown
  const triggerButton = (
    <Button
      size="md"
      className="border border-gray-700 text-white hover:bg-gray-900 transition-colors gap-2"
    >
      <span>
        {address?.slice(0, 6)}...{address?.slice(-4)}
      </span>
      {balance && (
        <span className="text-gray-400 text-sm">
          {truncateEther(balance.value)} {balance.symbol}
        </span>
      )}
      <ChevronDown size={16} />
    </Button>
  );

  const dropdownGroups = [
    {
      items: [
        {
          label: 'View on Explorer',
          onClick: () => window.open(`https://etherscan.io/address/${address}`, '_blank'),
          icon: <ExternalLink size={16} className="mr-2" />,
        },
        {
          label: 'Disconnect',
          onClick: handleDisconnect,
          variant: 'danger',
          icon: <LogOut size={16} className="mr-2" />,
        },
      ],
    },
  ];

  return (
    <Dropdown
      trigger={triggerButton}
      groups={dropdownGroups}
      align="end"
      className="bg-gray-900 border border-gray-700 shadow-lg"
      itemClassName="text-gray-300 hover:bg-gray-900"
    />
  );
}