import { ENV } from '@/lib/env'
import { cookieStorage, createConfig, createStorage, http } from 'wagmi'
import { mainnet } from 'wagmi/chains'

export function getConfig() {
  return createConfig({
    chains: [mainnet],
    storage: createStorage({
      storage: cookieStorage,
    }),
    ssr: true,
    transports: {
      [mainnet.id]: http(ENV.VITE_RPC_URL || 'http://127.0.0.1:8545/'),
    },
  })
}