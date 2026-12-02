'use client';

import { CheckCircle2, ExternalLink, Printer, X } from 'lucide-react';
import { explorerAddressUrl, explorerTxUrl } from '@/lib/aevum';
import { formatDateTime, formatTusd8 } from '@/lib/format';
import type { HistoryEntry } from '@/lib/history';

export interface ReceiptData {
  hash: string;
  from: string;
  to: string;
  value: bigint;
  blockNumber?: bigint | null;
  timestamp?: bigint | null;
  memo?: string | null;
  status: 'confirmed';
}

/** Printable digital receipt for a single tUSD8 transfer. */
export default function ReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const rows: Array<[string, React.ReactNode]> = [
    ['Status', 'Confirmed on Aevum Testnet'],
    ['Amount', `${formatTusd8(receipt.value)} tUSD8`],
    ['From', receipt.from],
    ['To', receipt.to],
    ['Transaction hash', receipt.hash],
    [
      'Block',
      receipt.blockNumber != null ? receipt.blockNumber.toString() : '—',
    ],
    [
      'Time',
      receipt.timestamp != null
        ? formatDateTime(receipt.timestamp)
        : 'See explorer',
    ],
  ];
  if (receipt.memo) rows.splice(2, 0, ['Note', receipt.memo]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction receipt"
      onClick={onClose}
    >
      <div
        className="card receipt-print w-full max-w-lg animate-fade-up p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-500/15">
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            </span>
            <div>
              <h3 className="text-base font-bold leading-tight">
                BagiPay Receipt
              </h3>
              <p className="text-xs text-muted">
                tUSD8 transfer · QDay Aevum Testnet (44005)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost no-print !p-2"
            onClick={onClose}
            aria-label="Close receipt"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 space-y-2.5 text-sm">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-2 last:border-0"
            >
              <dt className="shrink-0 text-muted">{label}</dt>
              <dd className="break-all text-right font-medium [overflow-wrap:anywhere]">
                {typeof value === 'string' && value.startsWith('0x') ? (
                  <span className="font-mono text-[13px]">{value}</span>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div className="no-print mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          <a
            className="btn-ghost"
            href={explorerTxUrl(receipt.hash)}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="h-4 w-4" />
            Explorer
          </a>
          <a
            className="btn-ghost"
            href={explorerAddressUrl(receipt.to)}
            target="_blank"
            rel="noreferrer"
          >
            Recipient
          </a>
        </div>
      </div>
    </div>
  );
}

// Keep HistoryEntry compatible with ReceiptData at call sites.
export function entryToReceipt(entry: HistoryEntry, memo?: string | null): ReceiptData {
  return {
    hash: entry.hash,
    from: entry.from,
    to: entry.to,
    value: entry.value,
    blockNumber: entry.blockNumber,
    timestamp: entry.timestamp,
    memo: memo ?? null,
    status: 'confirmed',
  };
}
