'use client';

import { useState } from 'react';
import {
  History,
  Link2,
  SendHorizonal,
  Split,
  Zap,
} from 'lucide-react';
import SendForm from '@/components/SendForm';
import RequestForm from '@/components/RequestForm';
import SplitBill from '@/components/SplitBill';
import HistoryList from '@/components/HistoryList';

const TABS = [
  { id: 'send', label: 'Send', icon: SendHorizonal },
  { id: 'request', label: 'Request', icon: Link2 },
  { id: 'split', label: 'Split Bill', icon: Split },
  { id: 'history', label: 'History', icon: History },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function HomePage() {
  const [tab, setTab] = useState<TabId>('send');

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
      {/* Hero */}
      <section className="pb-7 pt-10 text-center sm:pt-14">
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-muted">
          <Zap className="h-3.5 w-3.5 text-accent" />
          QDay Aevum Testnet · Chain 44005
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Pay anyone.
          <br />
          <span className="bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
            Split anything.
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
          BagiPay is a decentralized payment app for tUSD8 on Aevum — send
          money in seconds, request payments with a link or QR code, and split
          group bills down to the last micro-cent. No accounts, no middlemen,
          every payment settles on-chain.
        </p>
      </section>

      {/* Tabs */}
      <nav
        className="card mb-5 flex gap-1 p-1.5"
        aria-label="BagiPay features"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            data-active={tab === id}
            className={`flex flex-1 items-center justify-center gap-2 rounded-[0.85rem] px-2 py-2.5 text-sm font-medium transition-all ${
              tab === id
                ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20'
                : 'text-muted hover:text-[var(--text)]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="text-[13px] sm:text-sm">{label}</span>
          </button>
        ))}
      </nav>

      {tab === 'send' && <SendForm />}
      {tab === 'request' && <RequestForm />}
      {tab === 'split' && <SplitBill />}
      {tab === 'history' && <HistoryList />}

      <footer className="mt-10 text-center text-xs leading-relaxed text-muted">
        <p>
          BagiPay · Built for the Aevum Builder Challenge #1 on DoraHacks.
        </p>
        <p>
          Testnet only — tUSD8 and tQDAY have no real-world value. Always
          verify the recipient address before signing.
        </p>
      </footer>
    </main>
  );
}
