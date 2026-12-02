'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, BadgeCheck, ShieldCheck, Wallet } from 'lucide-react';
import { useAccount, useBalance, useReadContract } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { TUSD8_ADDRESS, tusd8Abi, explorerTxUrl } from '@/lib/aevum';
import {
  checksumAddress,
  formatTusd8,
  parseTusd8Input,
  shortAddress,
} from '@/lib/format';
import { useTokenTransfer } from '@/lib/useTransfer';
import TxStatus from './TxStatus';
import ReceiptModal, { type ReceiptData } from './ReceiptModal';

/**
 * Checkout page behind every BagiPay payment link / QR code:
 *   /pay?to=0x…&amount=1.5&note=Coffee
 * Everything is pre-filled from the URL; the payer just signs.
 */
export default function PayCheckout() {
  const params = useSearchParams();
  const { address: account, isConnected, chainId } = useAccount();
  const transfer = useTokenTransfer();
  const [showReceipt, setShowReceipt] = useState(false);

  const toParam = params.get('to') ?? '';
  const amountParam = params.get('amount') ?? '';
  const note = params.get('note') ?? '';

  const to = useMemo(() => checksumAddress(toParam), [toParam]);
  const [amountInput, setAmountInput] = useState(amountParam);
  const amountMicro = useMemo(
    () => parseTusd8Input(amountInput),
    [amountInput],
  );
  const amountLocked = amountParam !== '';

  useEffect(() => {
    setAmountInput(amountParam);
  }, [amountParam]);

  const { data: tokenBalance } = useReadContract({
    address: TUSD8_ADDRESS,
    abi: tusd8Abi,
    functionName: 'balanceOf',
    args: account ? [account] : undefined,
    query: { enabled: !!account },
  });
  const { data: gasBalance } = useBalance({
    address: account,
    query: { enabled: !!account },
  });

  const insufficientToken =
    amountMicro !== null &&
    tokenBalance !== undefined &&
    amountMicro > (tokenBalance as bigint);
  const noGas = gasBalance !== undefined && gasBalance.value === 0n;
  const selfPay =
    !!to && !!account && to.toLowerCase() === account.toLowerCase();

  const canPay =
    isConnected &&
    chainId === 44005 &&
    !!to &&
    !selfPay &&
    amountMicro !== null &&
    amountMicro > 0n &&
    !insufficientToken &&
    !noGas &&
    !transfer.isBusy;

  const receiptData: ReceiptData | null =
    transfer.status === 'confirmed' && transfer.hash && to && amountMicro
      ? {
          hash: transfer.hash,
          from: account ?? '',
          to,
          value: amountMicro,
          blockNumber: transfer.receipt?.blockNumber ?? null,
          timestamp: null,
          memo: note || null,
          status: 'confirmed',
        }
      : null;

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to BagiPay
      </Link>

      <div className="card animate-fade-up p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight">Checkout</h1>
            <p className="flex items-center gap-1 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              BagiPay payment link · Aevum Testnet
            </p>
          </div>
        </div>

        {!to ? (
          <div className="card-flat p-4 text-sm text-danger">
            This payment link is invalid — it has no valid recipient address.
            Ask the sender for a fresh link.
          </div>
        ) : (
          <div className="space-y-4">
            <dl className="space-y-3 text-sm">
              <div className="card-flat flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="text-muted">Pay to</dt>
                <dd className="font-mono text-[13px]" title={to}>
                  {shortAddress(to)}
                  {selfPay && (
                    <span className="ml-2 text-warning">(your address)</span>
                  )}
                </dd>
              </div>
              {note && (
                <div className="card-flat flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted">For</dt>
                  <dd className="font-medium">{note}</dd>
                </div>
              )}
            </dl>

            <div>
              <label className="label" htmlFor="pay-amount">
                Amount (tUSD8)
              </label>
              <input
                id="pay-amount"
                className="input text-lg font-semibold"
                inputMode="decimal"
                value={amountInput}
                disabled={amountLocked}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0.0"
              />
              {amountLocked && (
                <p className="mt-1.5 text-xs text-muted">
                  Amount set by the payment link.
                </p>
              )}
              {insufficientToken && (
                <p className="mt-1.5 text-xs text-danger">
                  Insufficient tUSD8 — your balance is{' '}
                  {formatTusd8(tokenBalance as bigint)} tUSD8.
                </p>
              )}
              {noGas && (
                <p className="mt-1.5 text-xs text-danger">
                  You have no tQDAY for the network fee — grab some from the
                  faucet (Discord link in the top bar of the home page).
                </p>
              )}
              {selfPay && (
                <p className="mt-1.5 text-xs text-warning">
                  This link pays your own wallet, so there is nothing to check
                  out.
                </p>
              )}
            </div>

            {!isConnected ? (
              <div className="flex flex-col items-center gap-3 py-2">
                <p className="text-sm text-muted">
                  Connect your wallet to complete this payment.
                </p>
                <ConnectButton />
              </div>
            ) : chainId !== 44005 ? (
              <p className="card-flat p-3.5 text-sm text-warning">
                Switch to Aevum Testnet (chain 44005) using the banner above
                to pay.
              </p>
            ) : (
              <button
                type="button"
                className="btn-primary w-full !py-3 text-[15px]"
                disabled={!canPay}
                onClick={() => to && amountMicro && transfer.pay(to, amountMicro)}
              >
                <BadgeCheck className="h-4 w-4" />
                {transfer.isBusy
                  ? 'Processing…'
                  : amountMicro
                    ? `Pay ${formatTusd8(amountMicro)} tUSD8`
                    : 'Pay'}
              </button>
            )}

            <TxStatus
              status={transfer.status}
              hash={transfer.hash}
              error={transfer.error}
            />

            {receiptData && (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-ghost flex-1"
                  onClick={() => setShowReceipt(true)}
                >
                  View receipt
                </button>
                <a
                  className="btn-ghost flex-1"
                  href={explorerTxUrl(receiptData.hash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on explorer
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {showReceipt && receiptData && (
        <ReceiptModal
          receipt={receiptData}
          onClose={() => setShowReceipt(false)}
        />
      )}
    </main>
  );
}
