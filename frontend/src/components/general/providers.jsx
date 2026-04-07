import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { WagmiProvider } from 'wagmi'
import { WebSocketProvider } from '@/components/general/WebsocketProvider'
import { UserDataProvider } from '@/components/general/UserDataProvider'
import { SonnerToaster } from "reend-components";
import { getConfig } from '@/wagmi'
import Header from './Header'

export function Providers({children, initialState}) {
  const [config] = useState(() => getConfig())
  const [queryClient] = useState(() => new QueryClient())

  return (
    <WagmiProvider config={config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        <WebSocketProvider/>
        <UserDataProvider>
          <Header/>
          <SonnerToaster/>
          {children}
        </UserDataProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}