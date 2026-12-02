'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { Droplets, Moon, Sun, Wallet } from 'lucide-react';
import { useAccount, useBalance, useReadContract } from 'wagmi';
import { FAUCET_DISCORD_URL, TUSD8_ADDRESS, tusd8Abi } from '@/lib/aevum';
import { formatTqday, formatTusd8 } from '@/lib/format';
import { useTheme } from './Providers';

export default function Navbar() {
  const { mode, toggle } = useTheme();
  const { address, isConnected, chainId } = useAccount();

  const { data: gasBalance } = useBalance({
    address,
    query: { enabled: isConnected },
  });

  const { data: tokenBalance } = useReadContract({
    address: TUSD8_ADDRESS,
    abi: tusd8Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: isConnected && !!address },
  });

  const wrongChain = isConnected && chainId !== 44005;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        {/* Brand */}
        <a href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
            <Wallet className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-[17px] font-bold tracking-tight">
              BagiPay
            </span>
            <span className="block text-[11px] font-medium text-muted">
              Pay &amp; Split on Aevum
            </span>
          </span>
        </a>

        <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Live balances */}
          {isConnected && !wrongChain && (
            <div className="card-flat hidden items-center gap-3 px-3 py-1.5 text-[13px] font-medium md:flex">
              <span title="Gas balance">
                <span className="text-muted">tQDAY </span>
                {gasBalance ? formatTqday(gasBalance.value) : '…'}
              </span>
              <span className="h-4 w-px bg-[var(--border)]" />
              <span title="Payment balance">
                <span className="text-muted">tUSD8 </span>
                {tokenBalance !== undefined
                  ? formatTusd8(tokenBalance as bigint)
                  : '…'}
              </span>
            </div>
          )}

          <a
            href={FAUCET_DISCORD_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost !px-3 !py-2 text-[13px]"
          >
            <Droplets className="h-4 w-4 text-accent" />
            <span className="hidden sm:inline">Get Testnet Tokens</span>
            <span className="sm:hidden">Faucet</span>
          </a>

          <button
            type="button"
            onClick={toggle}
            className="btn-ghost !p-2"
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {mode === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <ConnectButton
            showBalance={false}
            chainStatus="icon"
            accountStatus={{ smallScreen: 'avatar', largeScreen: 'address' }}
          />
        </div>
      </div>
    </header>
  );
}
