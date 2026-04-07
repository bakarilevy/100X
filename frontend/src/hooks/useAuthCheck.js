import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/store';


export function useAuthCheck() {
  const { setAuth, logout } = useStore();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await api.get('/auth/me');
        setAuth(res.user, res.token);
      } catch (err) {
        // Not authenticated – clear store if needed
        logout();
      }
    };
    checkAuth();
  }, [setAuth, logout]);
}