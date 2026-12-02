import { defineChain, parseAbi } from 'viem';

/**
 * QDay Aevum Testnet — network constants.
 *
 * Source: official Aevum Starter Kit documentation (PQA Labs, MIT).
 * BagiPay's code is original; only these public network facts are shared.
 *
 * Aevum quirks that shape this codebase:
 *  - HTTPS RPC only, no websocket endpoint -> wagmi uses the `http` transport.
 *  - `eth_getLogs` rejects ranges wider than 1,000 blocks -> the history
 *    scanner walks backwards in <= 1,000-block windows (see lib/history.ts).
 *  - Network tooling uses legacy (type 0) transactions -> transfers pin an
 *    explicit `gasPrice` so viem sends a legacy transaction (see
 *    lib/useTransfer.ts).
 *  - EVM target is Shanghai.
 */
export const aevumTestnet = defineChain({
  id: 44005,
  name: 'QDay Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc-test.qday.info'] },
  },
  blockExplorers: {
    default: { name: 'Aevum Explorer', url: 'https://explorer-test.qday.info' },
  },
  testnet: true,
});

export const CHAIN_ID = 44005;
export const EXPLORER_URL = 'https://explorer-test.qday.info';
export const FAUCET_DISCORD_URL = 'https://discord.gg/bYPhjmrSfK';

/** tUSD8 — the ERC-20 payment stablecoin on Aevum Testnet (6 decimals). */
export const TUSD8_ADDRESS =
  '0x456569838f1d43009A91ebA4263147Afd7233483' as const;
export const TUSD8_DECIMALS = 6;
export const TUSD8_SYMBOL = 'tUSD8';

/** Multicall3, deployed on Aevum at the canonical address. */
export const MULTICALL3_ADDRESS =
  '0xcA11bde05977b3631167028862bE2a173976CA11' as const;

/** Minimal ERC-20 surface BagiPay needs (human-readable ABI). */
export const tusd8Abi = parseAbi([
  'function balanceOf(address account) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
]);

export const transferEventAbi = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
]);

export function explorerTxUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`;
}

export function explorerAddressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`;
}
