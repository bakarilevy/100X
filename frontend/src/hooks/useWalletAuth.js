import { useState } from 'react';
import { useAccount, useSignMessage } from 'wagmi';
import { api } from '@/lib/api';
import { useStore } from '@/store';

export function useWalletAuth() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const {user, userId} = useStore();
  const setAuth = useStore((state) => state.setAuth);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const authenticate = async () => {
    if (!isConnected || !address) {
      setError('Wallet not connected');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const nonceRes = await api.get('/auth/nonce');
      const { message } = nonceRes;

      const signature = await signMessageAsync({ message });

      const authRes = await api.post('/auth/wallet', {
        address,
        signature,
        message,
      });

      setAuth(authRes.user, authRes.token);
    } catch (err) {
      console.error('Authentication failed:', err);
      setError(err.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  return { authenticate, isLoading, error };
}