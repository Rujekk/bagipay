'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Loader2,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import { useAccount, usePublicClient } from 'wagmi';
import {
  scanHistory,
  MAX_SCAN_BLOCKS,
  type HistoryEntry,
} from '@/lib/history';
import { formatDateTime, formatTusd8, shortAddress } from '@/lib/format';
import { getMemo } from '@/lib/localStore';
import ReceiptModal, { entryToReceipt, type ReceiptData } from './ReceiptModal';

function SkeletonRows() {
  return (
    <div className="space-y-2.5" aria-label="Loading history">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card-flat flex items-center gap-3 p-3.5">
          <div className="skeleton h-9 w-9 !rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-40" />
            <div className="skeleton h-3 w-24" />
          </div>
          <div className="skeleton h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function HistoryList() {
  const { address: account, isConnected } = useAccount();
  const publicClient = usePublicClient();

  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(0n);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const load = useCallback(async () => {
    if (!publicClient || !account) return;
    setLoading(true);
    setError(null);
    setScanned(0n);
    try {
      const result = await scanHistory(publicClient, account, setScanned);
      setEntries(result);
    } catch {
      setError(
        'Could not load history from the Aevum RPC. Check your connection and try again.',
      );
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [publicClient, account]);

  useEffect(() => {
    if (isConnected && account) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, account]);

  if (!isConnected) {
    return (
      <div className="card p-6 text-center sm:p-8">
        <h2 className="text-lg font-semibold">Connect your wallet</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
          Your tUSD8 transfer history is read straight from the Aevum chain —
          connect to see it.
        </p>
      </div>
    );
  }

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <History className="h-5 w-5 text-accent" />
            Transaction history
          </h2>
          <p className="text-sm text-muted">
            Read live from tUSD8 Transfer events on Aevum (scanned in
            1,000-block windows, up to {MAX_SCAN_BLOCKS.toLocaleString()}{' '}
            blocks back).
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost shrink-0"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Refresh
        </button>
      </div>

      {loading && entries === null && <SkeletonRows />}

      {loading && (
        <p className="mb-3 flex items-center gap-2 text-xs text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Scanning the chain… {scanned.toLocaleString()} blocks checked so far
        </p>
      )}

      {error && (
        <div className="card-flat mb-3 p-3.5 text-sm text-danger">{error}</div>
      )}

      {entries !== null && entries.length === 0 && !loading && (
        <div className="card-flat p-6 text-center text-sm text-muted">
          No tUSD8 transfers found for this wallet in the scanned range. Send
          or receive a payment and it will show up here.
        </div>
      )}

      {entries && entries.length > 0 && (
        <ul className="space-y-2.5">
          {entries.map((entry) => {
            const memo = getMemo(entry.hash);
            const incoming = entry.direction === 'in';
            return (
              <li
                key={`${entry.hash}:${entry.logIndex}`}
                className="card-flat flex items-center gap-3 p-3.5"
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                    incoming
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-sky-500/15 text-sky-500'
                  }`}
                >
                  {incoming ? (
                    <ArrowDownLeft className="h-5 w-5" />
                  ) : (
                    <ArrowUpRight className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {incoming ? 'Received from ' : 'Sent to '}
                    <span className="font-mono">
                      {shortAddress(entry.counterparty)}
                    </span>
                    {memo && <span className="text-muted"> · {memo}</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {entry.timestamp !== null
                      ? formatDateTime(entry.timestamp)
                      : `Block ${entry.blockNumber.toString()}`}
                    {' · '}Block {entry.blockNumber.toString()}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-sm font-semibold ${
                    incoming ? 'text-emerald-500' : ''
                  }`}
                >
                  {incoming ? '+' : '−'}
                  {formatTusd8(entry.value)} tUSD8
                </span>
                <button
                  type="button"
                  className="btn-ghost shrink-0 !p-2"
                  aria-label="Open receipt"
                  onClick={() => setReceipt(entryToReceipt(entry, memo))}
                >
                  <ReceiptText className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {receipt && (
        <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
      )}
    </div>
  );
}
