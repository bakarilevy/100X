import { useEffect } from 'react';
import { useStore } from '@/store';
import { connectWebSocket, disconnectWebSocket } from '@/lib/websocket';

export function WebSocketProvider({ children }) {
  const { isAuthenticated } = useStore();

  useEffect(() => {
    if (isAuthenticated) {
      connectWebSocket();
    } else {
      disconnectWebSocket();
    }

    // Cleanup on unmount
    return () => {
      disconnectWebSocket();
    };
  }, [isAuthenticated]);

  useEffect(() => {
    console.log('[Store] Full state:', useStore.getState());
  }, []);

  return children;
}