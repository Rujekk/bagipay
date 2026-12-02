'use client';

import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, PenLine, XCircle } from 'lucide-react';
import type { TransferStatus } from '@/lib/useTransfer';
import { explorerTxUrl } from '@/lib/aevum';

/**
 * Transaction lifecycle display shared by Send and the /pay checkout:
 * idle -> signing -> pending on Aevum -> confirmed (animated check).
 */
export default function TxStatus({
  status,
  hash,
  error,
}: {
  status: TransferStatus;
  hash?: `0x${string}`;
  error?: string | null;
}) {
  if (status === 'idle') return null;

  return (
    <div className="card-flat animate-fade-up p-3.5 text-sm" role="status">
      {status === 'signing' && (
        <p className="flex items-center gap-2.5">
          <PenLine className="h-4 w-4 shrink-0 text-accent" />
          <span>
            <strong>Signing…</strong>{' '}
            <span className="text-muted">
              Confirm the transfer in your wallet.
            </span>
          </span>
        </p>
      )}

      {status === 'pending' && (
        <p className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />
          <span>
            <strong>Pending on Aevum…</strong>{' '}
            <span className="text-muted">
              Waiting for the block to confirm.
            </span>
          </span>
        </p>
      )}

      {status === 'confirmed' && (
        <p className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 animate-pop-in place-items-center rounded-full bg-emerald-500/15">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </span>
          <span>
            <strong>Payment confirmed.</strong>{' '}
            <span className="text-muted">The tUSD8 has landed on-chain.</span>
          </span>
        </p>
      )}

      {status === 'error' && (
        <p className="flex items-start gap-2.5">
          {error?.toLowerCase().includes('tqday') ||
          error?.toLowerCase().includes('tusd8') ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          )}
          <span className="text-danger">{error ?? 'Transaction failed.'}</span>
        </p>
      )}

      {hash && status !== 'error' && (
        <a
          href={explorerTxUrl(hash)}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 pl-9 font-mono text-xs text-accent hover:underline"
        >
          {hash.slice(0, 14)}…{hash.slice(-8)}
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}
