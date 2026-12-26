# TableRun 🎱

![ASTP — Another Stolen Thunda Product](https://img.shields.io/badge/ASTP-Another%20Stolen%20Thunda%20Product-06b6d4?style=for-the-badge&labelColor=090d16)

> **Offline-first tournament, bracket, and venue table manager.**
> Designed for pool leagues and venues, with zero logins, instant Bar TV signage, and seamless expansion to any tournament sport.

---

## ⚡ The Core Problem TableRun Solves

Cloud-based tournament tools (like Challonge) break down in the real world:
- **Zero-Signal Basements**: Pool halls, dive bars, and convention centers often have dead-zone Wi-Fi and cell reception.
- **Player Friction**: Players drinking at a table shouldn't need an account, password, or app store download to see their next match.
- **Bar TV Utility**: Venues need physical **Table Allocation** (*"Table 3: Dave vs. Sarah"*) and **On-Deck Queues** clearly visible on venue screens alongside bar promos.

TableRun runs **100% offline**, saves locally using Dexie.js (IndexedDB), and formats matches for both the Tournament Director's laptop and full-screen venue displays.

---

## 🏗️ Architectural Foundations

Built with maximum architectural parity to the **Spectral Suite** ecosystem:
- **Core Framework**: Vue 3 (`<script setup lang="ts">`)
- **State Management**: Pinia stores with strict Single Source of Truth (SSOT)
- **Local Persistence**: Dexie.js (IndexedDB) with zero-cloud requirement
- **Design System**: Vanilla CSS Glassmorphism & High-Contrast Display Mode
- **Rules Engine**: Decoupled bracket algorithms (Single/Double Elimination, Round Robin, Swiss)

---

## 🏷️ Bracket Codes & Abbreviations Reference

TableRun utilizes standardized, compact codes on bracket cards, table indicators, and mobile views:

| Category | Code | Meaning |
| :--- | :--- | :--- |
| **Single Elimination** | `R{round}-M{match}` | Round and Match number (e.g. `R1-M1`, `R2-M3`). |
| **Winners Bracket** | `W{round}-M{match}` | Winners bracket round and match (e.g. `W1-M1`, `W2-M2`). |
| **Winners Finals** | `WF` | Concluding match of the undefeated Winners bracket. |
| **Losers Bracket** | `L{round}-M{match}` | Losers (one-loss) bracket round and match (e.g. `L1-M1`, `L4-M2`). |
| **Losers Finals** | `LF` | Concluding match of the Losers bracket. |
| **Grand Finals** | `GF-1` | Championship match between Winners champion and Losers champion. |
| **Grand Finals Reset** | `GF-RESET` | Sudden-death match triggered if the Losers champion beats the Winners champion in `GF-1`. |
| **Competitors** | `P1` / `P2` | Top competitor (`P1`) / Bottom competitor (`P2`). |
| **Ratings** | `FR` / `SL` | FargoRate numerical rating (`FR 720`) / APA Skill Level (`SL 6`). |
| **Table Indicators** | `tbl-{N}` / `Table ?` | Assigned venue table ID / Green pill indicating a match is ready for table allocation. |
| **Device Routes** | `#display` / `#player` | Overhead Bar TV signage kiosk / Mobile read-only player phone portal. |

*For complete details, see [docs/vault/07 - UX & Language/Abbreviations & Nomenclature.md](docs/vault/07%20-%20UX%20&%20Language/Abbreviations%20&%20Nomenclature.md).*

---

## 🚀 Quickstart

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Type check
npm run build
```

---

## 🎯 Roadmap & Key Features

- [x] **Decoupled Tournament Engine**: Pure TypeScript match nodes and immutable DAG elimination math.
- [x] **Table Allocation Scheduler**: Queue matches to physical tables based on match status and table availability.
- [x] **Bar TV / Display Mode**: Full-screen 1080p/4K signage view with live match ticker and on-deck queues.
- [x] **Billiards Handicap Matrix**: FargoRate & APA skill-tier conversions with flat race options.
- [x] **Tournament Financial & Payout Ledger**: Gross/Net prize purse, green fee deductions, bill rounding ($1, $5, $10), and late-night chop agreements.
- [x] **Calcutta Auction Tracker**: Live auctioneer bidding block, 50% player buy-back equity rule, and bracket placement payouts.
- [x] **Continuous Ambient Pocket Haptics**: Persistent repeating vibration alarm (2.2s loop) with mandatory player confirmation modal (`[ I'M ON MY WAY (CONFIRM) ]`) and 60s safety ceiling.
- [x] **Champ's 8-Ball League Suite (`#league`)**: 7-team 14-week schedule, match date picker, Roster/Bench/Sub lineup builder, multi-phone co-captain sync with opponent login notifications, 1-sided scorebook auto-fill & unlocked cross-team editing, and dues/standings/awards tracking.
- [x] **Owner & Media Stick Fleet Admin (`#owner` / `#admin`)**: Venue league entitlement gate, batch stick minting (`TR-STICK-###`) with printable QR box labels, QR tap-to-claim, 35-day dead-man's lease, and remote/offline HMAC-SHA256 kill & unlock codes.
- [x] **Autonomous Pool Hall Swarm Simulator (`#swarm`)**: Seeded discrete-event 2D floorplan simulator with 0.25x–100x playback and Monte Carlo batch sweeps.
- [ ] **Export Engine**: 1-click printable PDF score sheets and bracket backups.

## 🚀 Deploying to Netlify

`netlify.toml` and `.nvmrc` are already configured (build: `npm run build`, publish: `dist`, Node 22).

1. In Netlify: **Add new site → Import from Git → GitHub → `St0lenThunda/TableRun`**.
2. Leave the detected settings (build `npm run build`, publish `dist`) and deploy.
3. Open the site URL on a phone and choose **Add to Home Screen** to install the PWA.

> [!NOTE]
> Cross-device live sync uses the built-in `/api/sync/*` relay backed by Netlify Blobs in production (`netlify/functions/sync.mts`) and the Vite dev middleware locally (`server/syncCore.ts`), with automatic offline Dexie persistence when signal drops.

---

## ⚖️ Legal, Trademarks & Dependency Audit

- **License & Policies**: See [LICENSE](./LICENSE), [PRIVACY.md](./PRIVACY.md), and [TERMS.md](./TERMS.md). TableRun is a non-custodial scorekeeping and arithmetic utility; it does not hold, transmit, or wager funds.
- **Trademarks**: `FargoRate®` and `APA®` are trademarks of their respective owners. TableRun is not affiliated with, endorsed by, or sponsored by FargoRate or APA.
- **Dependency Licenses**: Production dependencies (`@netlify/blobs`, `@netlify/functions`, `dexie`, `lucide-vue-next`, `pinia`, `qrcode`, `vue`) are permissive (`5 MIT`, `1 Apache-2.0`, `1 ISC`).
