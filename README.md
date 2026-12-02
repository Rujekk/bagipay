# BagiPay — Pay & Split on Aevum

**BagiPay** is a decentralized payment application for the **QDay Aevum Testnet**.
Send **tUSD8** to anyone in seconds, request payments with a shareable link or QR
code, and split group bills between friends — every payment is a real ERC-20
transfer that settles on-chain. No accounts, no custodians, no middlemen.

> *Bagi* (Indonesian for "share / divide") + *Pay* — built around the idea that
> paying and splitting should feel like sending a message.

Built for the **Aevum Builder Challenge #1** on DoraHacks.

---

## Features

### 1. Seamless onboarding & network guard
- RainbowKit wallet connection (injected, WalletConnect, and more).
- If your wallet is on the wrong chain, a prominent banner offers a
  **one-click switch/add** to Aevum Testnet (chain 44005) — BagiPay never lets
  you sign a payment on the wrong network.
- The navbar shows **live tQDAY (gas) and tUSD8 balances**, plus a
  **"Get Testnet Tokens"** faucet link (Discord).

### 2. Send tUSD8 (P2P payments)
- Recipient validation with checksummed addresses and self-send warnings.
- Quick presets (**0.5 / 1 / 2 / 5 tUSD8**), a Max button, and an optional memo.
- **Live gas estimation**: the form estimates the legacy gas fee in tQDAY
  before you sign, and blocks the send with a human-readable message when
  your tUSD8 *or* tQDAY balance is insufficient.
- Full transaction lifecycle: *Signing → Pending on Aevum → Confirmed* with an
  animated success state and an explorer link. Wallet rejections and RPC
  errors are translated into plain language.

### 3. Payment links & QR codes (Merchant / Request mode)
- Enter an amount and an item description; BagiPay generates a shareable link
  and a **dynamic QR code**:
  `/pay?to=0x…&amount=1.5&note=Coffee`
- Whoever opens the link (or scans the QR) lands on a **checkout page** with
  payee, amount, and note pre-filled — one click + one signature to pay.
- After confirmation the payer gets a receipt summary and an explorer link.

### 4. Split Bill (group payments)
- Enter a total, add **2–4 participants**, and split **equally or by custom
  percentages** (percentages are validated to sum to exactly 100%).
- Shares are computed with **6-decimal-safe integer (bigint) math** — rounding
  dust is assigned deterministically so the shares always add back up to
  exactly the total, never a micro-cent more or less.
- Each participant gets their **own payment link + QR code** for their exact
  share, payable back to the organizer, with the note
  `Split: <title> (share n/N)` baked into the link.

### 5. Transaction history & printable receipts
- History is read **directly from the chain**: BagiPay scans tUSD8 `Transfer`
  events for your wallet and lists direction, counterparty, amount, block,
  and timestamp.
- Every entry opens a **digital receipt modal** (hash, from/to, amount,
  block, time, status, explorer links) with a **Print / Save PDF** button
  (print stylesheet isolates the receipt).

---

## Aevum network notes (quirks this app is built around)

| Quirk | How BagiPay handles it |
| --- | --- |
| `eth_getLogs` rejects ranges **> 1,000 blocks** | The history scanner walks backwards from the latest block in ≤ 1,000-block windows (up to ~50,000 blocks), with a live "blocks scanned" progress indicator. |
| HTTPS RPC only, **no websocket** | wagmi uses the plain `http` transport. |
| Network tooling uses **legacy (type 0)** transactions | Transfers pin a live `gasPrice`, so viem builds legacy transactions; gas estimates use the same price. |
| EVM is **Shanghai** | No Cancun-only assumptions anywhere in the app. |

## Network constants

| Item | Value |
| --- | --- |
| Network | QDay Aevum Testnet |
| Chain ID | `44005` (`0xabe5`) |
| RPC (HTTPS) | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Gas token | tQDAY (18 decimals, ~1 gwei) |
| Payment token | **tUSD8** `0x456569838f1d43009A91ebA4263147Afd7233483` (ERC-20, 6 decimals, EIP-2612 permit + EIP-3009 capable) |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| Faucet | Discord — https://discord.gg/bYPhjmrSfK |

