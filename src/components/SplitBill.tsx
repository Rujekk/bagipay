'use client';

import { useMemo, useState } from 'react';
import { Percent, Plus, Split, Trash2, Users } from 'lucide-react';
import { useAccount } from 'wagmi';
import { checksumAddress, formatTusd8, parseTusd8Input, shortAddress } from '@/lib/format';
import QrImage from './QrImage';
import { buildPayLink, CopyButton } from './RequestForm';

interface Participant {
  id: number;
  address: string;
  percent: string;
}

let nextId = 3;

/**
 * Per-person shares in tUSD8 micro-units (bigint, 6 decimals) always add
 * back up to exactly the total:
 *  - equal: floor division, the first `remainder` people absorb +1 micro.
 *  - custom: floor(total * pct), then the rounding dust goes to the
 *    largest share so nothing is lost or invented.
 */
function equalShares(total: bigint, n: number): bigint[] {
  const count = BigInt(n);
  const base = total / count;
  let remainder = total - base * count;
  return Array.from({ length: n }, () => {
    const extra = remainder > 0n ? 1n : 0n;
    if (remainder > 0n) remainder -= 1n;
    return base + extra;
  });
}

function customShares(total: bigint, percentsBp: number[]): bigint[] {
  const shares = percentsBp.map(
    (bp) => (total * BigInt(bp)) / 10_000n,
  );
  const assigned = shares.reduce((a, b) => a + b, 0n);
  const dust = total - assigned;
  if (dust !== 0n && shares.length > 0) {
    let largest = 0;
    for (let i = 1; i < shares.length; i++) {
      if (shares[i] > shares[largest]) largest = i;
    }
    shares[largest] += dust;
  }
  return shares;
}

