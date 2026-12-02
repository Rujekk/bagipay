import type { Address, PublicClient } from 'viem';
import { TUSD8_ADDRESS, transferEventAbi } from './aevum';

export interface HistoryEntry {
  hash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
  from: Address;
  to: Address;
  value: bigint;
  direction: 'in' | 'out';
  counterparty: Address;
  timestamp: bigint | null;
}

/** Aevum's RPC rejects eth_getLogs ranges wider than this. */
export const LOG_CHUNK_BLOCKS = 1000n;
/** How far back a single history scan walks (50 chunks ≈ 50k blocks). */
export const MAX_SCAN_BLOCKS = 50_000n;
export const MAX_ENTRIES = 30;

/**
 * Scan tUSD8 Transfer events for `account`, walking backwards from the
 * latest block in <= 1,000-block windows (the widest range the Aevum RPC
 * accepts). Both directions are queried per window. Stops early once
 * MAX_ENTRIES have been found or MAX_SCAN_BLOCKS have been covered.
 */
export async function scanHistory(
  client: PublicClient,
  account: Address,
  onProgress?: (scannedBlocks: bigint) => void,
): Promise<HistoryEntry[]> {
  const latest = await client.getBlockNumber();
  const entries: HistoryEntry[] = [];
  const seen = new Set<string>();
  let scanned = 0n;

  let toBlock = latest;
  while (scanned < MAX_SCAN_BLOCKS && entries.length < MAX_ENTRIES) {
    const fromBlock =
      toBlock - LOG_CHUNK_BLOCKS + 1n > 0n
        ? toBlock - LOG_CHUNK_BLOCKS + 1n
        : 0n;

    const [outLogs, inLogs] = await Promise.all([
      client.getLogs({
        address: TUSD8_ADDRESS,
        event: transferEventAbi[0],
        args: { from: account },
        fromBlock,
        toBlock,
      }),
      client.getLogs({
        address: TUSD8_ADDRESS,
        event: transferEventAbi[0],
        args: { to: account },
        fromBlock,
        toBlock,
      }),
    ]);

    for (const log of [...outLogs, ...inLogs]) {
      if (!log.transactionHash || log.blockNumber == null) continue;
      const key = `${log.transactionHash}:${log.logIndex}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const from = log.args.from as Address;
      const to = log.args.to as Address;
      const outgoing = from.toLowerCase() === account.toLowerCase();
      entries.push({
        hash: log.transactionHash,
        logIndex: log.logIndex ?? 0,
        blockNumber: log.blockNumber,
        from,
        to,
        value: (log.args.value as bigint) ?? 0n,
        direction: outgoing ? 'out' : 'in',
        counterparty: outgoing ? to : from,
        timestamp: null,
      });
    }

    scanned += toBlock - fromBlock + 1n;
    onProgress?.(scanned);
    if (fromBlock === 0n) break;
    toBlock = fromBlock - 1n;
  }

  entries.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber)
      return a.blockNumber > b.blockNumber ? -1 : 1;
    return b.logIndex - a.logIndex;
  });

  const shown = entries.slice(0, MAX_ENTRIES);

  // Resolve block timestamps only for the entries we actually display.
  const uniqueBlocks = [...new Set(shown.map((e) => e.blockNumber))];
  const timestamps = new Map<bigint, bigint>();
  await Promise.all(
    uniqueBlocks.map(async (blockNumber) => {
      try {
        const block = await client.getBlock({ blockNumber });
        timestamps.set(blockNumber, block.timestamp);
      } catch {
        /* timestamp stays null; the UI falls back to the block number */
      }
    }),
  );
  for (const entry of shown) {
    entry.timestamp = timestamps.get(entry.blockNumber) ?? null;
  }

  return shown;
}
