import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { http } from 'wagmi';
import { aevumTestnet, MULTICALL3_ADDRESS } from './aevum';

/**
 * wagmi configuration.
 *
 * Aevum exposes an HTTPS RPC only (no websocket), so the plain `http`
 * transport is used. Multicall3 is registered explicitly so wagmi's
 * batched reads work even though the chain is not in viem's chain list.
 */
export const wagmiConfig = getDefaultConfig({
  appName: 'BagiPay — Pay & Split on Aevum',
  projectId:
    process.env.NEXT_PUBLIC_WC_PROJECT_ID || 'bagipay-local-development',
  chains: [
    {
      ...aevumTestnet,
      contracts: {
        multicall3: { address: MULTICALL3_ADDRESS },
      },
    },
  ],
  transports: {
    [aevumTestnet.id]: http('https://rpc-test.qday.info'),
  },
  ssr: true,
});
