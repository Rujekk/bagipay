/**
 * BagiPay QA traffic simulator — Aevum Testnet (chain 44005).
 *
 * Simulates realistic BagiPay payment flows against the real tUSD8
 * contract: direct P2P transfers, merchant invoice settlements and
 * split-bill distributions between three local test wallets, with
 * human-like pacing, pending-nonce management and an automatic
 * end-of-run sweep that returns test tokens to the primary wallet.
 *
 * Usage:
 *   npx tsx scripts/simulate-traffic.ts --dry-run --count 6
 *   npx tsx scripts/simulate-traffic.ts --count 6 --min-delay 15 --max-delay 45
 *   npx tsx scripts/simulate-traffic.ts --sweep
 *
 * Keys are read from .env (PRIMARY_KEY, TEST_KEY_1, TEST_KEY_2) and are
 * never printed or logged. Aevum notes: HTTPS RPC only, legacy (type 0)
 * transactions with a pinned gasPrice, ~1 gwei gas.
 *
 * Refinements (Tuan Raja):
 *  - Sweep gas top-ups send 0.03 tQDAY and are logged as "gas-topup";
 *    the tQDAY pre-flight safeguard guards scenario runs only and never
 *    blocks the sweep phase.
 *  - A dry-run eth_call probe tests whether tUSD8 tolerates a memo string
 *    appended to transfer calldata; if tolerated, live invoice transfers
 *    carry the memo on-chain (memoOnChain: true in the report).
 */
import 'dotenv/config';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  parseAbi,
  parseEther,
  formatEther,
  formatUnits,
  encodeFunctionData,
  stringToHex,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
  type WalletClient,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

// ---------------------------------------------------------------------------
// Constants (public network facts — QDay Aevum Testnet)
// ---------------------------------------------------------------------------
const CHAIN_ID = 44005;
const RPC_URL = process.env.RPC_URL ?? 'https://rpc-test.qday.info';
const TUSD8 = (process.env.TUSD8_ADDRESS ??
  '0x456569838f1d43009A91ebA4263147Afd7233483') as Address;
const TUSD8_DECIMALS = 6;
const EXPLORER = 'https://explorer-test.qday.info';

const aevum = defineChain({
  id: CHAIN_ID,
  name: 'QDay Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: 'Aevum Explorer', url: EXPLORER } },
  testnet: true,
});

const erc20Abi = parseAbi([
  'function balanceOf(address account) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
]);

// ---------------------------------------------------------------------------
// CLI flags
// ---------------------------------------------------------------------------
interface Flags {
  count: number;
  minDelay: number; // seconds
  maxDelay: number; // seconds
  dryRun: boolean;
  sweepOnly: boolean;
  minTusd8: number; // tUSD8 reserve that must remain in PRIMARY
}

function parseFlags(argv: string[]): Flags {
  const f: Flags = {
    count: 6,
    minDelay: 15,
    maxDelay: 45,
    dryRun: false,
    sweepOnly: false,
    minTusd8: 0.5,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') f.dryRun = true;
    else if (a === '--sweep') f.sweepOnly = true;
    else if (a === '--count') f.count = Number(argv[++i]);
    else if (a === '--min-delay') f.minDelay = Number(argv[++i]);
    else if (a === '--max-delay') f.maxDelay = Number(argv[++i]);
    else if (a === '--min-tusd8') f.minTusd8 = Number(argv[++i]);
    else throw new Error(`Unknown flag: ${a}`);
  }
  if (!Number.isFinite(f.count) || f.count < 1)
    throw new Error('--count must be a positive number');
  if (f.minDelay < 0 || f.maxDelay < f.minDelay)
    throw new Error('delay range invalid: need 0 <= min-delay <= max-delay');
  return f;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const randInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

/** Random tUSD8 amount in micro-units, 6-decimal safe. */
const randAmountMicro = (minMicro: number, maxMicro: number) =>
  BigInt(randInt(minMicro, maxMicro));

const fmtT = (micro: bigint) => `${formatUnits(micro, TUSD8_DECIMALS)} tUSD8`;
const fmtQ = (wei: bigint) => `${formatEther(wei)} tQDAY`;
const shortHash = (h?: string) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : '—');

