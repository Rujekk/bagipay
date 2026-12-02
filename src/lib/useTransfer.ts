'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  usePublicClient,
  useWaitForTransactionReceipt,
  useWriteContract,
} from 'wagmi';
import { BaseError } from 'viem';
import { TUSD8_ADDRESS, tusd8Abi } from './aevum';

export type TransferStatus =
  | 'idle'
  | 'signing'
  | 'pending'
  | 'confirmed'
  | 'error';

/** Turn raw wallet/RPC errors into something a human can act on. */
export function humanizeError(err: unknown): string {
  const raw =
    err instanceof BaseError
      ? err.shortMessage
      : err instanceof Error
        ? err.message
        : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('user rejected') || lower.includes('user denied')) {
    return 'You rejected the transaction in your wallet. Nothing was sent.';
  }
  if (lower.includes('insufficient funds')) {
    return 'Not enough tQDAY in your wallet to pay the network fee.';
  }
  if (lower.includes('transfer amount exceeds balance')) {
    return 'Not enough tUSD8 balance for this payment.';
  }
  if (lower.includes('exceeds balance')) {
    return 'Amount exceeds your available balance.';
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}…` : raw;
}

/**
 * Shared tUSD8 transfer flow used by the Send form and the /pay checkout.
 *
 * Aevum note: an explicit `gasPrice` is pinned so viem builds a legacy
 * (type 0) transaction, matching the network's tooling. The gas price is
 * read live from the RPC (~1 gwei).
 */
export function useTokenTransfer() {
  const publicClient = usePublicClient();
  const [error, setError] = useState<string | null>(null);
  const lastArgs = useRef<{ to: `0x${string}`; amount: bigint } | null>(null);

  const {
    writeContract,
    data: hash,
    isPending: isSigning,
    error: writeError,
    reset: resetWrite,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    data: receipt,
  } = useWaitForTransactionReceipt({ hash });

  const pay = useCallback(
    async (to: `0x${string}`, amount: bigint) => {
      setError(null);
      resetWrite(); // clear any previous hash/status before a fresh send
      lastArgs.current = { to, amount };
      try {
        const gasPrice = publicClient
          ? await publicClient.getGasPrice()
          : undefined;
        writeContract({
          address: TUSD8_ADDRESS,
          abi: tusd8Abi,
          functionName: 'transfer',
          args: [to, amount],
          gasPrice,
        });
      } catch (err) {
        setError(humanizeError(err));
      }
    },
    [publicClient, writeContract, resetWrite],
  );

  // Surface writeContract failures (rejection, insufficient funds, …).
  useEffect(() => {
    if (writeError) setError(humanizeError(writeError));
  }, [writeError]);

  const status: TransferStatus = error
    ? 'error'
    : isConfirmed
      ? 'confirmed'
      : hash
        ? 'pending'
        : isSigning || isConfirming
          ? 'signing'
          : 'idle';

  const reset = useCallback(() => {
    setError(null);
    resetWrite();
  }, [resetWrite]);

  return {
    pay,
    status,
    hash,
    receipt,
    error,
    reset,
    isBusy: status === 'signing' || status === 'pending',
  };
}
