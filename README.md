# BagiPay — Pay & Split on Aevum

**BagiPay** is a decentralized payment application for the **QDay Aevum Testnet**.
Send **tUSD8** to anyone in seconds, request payments with a shareable link or QR
code, and split group bills between friends — every payment is a real ERC-20
transfer that settles on-chain. No accounts, no custodians, no middlemen.

> *Bagi* (Indonesian for "share / divide") + *Pay* — built around the idea that
> paying and splitting should feel like sending a message.

Built for the **Aevum Builder Challenge #1** on DoraHacks.

**▶ Live app: https://rujekk.github.io/bagipay/**
**🎬 Demo video (1:40): https://github.com/Rujekk/bagipay/releases/download/v1.0-demo/bagipay-demo.mp4**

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

## On-Chain Proof / Testnet Activity

Live BagiPay flows executed on **QDay Aevum Testnet (chain 44005)** by the QA
traffic simulator (`scripts/simulate-traffic.ts`, full log in `qa-report.json`).
Wallets: PRIMARY `0x1103B8F6A1af197B05f7149C8f56b09400C72746`, TEST1
`0x6E0844Bd37db03AD8A95518b0A80676531c34d76`, TEST2
`0x8c26E07568Ba3F0779787426a191A82246024386`. All transactions confirmed
SUCCESS; the sweep returned every test tUSD8 to PRIMARY (balance restored to
exactly 5 tUSD8 after each run). A dry-run `eth_call` probe confirmed tUSD8
tolerates a memo string appended to `transfer` calldata, so invoice payments
embed their invoice id on-chain (visible in the transaction input data).

### P2P transfers

| Amount | Tx |
|---|---|
| 0.387168 tUSD8 | [`0x398e5b41…1725dc`](https://explorer-test.qday.info/tx/0x398e5b41d7b0f8457f8383297df7172316929c50799c1b5b0731ce9e1a1725dc) |
| 0.249616 tUSD8 | [`0x365381c0…48974f`](https://explorer-test.qday.info/tx/0x365381c043794c2f0117661b7b487b30c3969b3fa8a1ba8e2ff744658b48974f) |
| 0.05558 tUSD8 | [`0x7de87e16…f787a4`](https://explorer-test.qday.info/tx/0x7de87e16a6f257a8c7cebbb334f6aa4fa871b914ad217120006d84e6e3f787a4) |
| 0.373377 tUSD8 | [`0xc63eb7f8…04f949`](https://explorer-test.qday.info/tx/0xc63eb7f8ce33887baaf5b5d26bce1f4b19e923aacbde75f85693fb5e9904f949) |

### Invoice settlements

| Amount | Invoice | Tx |
|---|---|---|
| 0.129313 tUSD8 | INV-20261202-7529 (memo in qa-report.json) | [`0xac4d88e4…6bce80`](https://explorer-test.qday.info/tx/0xac4d88e408ef9114cacd87f37c036e211c76f0d67067b07d63854a6a936bce80) |
| 0.436667 tUSD8 | INV-20261202-1144 (memo in qa-report.json) | [`0x85b47b3c…b74e59`](https://explorer-test.qday.info/tx/0x85b47b3c212112272b89d576110e8e5cb3e6c847c720c101f93e95d6c7b74e59) |
| 0.316744 tUSD8 | INV-20261202-5264 (memo embedded in calldata) | [`0x22fab7bd…45c961`](https://explorer-test.qday.info/tx/0x22fab7bd366d18a8711e8d56d1d6efe96620acda5599d907414c96450e45c961) |
| 0.446272 tUSD8 | INV-20261202-7228 (memo embedded in calldata) | [`0x88249492…7e4724`](https://explorer-test.qday.info/tx/0x8824949238846fb5320f761d664865bbf52d57448540fb5688ec6837737e4724) |

### Split-Bill distributions

| Amount | Split | Tx |
|---|---|---|
| 0.177504 tUSD8 | SPLIT-71077 share | [`0xd7c95629…bf98d0`](https://explorer-test.qday.info/tx/0xd7c9562940ee587cc447109ffb2071d7308ef1d626733e5711db9e4149bf98d0) |
| 0.118337 tUSD8 | SPLIT-71077 share | [`0xf34f929c…90f639`](https://explorer-test.qday.info/tx/0xf34f929ceac0ed8224b7423f40ad24b7e336663cc96cc13da0e6c9726e90f639) |
| 0.110325 tUSD8 | SPLIT-50282 share | [`0x1f98106f…929bda`](https://explorer-test.qday.info/tx/0x1f98106f56d56e052e8fa356405ae453b812280c03873e6ef4df0511b0929bda) |
| 0.07355 tUSD8 | SPLIT-50282 share | [`0x51795f2d…0ff90b`](https://explorer-test.qday.info/tx/0x51795f2ddb9b27c1845ea417762e7186c5909b457525fb58f82e683e370ff90b) |
| 0.090526 tUSD8 | SPLIT-86153 share | [`0xefcecf99…81e8d0`](https://explorer-test.qday.info/tx/0xefcecf99e2b290fa34e5d72eca058f6116a51be56179f9a444536707ce81e8d0) |
| 0.060352 tUSD8 | SPLIT-86153 share | [`0x1fa62638…bf572d`](https://explorer-test.qday.info/tx/0x1fa626388cfd3775cfe4f3d44e5e3be11abfb822cfa7ebf139451fc4d1bf572d) |
| 0.124123 tUSD8 | SPLIT-40996 share | [`0xe9e30a25…2736af`](https://explorer-test.qday.info/tx/0xe9e30a25c72ea9be3e0f86d77ed6f61aed143db42cc4bfa0a74ae732342736af) |
| 0.08275 tUSD8 | SPLIT-40996 share | [`0xd13feedf…ede911`](https://explorer-test.qday.info/tx/0xd13feedf0daad2a08b0890dff5c8b0cbd33045c537e30f1ce4eb0da4d5ede911) |

### Sweep (gas top-ups & returns)

| Action | Tx |
|---|---|
| gas top-up 0.01 tQDAY | [`0x58ce65a5…26baec`](https://explorer-test.qday.info/tx/0x58ce65a530007ee6f3bf00bb00426ecedbe0708421f8f3b1553dda978b26baec) |
| return 0.417142 tUSD8 | [`0x7893c621…96442d`](https://explorer-test.qday.info/tx/0x7893c621142db95b8947794646130b5578358bc4a59e71d14817224daa96442d) |
| gas top-up 0.01 tQDAY | [`0x22969d97…b49e0f`](https://explorer-test.qday.info/tx/0x22969d97a56a83967d62085c35c0c8196ec5bc85088d9ba6eeef7bde4fb49e0f) |
| return 1.265338 tUSD8 | [`0x799fdf1a…096860`](https://explorer-test.qday.info/tx/0x799fdf1a5c1c17025faf25a296c9844fc1de51919a315e2fe2de014c82096860) |
| return 0.90477 tUSD8 | [`0xd0c2a327…16a51f`](https://explorer-test.qday.info/tx/0xd0c2a327b42ed4edb019c4522db7cfd9ee5ce2a6780b35114df55679ff16a51f) |
| return 0.644954 tUSD8 | [`0x23e3b15a…74d698`](https://explorer-test.qday.info/tx/0x23e3b15af8c1c7f72cecbf3446d4bb9d11845bced176cb54ca4fcb5f9974d698) |

*22 confirmed transactions across 2 live QA runs (2 Dec 2026).*
