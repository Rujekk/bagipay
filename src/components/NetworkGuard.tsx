'use client';

import { AlertTriangle, ArrowRightLeft, Loader2 } from 'lucide-react';
import { useAccount, useSwitchChain } from 'wagmi';
import { aevumTestnet, CHAIN_ID } from '@/lib/aevum';
import { humanizeError } from '@/lib/useTransfer';

/**
 * Network guard: when the wallet sits on any chain other than Aevum
 * Testnet (44005), show a prominent one-click switch/add-network banner.
 * wagmi's switchChain falls back to wallet_addEthereumChain automatically
 * when the wallet does not know the chain yet.
 */
export default function NetworkGuard() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();

  if (!isConnected || chainId === CHAIN_ID) return null;

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
        <p className="min-w-52 flex-1 text-sm">
          <strong>Wrong network.</strong>{' '}
          <span className="text-muted">
            BagiPay runs on {aevumTestnet.name} (chain {CHAIN_ID}). Switch to
            keep your balances and payments on the right chain.
          </span>
          {error && (
            <span className="mt-0.5 block text-danger">
              {humanizeError(error)}
            </span>
          )}
        </p>
        <button
          type="button"
          className="btn-primary !py-2"
          disabled={isPending}
          onClick={() => switchChain({ chainId: CHAIN_ID })}
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRightLeft className="h-4 w-4" />
          )}
          Switch to Aevum Testnet
        </button>
      </div>
    </div>
  );
}