function loadAccount(envName: string) {
  const raw = process.env[envName];
  if (!raw) throw new Error(`${envName} missing from .env`);
  const key = (raw.startsWith('0x') ? raw : `0x${raw}`) as `0x${string}`;
  return privateKeyToAccount(key);
}

interface TxEntry {
  scenario: 'p2p' | 'invoice' | 'split' | 'gas-topup' | 'sweep-return';
  from: Address;
  to: Address;
  amount: string; // human units of the moved asset
  asset: 'tUSD8' | 'tQDAY';
  memo?: string;
  memoOnChain?: boolean;
  splitId?: string;
  txHash?: Hash;
  blockNumber?: string;
  confirmMs?: number;
  gasUsed?: string;
  status: 'SUCCESS' | 'REVERTED' | 'ERROR' | 'PLANNED';
  error?: string;
}

const publicClient: PublicClient = createPublicClient({
  chain: aevum,
  transport: http(RPC_URL),
});

function walletFor(account: ReturnType<typeof loadAccount>): WalletClient {
  return createWalletClient({ account, chain: aevum, transport: http(RPC_URL) });
}

async function tusd8Balance(addr: Address): Promise<bigint> {
  return publicClient.readContract({
    address: TUSD8,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [addr],
  });
}

async function pendingNonce(addr: Address): Promise<number> {
  return publicClient.getTransactionCount({ address: addr, blockTag: 'pending' });
}

const isNonceError = (e: unknown) =>
  e instanceof Error && /nonce/i.test(e.message);

/**
 * Probe (eth_call, nothing broadcast): does tUSD8 tolerate a memo string
 * hex-appended to standard transfer calldata? Returns true if the call
 * succeeds. Decides whether live invoice transfers carry the memo on-chain.
 */
async function probeMemoTolerance(from: Address, to: Address): Promise<boolean> {
  const data = (encodeFunctionData({
    abi: erc20Abi,
    functionName: 'transfer',
    args: [to, 10_000n], // 0.01 tUSD8 — simulated only, never broadcast
  }) + stringToHex('INV-PROBE').slice(2)) as Hex;
  try {
    await publicClient.call({ account: from, to: TUSD8, data });
    return true;
  } catch {
    return false;
  }
}

/**
 * Send one tUSD8 transfer with a pending nonce, pinned legacy gasPrice and
 * dynamic gas estimation. Retries exactly once on a nonce error. When
 * `memo` is given, it is hex-appended to the transfer calldata (only used
 * after probeMemoTolerance confirms the token tolerates it).
 */
async function sendTusd8(
  wallet: WalletClient,
  from: Address,
  to: Address,
  amountMicro: bigint,
  memo?: string,
): Promise<{ hash: Hash; blockNumber: bigint; confirmMs: number; gasUsed: bigint; status: 'SUCCESS' | 'REVERTED' }> {
  const gasPrice = await publicClient.getGasPrice();
  const data = memo
    ? ((encodeFunctionData({
        abi: erc20Abi,
        functionName: 'transfer',
        args: [to, amountMicro],
      }) + stringToHex(memo).slice(2)) as Hex)
    : undefined;
  const attempt = async () => {
    const nonce = await pendingNonce(from);
    const gas = data
      ? await publicClient.estimateGas({ account: from, to: TUSD8, data })
      : await publicClient.estimateContractGas({
          address: TUSD8,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amountMicro],
          account: from,
        });
    const started = Date.now();
    const hash = data
      ? await wallet.sendTransaction({
          to: TUSD8,
          data,
          nonce,
          gasPrice,
          gas: (gas * 120n) / 100n,
          chain: aevum,
          account: wallet.account!,
        })
      : await wallet.writeContract({
          address: TUSD8,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amountMicro],
          nonce,
          gasPrice,
          gas: (gas * 120n) / 100n,
          chain: aevum,
          account: wallet.account!,
        });
    const receipt = await publicClient.waitForTransactionReceipt({
      hash,
      timeout: 180_000,
      pollingInterval: 2_000,
    });
    return {
      hash,
      blockNumber: receipt.blockNumber,
      confirmMs: Date.now() - started,
      gasUsed: receipt.gasUsed,
      status: (receipt.status === 'success' ? 'SUCCESS' : 'REVERTED') as
        | 'SUCCESS'
        | 'REVERTED',
    };
  };
  try {
    return await attempt();
  } catch (e) {
    if (isNonceError(e)) {
      console.log('  ↻ nonce error — refetching pending nonce and retrying once');
      return await attempt();
    }
    throw e;
  }
}

