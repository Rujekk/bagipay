'use client';

import { useEffect, useMemo, useState } from 'react';
import { Fuel, SendHorizonal } from 'lucide-react';
import {
  useAccount,
  useBalance,
  usePublicClient,
  useReadContract,
} from 'wagmi';
import { TUSD8_ADDRESS, tusd8Abi } from '@/lib/aevum';
import {
  checksumAddress,
  formatTqday,
  formatTusd8,
  parseTusd8Input,
} from '@/lib/format';
import { saveMemo, saveSentRecord } from '@/lib/localStore';
import { useTokenTransfer } from '@/lib/useTransfer';
import TxStatus from './TxStatus';

const PRESETS = ['0.5', '1', '2', '5'];

export default function SendForm() {
  const { address: account, isConnected, chainId } = useAccount();
  const publicClient = usePublicClient();
  const transfer = useTokenTransfer();

  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const [touched, setTouched] = useState(false);
  const [feeEstimate, setFeeEstimate] = useState<bigint | null>(null);
  const [feeError, setFeeError] = useState(false);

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

  const to = useMemo(() => checksumAddress(recipient), [recipient]);
  const amountMicro = useMemo(() => parseTusd8Input(amount), [amount]);

  const recipientInvalid = recipient.trim() !== '' && to === null;
  const selfSend =
    !!to && !!account && to.toLowerCase() === account.toLowerCase();
  const amountInvalid =
    amount.trim() !== '' && (amountMicro === null || amountMicro <= 0n);
  const insufficientToken =
    amountMicro !== null &&
    tokenBalance !== undefined &&
    amountMicro > (tokenBalance as bigint);
  const insufficientGas =
    feeEstimate !== null &&
    gasBalance !== undefined &&
    gasBalance.value < feeEstimate;

  // Live gas estimate (legacy gas price, like the network's own tooling).
  useEffect(() => {
    let cancelled = false;
    setFeeError(false);
    if (!publicClient || !account || !to || !amountMicro || amountMicro <= 0n) {
      setFeeEstimate(null);
      return;
    }
    (async () => {
      try {
        const [gas, gasPrice] = await Promise.all([
          publicClient.estimateContractGas({
            address: TUSD8_ADDRESS,
            abi: tusd8Abi,
            functionName: 'transfer',
            args: [to, amountMicro],
            account,
          }),
          publicClient.getGasPrice(),
        ]);
        if (!cancelled) setFeeEstimate(gas * gasPrice);
      } catch {
        if (!cancelled) {
          setFeeEstimate(null);
          setFeeError(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [publicClient, account, to, amountMicro]);

  // Persist memo + a local record once the payment confirms.
  useEffect(() => {
    if (transfer.status === 'confirmed' && transfer.hash && to && amountMicro) {
      saveMemo(transfer.hash, memo);
      saveSentRecord({
        hash: transfer.hash,
        to,
        amountMicro: amountMicro.toString(),
        memo,
        at: Date.now(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transfer.status, transfer.hash]);

  const canSend =
    isConnected &&
    chainId === 44005 &&
    !!to &&
    !selfSend &&
    amountMicro !== null &&
    amountMicro > 0n &&
    !insufficientToken &&
    !insufficientGas &&
    !transfer.isBusy;

  const onSend = () => {
    setTouched(true);
    if (!to || !amountMicro) return;
    void transfer.pay(to, amountMicro);
  };

  if (!isConnected) {
    return (
      <div className="card p-6 text-center sm:p-8">
        <h2 className="text-lg font-semibold">Connect your wallet</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
          Connect a wallet on the Aevum Testnet to send tUSD8. New here? Grab
          testnet tokens from the faucet link in the top bar.
        </p>
      </div>
    );
  }

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Send tUSD8</h2>
          <p className="text-sm text-muted">
            Instant peer-to-peer payment on Aevum Testnet.
          </p>
        </div>
        <div className="card-flat px-3 py-1.5 text-right">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Balance
          </p>
          <p className="text-sm font-semibold">
            {tokenBalance !== undefined
              ? `${formatTusd8(tokenBalance as bigint)} tUSD8`
              : '…'}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="send-to">
            Recipient address
          </label>
          <input
            id="send-to"
            className="input font-mono"
            placeholder="0x…"
            spellCheck={false}
            value={recipient}
            aria-invalid={recipientInvalid || (touched && !to)}
            onChange={(e) => setRecipient(e.target.value)}
          />
          {recipientInvalid && (
            <p className="mt-1.5 text-xs text-danger">
              That is not a valid Ethereum address.
            </p>
          )}
          {selfSend && (
            <p className="mt-1.5 text-xs text-warning">
              This is your own address — sending to yourself just burns gas.
            </p>
          )}
          {to && !selfSend && (
            <p className="mt-1.5 font-mono text-xs text-muted">
              Checksummed: {to}
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="send-amount">
            Amount (tUSD8)
          </label>
          <div className="flex gap-2">
            <input
              id="send-amount"
              className="input"
              inputMode="decimal"
              placeholder="0.0"
              value={amount}
              aria-invalid={amountInvalid}
              onChange={(e) => setAmount(e.target.value)}
            />
            <button
              type="button"
              className="btn-ghost shrink-0"
              onClick={() =>
                tokenBalance !== undefined &&
                setAmount(formatTusd8(tokenBalance as bigint))
              }
            >
              Max
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="chip"
                data-active={amount === preset}
                onClick={() => setAmount(preset)}
              >
                {preset} tUSD8
              </button>
            ))}
          </div>
          {amountInvalid && (
            <p className="mt-1.5 text-xs text-danger">
              Enter an amount greater than 0 (up to 6 decimals).
            </p>
          )}
          {insufficientToken && (
            <p className="mt-1.5 text-xs text-danger">
              Insufficient tUSD8 — your balance is{' '}
              {formatTusd8(tokenBalance as bigint)} tUSD8.
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="send-memo">
            Memo (optional)
          </label>
          <input
            id="send-memo"
            className="input"
            placeholder="e.g. Lunch, invoice #42…"
            maxLength={80}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-muted">
            Stored in this browser and attached to the receipt in your
            history. Payment links carry the note in the URL instead.
          </p>
        </div>

        <div className="card-flat flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]">
          <Fuel className="h-4 w-4 shrink-0 text-muted" />
          {feeEstimate !== null ? (
            <span>
              Estimated network fee:{' '}
              <strong>~{formatTqday(feeEstimate)} tQDAY</strong>
              <span className="text-muted">
                {' '}
                · your tQDAY balance:{' '}
                {gasBalance ? formatTqday(gasBalance.value) : '…'}
              </span>
            </span>
          ) : feeError ? (
            <span className="text-muted">
              Could not estimate the fee (the RPC may be busy) — your wallet
              will show the final fee before you sign.
            </span>
          ) : (
            <span className="text-muted">
              Enter a recipient and amount to estimate the network fee.
            </span>
          )}
        </div>
        {insufficientGas && (
          <p className="-mt-2 text-xs text-danger">
            Insufficient tQDAY for gas — top up from the faucet before sending.
          </p>
        )}

        <button
          type="button"
          className="btn-primary w-full !py-3 text-[15px]"
          disabled={!canSend}
          onClick={onSend}
        >
          <SendHorizonal className="h-4 w-4" />
          {transfer.isBusy
            ? 'Processing…'
            : `Send ${amountMicro ? `${formatTusd8(amountMicro)} ` : ''}tUSD8`}
        </button>

        <TxStatus
          status={transfer.status}
          hash={transfer.hash}
          error={transfer.error}
        />

        {transfer.status === 'confirmed' && (
          <button
            type="button"
            className="btn-ghost w-full"
            onClick={() => {
              transfer.reset();
              setAmount('');
              setMemo('');
              setTouched(false);
            }}
          >
            Send another payment
          </button>
        )}
      </div>
    </div>
  );
}
