import { formatUnits, getAddress, isAddress } from 'viem';
import { TUSD8_DECIMALS } from './aevum';

/** Validate an address and return its checksummed form, or null. */
export function checksumAddress(value: string): `0x${string}` | null {
  const trimmed = value.trim();
  if (!isAddress(trimmed)) return null;
  return getAddress(trimmed);
}

export function shortAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Human amount for tUSD8 (6 decimals), trailing zeros trimmed. */
export function formatTusd8(value: bigint): string {
  const raw = formatUnits(value, TUSD8_DECIMALS);
  return trimZeros(raw);
}

/** Human amount for tQDAY (18 decimals), up to 6 significant decimals. */
export function formatTqday(value: bigint): string {
  const raw = formatUnits(value, 18);
  const [whole, frac = ''] = raw.split('.');
  const trimmed = frac.slice(0, 6).replace(/0+$/, '');
  return trimmed ? `${whole}.${trimmed}` : whole;
}

function trimZeros(raw: string): string {
  if (!raw.includes('.')) return raw;
  return raw.replace(/\.?0+$/, '');
}

/** Parse a user-typed decimal amount into tUSD8 micro-units, or null. */
export function parseTusd8Input(value: string): bigint | null {
  const cleaned = value.trim().replace(',', '.');
  if (!/^\d*(\.\d{0,6})?$/.test(cleaned) || cleaned === '' || cleaned === '.') {
    return null;
  }
  const [whole, frac = ''] = cleaned.split('.');
  const micro =
    BigInt(whole || '0') * 1_000_000n + BigInt((frac + '000000').slice(0, 6));
  return micro;
}

export function formatDateTime(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
