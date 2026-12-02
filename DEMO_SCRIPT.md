# BagiPay — Demo Video Script (Aevum Builder Challenge #1)

**Target length:** 90–110 seconds (narration is 1,415 characters ≈ 106 s at a normal
TTS pace of ~800 chars/min). **Narration source:** `demo-narration.txt` (same text,
paragraph per segment). **Language:** English. **Tokens:** testnet only — demo with
small amounts (0.1 / 0.5 tUSD8) so the faucet balance lasts the whole recording.

**Before recording**

- Fund the demo wallet `0x1103B8F6A1af197B05f7149C8f56b09400C72746` from the QDay
  Discord faucet (1 tQDAY + 5 tUSD8 per claim).
- Open two browser tabs: (1) the BagiPay app (local `npm run dev` or the live URL),
  (2) the Aevum explorer — https://explorer-test.qday.info
- Set the wallet to a *different* chain (e.g. Ethereum) before Segment 1 so the
  network-guard moment is real.
- Screen-record at 1080p; keep the mouse deliberate — judges scrub fast.

---

## Segment 1 — Hook & Problem (0:00–0:15)

**Visual cues**

- 0:00–0:05 — Cold open on the BagiPay landing page (navbar balances visible).
  Slow zoom toward the logo/tagline.
- 0:05–0:15 — Connect the wallet while it sits on the *wrong* network; the red
  network-guard banner appears: "Wrong network — switch to Aevum". Do **not**
  click it yet.

**Narration (exact)**

> Sending stablecoins still feels like defusing a bomb: long addresses, wrong
> networks, no receipts. BagiPay fixes that. It is a payment app for tUSD8 on
> QDay's Aevum Testnet, built for people, not just wallets.

## Segment 2 — P2P Send & Merchant QR / Payment Link (0:15–0:40)

**Visual cues**

- 0:15–0:20 — Click the banner's switch button; wallet flips to Aevum (chain
  44005), banner turns into the green "Connected to Aevum" state, balances load
  (tQDAY + tUSD8 in the navbar).
- 0:20–0:28 — Send tab: paste the recipient address, tap the **0.5** preset,
  click Send, approve in the wallet. Tx status cycles
  Signing → Pending on Aevum → Confirmed.
- 0:28–0:40 — Switch to Request mode: enter **0.1 tUSD8** and the note "Coffee".
  Show the generated payment link and QR code. Open the link in a fresh tab —
  the `/pay` checkout arrives pre-filled — and click Pay.

**Narration (exact)**

> Connect your wallet, and BagiPay checks your network. On the wrong chain, one
> click switches you to Aevum, chain 44005. Sending is simple: paste an address,
> tap a preset, confirm. Merchants flip to Request mode, enter an amount, and
> get a payment link and QR code. Scan it, and checkout is pre-filled, ready to
> pay in one tap.

## Segment 3 — Split Bill 60/40 + Receipt (0:40–1:05)

**Visual cues**

- 0:40–0:50 — Split Bill tab: total **0.5 tUSD8**, title "Team lunch", add two
  wallet addresses, set custom percentages **60 / 40**. Show the per-person
  shares (0.30 / 0.20) and the individual share links + QRs.
- 0:50–1:05 — Pay one share from the second wallet (or open its share link and
  pay). On confirmation, open the transaction in History and click through to
  the **digital receipt modal**: hash, timestamp, status, explorer link. Hover
  the Print button.

**Narration (exact)**

> Here is the standout: Split Bill. Enter the total, add your friends' wallets,
> and BagiPay divides it: equal shares, or custom percentages like sixty-forty.
> Everyone gets their own payment link. And every payment produces a clean
> digital receipt, with the transaction hash and explorer link, ready to print
> or share.

## Segment 4 — Technical Proof: On-Chain Invoice Memos (1:05–1:30)

**Visual cues**

- 1:05–1:15 — In Request/Send, make an invoice payment with memo
  `INV-DEMO-001` (0.1 tUSD8). Confirm.
- 1:15–1:25 — Jump to the explorer tab, open that transaction, scroll to the
  **input data**: highlight the standard 68-byte `transfer` calldata and the
  trailing bytes; switch the input view to UTF-8/ASCII so `INV-DEMO-001` reads
  as plain text at the end of the calldata.
- 1:25–1:30 — Cut to the repo: `qa-report.json` and the README section
  "On-Chain Proof / Testnet Activity" — 22 live transactions grouped by
  scenario. (Reference example on camera: invoice tx
  `0x22fab7bd…45c961` carrying `INV-20261202-5264`.)

**Narration (exact)**

> Under the hood, we found something neat. We probed the tUSD8 contract and
> discovered it tolerates extra data appended to a standard transfer, so
> BagiPay attaches the invoice ID as plain text inside the transaction itself.
> No custom contract needed for reconciliation. We proved it live: twenty-two
> real testnet transactions, all successful, all verifiable on the explorer.

*Framing note (do not narrate): the memo is an application-level convention the
tUSD8 contract tolerates — not an official tUSD8 feature. Keep the claim exactly
as worded above.*

## Segment 5 — Closing & Callout (1:30–1:45)

**Visual cues**

- 1:30–1:40 — Back to the app home; balances updated. Open the GitHub repo
  (https://github.com/Rujekk/bagipay) in a tab next to the live app URL.
- 1:40–1:45 — End card: BagiPay logo + repo URL + live URL on screen.

**Narration (exact)**

> BagiPay is open source, live on Aevum Testnet, and ready to try. The GitHub
> repo has the code, the QA report, and every transaction hash. BagiPay: pay
> and split, minus the friction. Thank you.

---

## Production: TTS + ffmpeg templates

Placeholders in `<angle brackets>` — replace with your real file names.

### (a) Synthesize the narration (Helio TTS)

```bash
# Whole script in one pass (paragraphs become natural pauses):
/opt/hatch/bin/tts speak --text "$(cat demo-narration.txt)" \
  --output demo/<narration.mp3>

# Or per segment (easier to align with the recording): split
# demo-narration.txt into seg1.txt … seg5.txt first, then:
/opt/hatch/bin/tts speak --text "$(cat demo/<seg1.txt>)" --output demo/<seg1.mp3>
```

### (b) Mux narration with the screen recording

```bash
# Basic mux — keep the recording's video, replace audio with narration:
ffmpeg -i <screen-recording.mp4> -i <narration.mp3> \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 160k \
  -shortest <bagipay-demo-final.mp4>

# Same, with loudness normalization for a consistent judge-side volume:
ffmpeg -i <screen-recording.mp4> -i <narration.mp3> \
  -map 0:v:0 -map 1:a:0 -c:v copy \
  -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 160k \
  -shortest <bagipay-demo-final.mp4>
```

Notes

- Record the screen **without** audio (or ignore it — the mux maps only the
  narration track).
- If the recording runs longer than the narration, trim dead air first
  (`-ss`/`-to` on the input) rather than stretching the voice; `-shortest`
  ends the video when the shorter stream ends.
- If a segment's visuals run long, re-record that segment instead of
  time-stretching — judges notice.
- Final check before upload: total runtime 1:30–1:50, audio starts within the
  first second, end card visible for ≥3 s after the voice stops.
