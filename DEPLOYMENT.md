# BagiPay — Deployment Guide (Vercel)

BagiPay is a fully client-side Next.js app: no API routes, no server-side
secrets, no database. The browser talks directly to the public Aevum RPC, so
deployment is a static import-and-ship.

## Verified build configuration (checked 2026-12-02)

| Item | Value |
| --- | --- |
| Framework | Next.js 15 (App Router), auto-detected by Vercel |
| Build command | `next build` (default; `npm run build`) |
| Output routes | `/` and `/pay`, both prerendered static |
| Fresh local build | ✅ compiles clean, `tsc --noEmit` clean |
| Hardcoded localhost URLs | None anywhere in `src/` or config |
| RPC endpoint | `https://rpc-test.qday.info` (HTTPS only, in `src/lib/aevum.ts` / `src/lib/wagmi.ts`) |
| Chain | QDay Aevum Testnet, chain ID **44005** (`0xabe5`) |
| Server-side secrets required | **None** |

`next.config.mjs` only adds webpack stubs for optional wallet-SDK branches
(Coinbase CDP / x402 / React-Native storage) that BagiPay never offers — no
behavior changes, nothing environment-specific.

## Deploy steps

1. Go to https://vercel.com/new and **Import** the GitHub repository
   `Rujekk/bagipay`.
2. **Root Directory:** leave as the repository root (the Next.js app lives at
   the root — do not point it at a subfolder).
3. Framework preset: **Next.js** (auto-detected). Build command and install
   command: defaults.
4. Add the environment variable below (optional — see table).
5. Deploy. Copy the resulting `*.vercel.app` URL into `SUBMISSION_COPY.md`'s
   checklist and the DoraHacks BUIDL form.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_WC_PROJECT_ID` | **Optional** | WalletConnect Cloud project ID used by RainbowKit for WalletConnect/mobile wallets. Free at https://cloud.walletconnect.com. **Without it the app still works** — injected browser wallets (MetaMask, Rabby, …) connect normally; only WalletConnect-based wallets need a real project ID. |

That is the only variable the deployed app reads
(`process.env.NEXT_PUBLIC_WC_PROJECT_ID` in `src/lib/wagmi.ts`, with a harmless
placeholder fallback for local development).

> ⚠️ Do **not** set the QA simulator's `.env` variables (`RPC_URL`,
> `TUSD8_ADDRESS`, or any `*_KEY`) on Vercel. They belong only to the local
> `scripts/simulate-traffic.ts` test harness, are gitignored, and are never
> read by the web app. Private keys must never be entered into any deployment
> dashboard for this project — the app needs none.

## Post-deploy checks

1. Open the live URL with a wallet on a **different** network → the red
   network-guard banner appears; one click switches to Aevum (44005) and the
   banner turns green.
2. Navbar balances load for both **tQDAY** (gas) and **tUSD8**.
3. Open `/pay?to=<address>&amount=0.1&note=Test` directly → the checkout is
   pre-filled with payee, amount, and note.
4. Run one 0.1 tUSD8 send from a faucet-funded wallet → status cycles
   Signing → Pending on Aevum → Confirmed, and the explorer link opens the
   transaction on https://explorer-test.qday.info.
5. History tab lists the transfer; the receipt modal opens and prints.

---

## As deployed (GitHub Pages)

The live instance runs as a **static export on GitHub Pages** (the app is fully
client-side): `PAGES_EXPORT=1 npm run build` sets `output: 'export'` +
`basePath: '/bagipay'` (env-gated in `next.config.mjs`, so the default build is
unchanged), and the `out/` directory is published to the `gh-pages` branch.

- **Live URL:** https://rujekk.github.io/bagipay/
- **Demo video:** https://github.com/Rujekk/bagipay/releases/download/v1.0-demo/bagipay-demo.mp4