/** Send a native tQDAY transfer (used for sweep gas dust). */
async function sendNative(
  wallet: WalletClient,
  from: Address,
  to: Address,
  valueWei: bigint,
): Promise<{ hash: Hash; blockNumber: bigint; confirmMs: number; gasUsed: bigint; status: 'SUCCESS' | 'REVERTED' }> {
  const gasPrice = await publicClient.getGasPrice();
  const attempt = async () => {
    const nonce = await pendingNonce(from);
    const started = Date.now();
    const hash = await wallet.sendTransaction({
      to,
      value: valueWei,
      nonce,
      gasPrice,
      gas: 21_000n,
      chain: aevum,
      account: wallet.account!,
    });
    const receipt = await publicClient.waitForTransactionReceipt({
      hash,
      timeout: 180_000,
      pollingInterval: 2_000,
    });
    return {
      hash,
      blockNumber: receipt.blockNumber,
      confirmMs: Date.now() - started,
      gasUsed: receipt.gasUsed,
      status: (receipt.status === 'success' ? 'SUCCESS' : 'REVERTED') as
        | 'SUCCESS'
        | 'REVERTED',
    };
  };
  try {
    return await attempt();
  } catch (e) {
    if (isNonceError(e)) {
      console.log('  ↻ nonce error — refetching pending nonce and retrying once');
      return await attempt();
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Scenario planning
// ---------------------------------------------------------------------------
interface PlannedTx {
  scenario: TxEntry['scenario'];
  to: Address;
  amountMicro: bigint;
  memo?: string;
  splitId?: string;
}

function planScenarios(count: number, testAddrs: Address[]): PlannedTx[] {
  const plan: PlannedTx[] = [];
  const kinds: Array<'p2p' | 'invoice' | 'split'> = ['p2p', 'invoice', 'split'];
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    if (kind === 'p2p') {
      plan.push({
        scenario: 'p2p',
        to: testAddrs[randInt(0, testAddrs.length - 1)],
        amountMicro: randAmountMicro(50_000, 500_000), // 0.05 – 0.50
      });
    } else if (kind === 'invoice') {
      plan.push({
        scenario: 'invoice',
        to: testAddrs[randInt(0, testAddrs.length - 1)],
        amountMicro: randAmountMicro(50_000, 500_000),
        memo: `INV-${today}-${randInt(1000, 9999)}`,
      });
    } else {
      // Split bill: one total, uneven 60/40 shares across both test wallets.
      const total = randAmountMicro(100_000, 500_000); // 0.10 – 0.50
      const shareA = (total * 60n) / 100n;
      const shareB = total - shareA; // remainder keeps the total exact
      const splitId = `SPLIT-${randInt(10000, 99999)}`;
      plan.push({ scenario: 'split', to: testAddrs[0], amountMicro: shareA, splitId });
      plan.push({ scenario: 'split', to: testAddrs[1], amountMicro: shareB, splitId });
    }
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Sweep: return every test-wallet tUSD8 to PRIMARY, topping up gas dust first
// ---------------------------------------------------------------------------
async function sweep(
  primary: ReturnType<typeof loadAccount>,
  testAccounts: Array<ReturnType<typeof loadAccount>>,
  entries: TxEntry[],
  pace: () => Promise<void>,
): Promise<void> {
  console.log('\n— Sweep: returning test-wallet tUSD8 to PRIMARY —');
  const primaryWallet = walletFor(primary);
  for (const test of testAccounts) {
    const bal = await tusd8Balance(test.address);
    if (bal === 0n) {
      console.log(`  ${test.address}: 0 tUSD8 — nothing to sweep`);
      continue;
    }
    // Ensure the test wallet can pay for one ERC-20 transfer.
    const gasPrice = await publicClient.getGasPrice();
    const estGas = await publicClient.estimateContractGas({
      address: TUSD8,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [primary.address, bal],
      account: test.address,
    });
    const gasCost = ((estGas * 120n) / 100n) * gasPrice;
    const native = await publicClient.getBalance({ address: test.address });
    if (native < gasCost) {
      const topup = parseEther('0.03');
      console.log(
        `  ${test.address}: gas ${fmtQ(native)} < needed ~${fmtQ(gasCost)} — gas-topup 0.03 tQDAY`,
      );
      await pace();
      try {
        const r = await sendNative(primaryWallet, primary.address, test.address, topup);
        entries.push({
          scenario: 'gas-topup',
          from: primary.address,
          to: test.address,
          amount: formatEther(topup),
          asset: 'tQDAY',
          txHash: r.hash,
          blockNumber: r.blockNumber.toString(),
          confirmMs: r.confirmMs,
          gasUsed: r.gasUsed.toString(),
          status: r.status,
        });
        console.log(`    gas-topup tx ${shortHash(r.hash)} — ${r.status}`);
      } catch (e) {
        entries.push({
          scenario: 'gas-topup',
          from: primary.address,
          to: test.address,
          amount: formatEther(topup),
          asset: 'tQDAY',
          status: 'ERROR',
          error: e instanceof Error ? e.message.slice(0, 300) : String(e),
        });
        console.log(`    gas-topup tx ERROR — skipping return for this wallet`);
        continue;
      }
    }
    await pace();
    try {
      const r = await sendTusd8(walletFor(test), test.address, primary.address, bal);
      entries.push({
        scenario: 'sweep-return',
        from: test.address,
        to: primary.address,
        amount: formatUnits(bal, TUSD8_DECIMALS),
        asset: 'tUSD8',
        txHash: r.hash,
        blockNumber: r.blockNumber.toString(),
        confirmMs: r.confirmMs,
        gasUsed: r.gasUsed.toString(),
        status: r.status,
      });
      console.log(`  ${test.address}: returned ${fmtT(bal)} — ${r.status} ${shortHash(r.hash)}`);
    } catch (e) {
      entries.push({
        scenario: 'sweep-return',
        from: test.address,
        to: primary.address,
        amount: formatUnits(bal, TUSD8_DECIMALS),
        asset: 'tUSD8',
        status: 'ERROR',
        error: e instanceof Error ? e.message.slice(0, 300) : String(e),
      });
      console.log(`  ${test.address}: return ERROR — ${bal} micro tUSD8 left in place`);
    }
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
function writeReport(run: Record<string, unknown>): void {
  const path = 'qa-report.json';
  let doc: { runs: Array<Record<string, unknown>> } = { runs: [] };
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      if (Array.isArray(parsed.runs)) doc = parsed;
    } catch {
      /* start fresh on an unreadable report */
    }
  }
  doc.runs.push(run);
  writeFileSync(path, JSON.stringify(doc, null, 2));
  console.log(`\nReport written to ${path} (${doc.runs.length} run(s) recorded)`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const primary = loadAccount('PRIMARY_KEY');
  const testAccounts = [loadAccount('TEST_KEY_1'), loadAccount('TEST_KEY_2')];
  const testAddrs = testAccounts.map((a) => a.address);
  const primaryWallet = walletFor(primary);
  const entries: TxEntry[] = [];
  const startedAt = new Date().toISOString();

  console.log('BagiPay QA traffic simulator — Aevum Testnet');
  console.log(
    `mode=${flags.dryRun ? 'DRY-RUN' : flags.sweepOnly ? 'SWEEP-ONLY' : 'LIVE'} count=${flags.count} delays=${flags.minDelay}-${flags.maxDelay}s reserve=${flags.minTusd8} tUSD8`,
  );

  // Pre-flight ---------------------------------------------------------------
  const chainId = await publicClient.getChainId();
  if (chainId !== CHAIN_ID) throw new Error(`RPC chain ${chainId} != ${CHAIN_ID}`);
  const [qday, tusd8] = await Promise.all([
    publicClient.getBalance({ address: primary.address }),
    tusd8Balance(primary.address),
  ]);
  console.log(`\nPre-flight — PRIMARY ${primary.address}`);
  console.log(`  tQDAY: ${fmtQ(qday)}`);
  console.log(`  tUSD8: ${fmtT(tusd8)}`);

  const plan = flags.sweepOnly ? [] : planScenarios(flags.count, testAddrs);
  const plannedSpend = plan.reduce((s, p) => s + p.amountMicro, 0n);
  const reserveMicro = BigInt(Math.round(flags.minTusd8 * 1_000_000));

  // Balance safeguards guard the SCENARIO run for PRIMARY only. In
  // sweep-only mode they are reported but never block the sweep phase.
  if (flags.sweepOnly) {
    console.log('  sweep-only mode: safeguards noted, sweep proceeds regardless');
  } else {
    if (qday < parseEther('0.05')) {
      throw new Error(
        `ABORT: PRIMARY tQDAY ${fmtQ(qday)} < 0.05 — top up gas from the faucet before running scenarios.`,
      );
    }
    if (tusd8 < reserveMicro + plannedSpend) {
      throw new Error(
        `ABORT: PRIMARY tUSD8 ${fmtT(tusd8)} < reserve ${flags.minTusd8} + planned spend ${fmtT(plannedSpend)}. Lower --count or --min-tusd8.`,
      );
    }
    console.log('  balance checks: PASS');
  }

  // Memo probe: does tUSD8 tolerate extra calldata on transfer? (eth_call)
  const memoTolerated = await probeMemoTolerance(primary.address, testAddrs[0]);
  console.log(
    `  memo probe: tUSD8 ${memoTolerated ? 'TOLERATES' : 'REJECTS'} memo-appended calldata` +
      ` → live invoice transfers ${memoTolerated ? 'carry the memo on-chain' : 'stay plain (memo in report only)'}`,
  );

  // Pacing helper: random human-like delay between broadcasts.
  let broadcastCount = 0;
  const pace = async () => {
    if (flags.dryRun) return;
    if (broadcastCount > 0) {
      const waitS = randInt(flags.minDelay, flags.maxDelay);
      console.log(`  … pacing ${waitS}s`);
      await sleep(waitS * 1000);
    }
    broadcastCount++;
  };

  // Dry-run: estimate + print the full plan, broadcast nothing ---------------
  if (flags.dryRun) {
    const gasPrice = await publicClient.getGasPrice();
    console.log(`\nDry-run plan (gasPrice ${formatEther(gasPrice)} tQDAY):`);
    let estTotalGas = 0n;
    for (const [i, p] of plan.entries()) {
      const gas = await publicClient.estimateContractGas({
        address: TUSD8,
        abi: erc20Abi,
        functionName: 'transfer',
        args: [p.to, p.amountMicro],
        account: primary.address,
      });
      estTotalGas += ((gas * 120n) / 100n) * gasPrice;
      console.log(
        `  ${String(i + 1).padStart(2)}. ${p.scenario.padEnd(7)} → ${p.to}  ${fmtT(p.amountMicro)}` +
          (p.memo ? `  memo=${p.memo}` : '') +
          (p.splitId ? `  ${p.splitId}` : '') +
          `  estGas=${gas}`,
      );
      entries.push({
        scenario: p.scenario,
        from: primary.address,
        to: p.to,
        amount: formatUnits(p.amountMicro, TUSD8_DECIMALS),
        asset: 'tUSD8',
        memo: p.memo,
        memoOnChain: p.memo ? memoTolerated : undefined,
        splitId: p.splitId,
        status: 'PLANNED',
      });
    }
    console.log(
      `\nPlanned spend: ${fmtT(plannedSpend)} across ${plan.length} transfers; estimated total gas ≈ ${fmtQ(estTotalGas)}. Nothing broadcast.`,
    );
    writeReport({
      startedAt,
      chainId,
      flags,
      memoProbe: memoTolerated ? 'tolerated' : 'rejected',
      entries,
    });
    return;
  }

  // Live scenarios -------------------------------------------------------------
  if (!flags.sweepOnly) {
    console.log(`\n— Running ${flags.count} scenarios (${plan.length} transfers) —`);
    for (const [i, p] of plan.entries()) {
      await pace();
      const label = `${p.scenario}${p.memo ? ` ${p.memo}` : ''}${p.splitId ? ` ${p.splitId}` : ''}`;
      const onChainMemo = p.memo && memoTolerated ? p.memo : undefined;
      try {
        const r = await sendTusd8(
          primaryWallet,
          primary.address,
          p.to,
          p.amountMicro,
          onChainMemo,
        );
        entries.push({
          scenario: p.scenario,
          from: primary.address,
          to: p.to,
          amount: formatUnits(p.amountMicro, TUSD8_DECIMALS),
          asset: 'tUSD8',
          memo: p.memo,
          memoOnChain: p.memo ? memoTolerated : undefined,
          splitId: p.splitId,
          txHash: r.hash,
          blockNumber: r.blockNumber.toString(),
          confirmMs: r.confirmMs,
          gasUsed: r.gasUsed.toString(),
          status: r.status,
        });
        console.log(
          `  ${String(i + 1).padStart(2)}. ${label} → ${p.to} ${fmtT(p.amountMicro)} — ${r.status} ${shortHash(r.hash)} (${r.confirmMs}ms, gas ${r.gasUsed})`,
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message.slice(0, 300) : String(e);
        entries.push({
          scenario: p.scenario,
          from: primary.address,
          to: p.to,
          amount: formatUnits(p.amountMicro, TUSD8_DECIMALS),
          asset: 'tUSD8',
          memo: p.memo,
          memoOnChain: p.memo ? memoTolerated : undefined,
          splitId: p.splitId,
          status: 'ERROR',
          error: msg,
        });
        console.log(`  ${String(i + 1).padStart(2)}. ${label} — ERROR (not broadcast): ${msg}`);
      }
    }
    await sweep(primary, testAccounts, entries, pace);
  } else {
    await sweep(primary, testAccounts, entries, pace);
  }

  // Summary --------------------------------------------------------------------
  const [qdayAfter, tusd8After] = await Promise.all([
    publicClient.getBalance({ address: primary.address }),
    tusd8Balance(primary.address),
  ]);
  console.log('\n— Summary —');
  console.table(
    entries.map((e) => ({
      scenario: e.scenario,
      amount: `${e.amount} ${e.asset}`,
      status: e.status,
      tx: shortHash(e.txHash),
    })),
  );
  console.log(`PRIMARY after: tQDAY ${fmtQ(qdayAfter)} · tUSD8 ${fmtT(tusd8After)}`);
  writeReport({
    startedAt,
    chainId,
    flags,
    memoProbe: memoTolerated ? 'tolerated' : 'rejected',
    entries,
  });
}

main().catch((e) => {
  console.error(`\nFATAL: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
