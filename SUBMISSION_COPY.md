# BagiPay — DoraHacks Submission Copy (ready to paste)

*Event: Aevum Builder Challenge #1 — https://dorahacks.io/hackathon/qday*
*Everything below the horizontal rules is written to be copied into the BUIDL form as-is.*

---

## Project Name

BagiPay

## Tagline

Pay & Split on Aevum — zero-friction tUSD8 payments with shareable links, QR checkout, and 60/40 split-bills.

---

## Project Description

### The problem

Paying with a stablecoin still feels like defusing a bomb. Wallets happily sit on the wrong network, a payment request means dictating a 42-character address over chat, splitting a bill means doing arithmetic in a notes app and chasing friends one transfer at a time, and when a merchant asks "which transfer was for invoice 1042?" — the chain has no answer, because a plain ERC-20 transfer carries no reference at all.

### The solution

**BagiPay** is a complete payment app for **tUSD8 on QDay Aevum Testnet (chain 44005)** that removes each of those frictions:

- **Network guard onboarding** — the app detects a wrong-chain wallet and offers a 1-click switch/add of Aevum Testnet; live **tQDAY** (gas) and **tUSD8** balances sit in the navbar, next to a faucet link.
- **P2P send** — address validation, quick presets (0.5 / 1 / 2 / 5 tUSD8), live gas estimation, and human-readable errors (insufficient tUSD8 vs. insufficient tQDAY for gas are different messages, because they are different problems).
- **Merchant payment links & QR codes** — enter an amount and a note, get a shareable `/pay?to=…&amount=…&note=…` link and a dynamic QR code. Opening it lands on a pre-filled checkout: one click to pay.
- **Split Bill (the standout)** — enter a total, add 2–4 wallets, split equally or by **custom percentages (e.g. 60/40)**. Shares are computed in 6-decimal-safe integer math (dust goes to the largest share, so shares always total exactly), and every participant gets an individual payment link/QR.
- **On-chain invoice memos** — invoice IDs travel *inside* the payment transaction itself (see Technical Highlight), so a merchant can reconcile a transfer to an invoice straight from the explorer.
- **History & receipts** — recent tUSD8 transfers are read directly from the chain (Transfer events, scanned in ≤1,000-block chunks to respect Aevum's `eth_getLogs` limit), and every payment opens a clean, printable digital receipt with hash, timestamp, status, and explorer link.

### Architecture & stack

- **Next.js 15 (App Router) + TypeScript + Tailwind CSS** — fully client-side, no backend, no server secrets.
- **wagmi + viem + RainbowKit** for wallet connection and contract calls; HTTPS-only transport (Aevum has no websocket RPC).
- Aevum-native details handled in code: legacy (type 0) transactions with pinned gas price, Multicall3 registered explicitly, chunked log scanning, Shanghai EVM target.
- **QA harness** (`scripts/simulate-traffic.ts`) — a viem-based end-to-end simulator with randomized pacing, pending-nonce management, balance safeguards, and an automatic sweep that returns test tokens to the demo wallet. Full results in [`qa-report.json`](https://github.com/Rujekk/bagipay/blob/master/qa-report.json).

### Network

| | |
| --- | --- |
| Network | QDay Aevum Testnet |
| Chain ID | 44005 (`0xabe5`) |
| RPC | https://rpc-test.qday.info |
| Explorer | https://explorer-test.qday.info |
| Token | tUSD8 — `0x456569838f1d43009A91ebA4263147Afd7233483` (ERC-20, 6 decimals) |
| Gas token | tQDAY (18 decimals) |

### On-chain proof (all testnet, no real funds)

BagiPay was exercised end-to-end by its own QA simulator: **22 live transactions, 22 successful, 0 reverts** — P2P transfers, invoice settlements, split-bill distributions, gas top-ups, and sweep returns. The complete list is in the README's [On-Chain Proof / Testnet Activity](https://github.com/Rujekk/bagipay#on-chain-proof--testnet-activity) section. Representatives:

- **P2P transfer (0.05558 tUSD8):** https://explorer-test.qday.info/tx/0x7de87e16a6f257a8c7cebbb334f6aa4fa871b914ad217120006d84e6e3f787a4
- **Invoice settlement with on-chain memo `INV-20261202-5264` (0.316744 tUSD8):** https://explorer-test.qday.info/tx/0x22fab7bd366d18a8711e8d56d1d6efe96620acda5599d907414c96450e45c961
- **Split-bill pair, split `SPLIT-86153`, 60/40 (0.090526 + 0.060352 tUSD8):**
  https://explorer-test.qday.info/tx/0xefcecf99e2b290fa34e5d72eca058f6116a51be56179f9a444536707ce81e8d0
  https://explorer-test.qday.info/tx/0x1fa626388cfd3775cfe4f3d44e5e3be11abfb822cfa7ebf139451fc4d1bf572d

---

## Technical Highlight

- **Invoice reconciliation without a custom contract — via calldata the token already accepts.** A standard ERC-20 `transfer(address,uint256)` is exactly 68 bytes of calldata and has no memo field. Before building on assumptions, we **probed** tUSD8 with an `eth_call`: a transfer whose calldata had an ASCII invoice ID appended after the 68 bytes. The call succeeded — the token's decoder reads its two arguments and ignores the trailing bytes. BagiPay therefore appends the invoice ID (e.g. `INV-20261202-5264`) as plain ASCII text to the transfer calldata. We **verified it on-chain**: the input of tx [`0x22fab7bd…45c961`](https://explorer-test.qday.info/tx/0x22fab7bd366d18a8711e8d56d1d6efe96620acda5599d907414c96450e45c961) is the standard 68-byte transfer followed by the hex of `INV-20261202-5264`, readable as text in any explorer's input-data view. A merchant can now match a payment to an invoice from the transaction alone — no wrapper contract, no extra gas beyond a few bytes, no off-chain database. *Honest framing: this is an application-level convention that the tUSD8 contract tolerates, not an official tUSD8 feature; the QA report (`qa-report.json`) flags every such entry with `memoOnChain: true` and records the probe result.*

---

## Submission Checklist

| Item | Value |
| --- | --- |
| GitHub repo | https://github.com/Rujekk/bagipay |
| Live URL | https://rujekk.github.io/bagipay/ (GitHub Pages static export of this repo) |
| Demo video URL | https://github.com/Rujekk/bagipay/releases/download/v1.0-demo/bagipay-demo.mp4 (release `v1.0-demo`; script + narration in `demo/`) |
| Demo wallet (testnet) | `0x1103B8F6A1af197B05f7149C8f56b09400C72746` |
| On-chain proof | https://github.com/Rujekk/bagipay#on-chain-proof--testnet-activity |
| Chain / token | Aevum Testnet 44005 / tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483` |
| Submission deadline | **11 Dec 2026, 16:00 WITA** (08:00 UTC) |
