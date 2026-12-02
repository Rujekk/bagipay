'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Link2, QrCode } from 'lucide-react';
import { useAccount } from 'wagmi';
import { checksumAddress, formatTusd8, parseTusd8Input } from '@/lib/format';
import QrImage from './QrImage';

/** Build a BagiPay payment link understood by the /pay checkout page. */
export function buildPayLink(params: {
  to: string;
  amountMicro?: bigint | null;
  note?: string;
}): string {
  const url = new URL('/pay', window.location.origin);
  url.searchParams.set('to', params.to);
  if (params.amountMicro && params.amountMicro > 0n) {
    url.searchParams.set('amount', formatTusd8(params.amountMicro));
  }
  if (params.note?.trim()) {
    url.searchParams.set('note', params.note.trim());
  }
  return url.toString();
}

export function CopyButton({ text, label = 'Copy link' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {copied ? (
        <Check className="h-4 w-4 text-accent" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
      {copied ? 'Copied' : label}
    </button>
  );
}

/**
 * Merchant mode: describe what you're charging for and BagiPay mints a
 * shareable payment link + QR code. Whoever opens it lands on the /pay
 * checkout with everything pre-filled.
 */
export default function RequestForm() {
  const { address: account } = useAccount();
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const effectivePayee = payee.trim() || account || '';
  const payeeChecksum = useMemo(
    () => (effectivePayee ? checksumAddress(effectivePayee) : null),
    [effectivePayee],
  );
  const amountMicro = useMemo(() => parseTusd8Input(amount), [amount]);
  const amountInvalid =
    amount.trim() !== '' && (amountMicro === null || amountMicro <= 0n);

  const link = useMemo(() => {
    if (!payeeChecksum) return null;
    return buildPayLink({ to: payeeChecksum, amountMicro, note });
  }, [payeeChecksum, amountMicro, note]);

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-tight">
          Request a payment
        </h2>
        <p className="text-sm text-muted">
          Merchant mode — generate a payment link &amp; QR code. The payer
          opens it and checks out in one click.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="req-to">
            Paid to (your address)
          </label>
          <input
            id="req-to"
            className="input font-mono"
            placeholder={account ?? 'Connect a wallet or paste an address'}
            spellCheck={false}
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
          />
          {effectivePayee && !payeeChecksum && (
            <p className="mt-1.5 text-xs text-danger">
              That is not a valid Ethereum address.
            </p>
          )}
          {account && !payee && (
            <p className="mt-1.5 text-xs text-muted">
              Using your connected wallet address.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="req-amount">
              Amount (tUSD8, optional)
            </label>
            <input
              id="req-amount"
              className="input"
              inputMode="decimal"
              placeholder="e.g. 1.5"
              value={amount}
              aria-invalid={amountInvalid}
              onChange={(e) => setAmount(e.target.value)}
            />
            {amountInvalid && (
              <p className="mt-1.5 text-xs text-danger">
                Enter an amount greater than 0.
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="req-note">
              Item / description
            </label>
            <input
              id="req-note"
              className="input"
              placeholder="e.g. Coffee"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        {link ? (
          <div className="card-flat animate-fade-up p-4">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <QrImage value={link} size={168} label="Payment QR code" />
              <div className="min-w-0 flex-1 space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <QrCode className="h-4 w-4 text-accent" />
                  Payment link ready
                </p>
                <p className="break-all rounded-lg bg-[var(--bg)]/60 p-2.5 font-mono text-xs leading-relaxed">
                  {link}
                </p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={link} />
                  <a href={link} target="_blank" rel="noreferrer" className="btn-ghost">
                    <Link2 className="h-4 w-4" />
                    Open checkout
                  </a>
                </div>
                <p className="text-xs text-muted">
                  Anyone with this link can pay{' '}
                  {amountMicro ? `${formatTusd8(amountMicro)} tUSD8 ` : ''}
                  to {payeeChecksum?.slice(0, 10)}… — the amount and note are
                  pre-filled, the payer just signs.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="card-flat p-4 text-sm text-muted">
            Add a valid recipient address to generate your payment link and QR
            code.
          </div>
        )}
      </div>
    </div>
  );
}
