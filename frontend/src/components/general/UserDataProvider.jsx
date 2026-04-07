'use client';

import { useEffect, useRef } from 'react';
import { useStore } from '@/store';
import { api } from '@/lib/api';
import { useAuthCheck } from '@/hooks/useAuthCheck';

export function UserDataProvider({ children }) {
  const { isAuthenticated, user, setBalance, setTransactions, setUserPositions } = useStore();
  const fetched = useRef(false);

  // Check authentication status on mount
  useAuthCheck();

  useEffect(() => {
    if (isAuthenticated && user && !fetched.current) {
      fetched.current = true;
      const fetchUserData = async () => {
        try {
          const balanceRes = await api.get('/accounts/balance');
          if (balanceRes.balance) {
            setBalance(balanceRes.balance.balance);
          }

          const txRes = await api.get('/accounts/transactions?limit=20');
          if (txRes.transactions) {
            setTransactions(txRes.transactions);
          }

          const positionsRes = await api.get('/prediction/positions');
          if (positionsRes.positions) {
            setUserPositions(positionsRes.positions);
          }
        } catch (err) {
          console.error('Failed to fetch user data:', err);
          fetched.current = false; // allow retry on next auth change
        }
      };
      fetchUserData();
    }
  }, [isAuthenticated, user, setBalance, setTransactions, setUserPositions]);

  return children;
}