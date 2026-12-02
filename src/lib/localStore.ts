'use client';

/**
 * Memos for direct sends live only in the sender's browser (a plain ERC-20
 * transfer has nowhere to put a note on-chain). They are keyed by tx hash
 * and merged back into the History tab.
 */

const MEMO_KEY = 'bagipay:memos:v1';
const SENT_KEY = 'bagipay:sent:v1';

export interface SentRecord {
  hash: string;
  to: string;
  amountMicro: string;
  memo: string;
  at: number;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveMemo(hash: string, memo: string): void {
  if (!memo.trim()) return;
  try {
    const all = readJson<Record<string, string>>(MEMO_KEY, {});
    all[hash.toLowerCase()] = memo.trim();
    window.localStorage.setItem(MEMO_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable — memo is a nice-to-have */
  }
}

export function getMemo(hash: string): string | null {
  const all = readJson<Record<string, string>>(MEMO_KEY, {});
  return all[hash.toLowerCase()] ?? null;
}

export function saveSentRecord(record: SentRecord): void {
  try {
    const all = readJson<SentRecord[]>(SENT_KEY, []);
    all.unshift(record);
    window.localStorage.setItem(SENT_KEY, JSON.stringify(all.slice(0, 50)));
  } catch {
    /* ignore */
  }
}