export default function SplitBill() {
  const { address: account } = useAccount();
  const [title, setTitle] = useState('');
  const [total, setTotal] = useState('');
  const [mode, setMode] = useState<'equal' | 'custom'>('equal');
  const [participants, setParticipants] = useState<Participant[]>([
    { id: 1, address: '', percent: '50' },
    { id: 2, address: '', percent: '50' },
  ]);
  const [generated, setGenerated] = useState(false);

  const totalMicro = useMemo(() => parseTusd8Input(total), [total]);
  const totalValid = totalMicro !== null && totalMicro > 0n;

  const parsed = participants.map((p) => ({
    ...p,
    checksum: p.address.trim() ? checksumAddress(p.address) : null,
    addressInvalid: p.address.trim() !== '' && !checksumAddress(p.address),
    percentValue: Number(p.percent),
  }));

  const percentSumBp = parsed.reduce(
    (sum, p) => sum + Math.round((Number.isFinite(p.percentValue) ? p.percentValue : 0) * 100),
    0,
  );
  const percentOk = mode === 'equal' || percentSumBp === 10_000;

  const allAddressesValid =
    parsed.length >= 2 && parsed.every((p) => p.checksum !== null);

  const shares = useMemo(() => {
    if (!totalValid || !allAddressesValid || !percentOk) return null;
    if (mode === 'equal') return equalShares(totalMicro, parsed.length);
    return customShares(
      totalMicro,
      parsed.map((p) => Math.round(p.percentValue * 100)),
    );
  }, [totalValid, allAddressesValid, percentOk, mode, totalMicro, parsed]);

  const canGenerate =
    !!account && totalValid && allAddressesValid && percentOk;

  const update = (id: number, patch: Partial<Participant>) =>
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Split className="h-5 w-5 text-accent" />
          Split a bill
        </h2>
        <p className="text-sm text-muted">
          Split a tUSD8 total between 2–4 people. Everyone gets their own
          payment link &amp; QR code to pay their share back to you.
        </p>
      </div>

      {!account && (
        <div className="card-flat mb-4 p-3.5 text-sm text-warning">
          Connect your wallet first — share links pay your address.
        </div>
      )}

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="split-title">
              What is this for?
            </label>
            <input
              id="split-title"
              className="input"
              placeholder="e.g. Team dinner"
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="split-total">
              Total amount (tUSD8)
            </label>
            <input
              id="split-total"
              className="input"
              inputMode="decimal"
              placeholder="e.g. 5"
              value={total}
              aria-invalid={total.trim() !== '' && !totalValid}
              onChange={(e) => setTotal(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="label !mb-0">Split mode</span>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              className="chip"
              data-active={mode === 'equal'}
              onClick={() => setMode('equal')}
            >
              <Users className="mr-1 inline h-3.5 w-3.5" />
              Equal
            </button>
            <button
              type="button"
              className="chip"
              data-active={mode === 'custom'}
              onClick={() => setMode('custom')}
            >
              <Percent className="mr-1 inline h-3.5 w-3.5" />
              Custom %
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {parsed.map((p, i) => (
            <div key={p.id} className="flex items-start gap-2">
              <span className="card-flat mt-0.5 grid h-10 w-10 shrink-0 place-items-center text-sm font-semibold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <input
                  className="input font-mono"
                  placeholder={`Participant ${i + 1} wallet address`}
                  spellCheck={false}
                  value={p.address}
                  aria-invalid={p.addressInvalid}
                  onChange={(e) => update(p.id, { address: e.target.value })}
                />
                {p.addressInvalid && (
                  <p className="mt-1 text-xs text-danger">Invalid address.</p>
                )}
              </div>
              {mode === 'custom' && (
                <div className="w-24 shrink-0">
                  <div className="relative">
                    <input
                      className="input pr-7"
                      inputMode="decimal"
                      value={p.percent}
                      aria-label={`Percent for participant ${i + 1}`}
                      onChange={(e) => update(p.id, { percent: e.target.value })}
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted">
                      %
                    </span>
                  </div>
                </div>
              )}
              {shares && (
                <span className="card-flat shrink-0 px-3 py-2.5 text-sm font-semibold">
                  {formatTusd8(shares[i])} tUSD8
                </span>
              )}
              <button
                type="button"
                className="btn-ghost mt-0.5 shrink-0 !p-2.5"
                aria-label={`Remove participant ${i + 1}`}
                disabled={participants.length <= 2}
                onClick={() =>
                  setParticipants((prev) => prev.filter((x) => x.id !== p.id))
                }
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            disabled={participants.length >= 4}
            onClick={() =>
              setParticipants((prev) => [
                ...prev,
                { id: nextId++, address: '', percent: '' },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Add person (max 4)
          </button>
          {mode === 'custom' && (
            <span
              className={`text-sm ${percentOk ? 'text-muted' : 'text-danger'}`}
            >
              Total: {(percentSumBp / 100).toFixed(2)}% — must equal 100%
            </span>
          )}
          {totalValid && shares && (
            <span className="ml-auto text-sm text-muted">
              Shares add up to exactly {formatTusd8(totalMicro)} tUSD8
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn-primary w-full !py-3 text-[15px]"
          disabled={!canGenerate}
          onClick={() => setGenerated(true)}
        >
          <Split className="h-4 w-4" />
          Generate share links
        </button>

        {generated && shares && account && (
          <div className="space-y-3">
            {parsed.map((p, i) => {
              const note = `Split: ${title.trim() || 'Shared bill'} (share ${i + 1}/${parsed.length})`;
              const link = buildPayLink({
                to: account,
                amountMicro: shares[i],
                note,
              });
              return (
                <div key={p.id} className="card-flat animate-fade-up p-4">
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <QrImage value={link} size={120} label={`QR for share ${i + 1}`} />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-semibold">
                        Share {i + 1} — {formatTusd8(shares[i])} tUSD8
                      </p>
                      <p className="text-xs text-muted">
                        For{' '}
                        <span className="font-mono">
                          {p.checksum ? shortAddress(p.checksum) : ''}
                        </span>{' '}
                        · pays you at{' '}
                        <span className="font-mono">{shortAddress(account)}</span>
                      </p>
                      <p className="break-all rounded-lg bg-[var(--bg)]/60 p-2 font-mono text-[11px] leading-relaxed">
                        {link}
                      </p>
                      <CopyButton text={link} label="Copy share link" />
                    </div>
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted">
              Send each person their own link. When they open it, the checkout
              is pre-filled with their exact share — they just sign.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