## Tech stack

- **Next.js 15** (App Router) + **TypeScript**
- **wagmi v2 + viem** for chain interaction, **RainbowKit** for wallet UX
- **Tailwind CSS** for a glassmorphism fintech UI (dark by default, light
  toggle), **lucide-react** icons
- **qrcode** for client-side QR generation (no external services)
- No backend, no database: the chain is the source of truth; memos for
  direct sends are kept in `localStorage` only.

## Project structure

```
src/
  app/
    layout.tsx          # providers, navbar, network guard
    page.tsx            # tab shell: Send / Request / Split Bill / History
    pay/page.tsx        # checkout page behind every payment link
    globals.css         # theme tokens, components, receipt print styles
  lib/
    aevum.ts            # chain definition, tUSD8 address + ABI, constants
    wagmi.ts            # wagmi/RainbowKit config (http transport, Multicall3)
    useTransfer.ts      # shared transfer flow + human-readable errors
    history.ts          # <=1,000-block-chunked Transfer event scanner
    format.ts           # address/amount formatting & parsing (bigint-safe)
    localStore.ts       # localStorage memos for direct sends
  components/
    Providers.tsx       # wagmi + react-query + RainbowKit + theme context
    Navbar.tsx          # brand, live balances, faucet link, connect button
    NetworkGuard.tsx    # wrong-network banner with 1-click switch
    SendForm.tsx        # P2P send with gas estimate & lifecycle states
    RequestForm.tsx     # merchant payment-link + QR generator
    SplitBill.tsx       # equal/custom split with per-person share links
    HistoryList.tsx     # on-chain history with skeleton loaders
    ReceiptModal.tsx    # printable receipt
    PayCheckout.tsx     # /pay checkout (pre-filled from URL params)
    TxStatus.tsx        # signing/pending/confirmed status display
    QrImage.tsx         # local QR rendering
```

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

Optional: copy `.env.example` to `.env.local` and set
`NEXT_PUBLIC_WC_PROJECT_ID` to your own WalletConnect Cloud project id
(injected wallets work without it).

Production build:

```bash
npm run build
npm run start
```

## Demo guide (for judges)

The faucet drips a small amount of tUSD8, so demo with **small amounts
(0.1–0.5 tUSD8)** — every feature works identically at any size, and your
balance survives repeated takes.

1. **Get tokens** — click *Get Testnet Tokens* in the navbar and claim tQDAY
   + tUSD8 from the Discord faucet.
2. **Send** — on the *Send* tab, paste a second wallet's address, pick the
   **0.5** preset, add a memo ("Demo coffee"), and send. Watch the lifecycle:
   signing → pending → confirmed, then open the tx on the explorer.
3. **Request / QR** — on the *Request* tab, set **0.1 tUSD8** and the note
   "Coffee". Open the generated link (or scan the QR with a phone wallet) and
   pay from the checkout page.
4. **Split Bill** — total **0.5 tUSD8**, add 2–3 participant addresses, try
   both *Equal* and *Custom %* modes, and open one share link to see the
   pre-filled checkout with the `Split: …` note.
5. **History & receipt** — the *History* tab lists the transfers you just
   made (give the scanner a few seconds); open the receipt icon on any row
   and use *Print / Save PDF*.

## Credits & license

- Built for the **Aevum Builder Challenge #1** (DoraHacks).
- Network constants (chain ID, RPC, explorer, tUSD8 address) are public facts
  taken from the official **Aevum Starter Kit** documentation by PQA Labs
  (MIT). **All BagiPay application code is original** — no starter-kit code
  was copied.
- BagiPay is released under the **MIT License** (see `LICENSE`).

> Testnet software: tUSD8 and tQDAY have no real-world value. Always verify
> the recipient address before signing a transaction.
