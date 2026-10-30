# Product Feature Set & Technical Specifications

> **System Specifications, Architecture Capabilities, and Functional Matrices for TableRun.**

---

## 1. Core Elimination Engine

### Supported Bracket Formats
- **Single Elimination (Knockout)**: Power-of-2 canonical binary tree from 4 to 128+ players.
- **True Double Elimination**: Full Winners bracket, Losers bracket crossover routing (avoiding early rematches), and automatic Grand Finals Reset (`GF-RESET`) sudden-death championship match.
- **Round Robin** *(Roadmap)*: Group stage round-robin schedules with match point tallies.
- **Swiss System** *(Roadmap)*: Non-eliminating multi-round pairing based on cumulative match records.

### Seeding & Bracket Math
- **Canonical Binary Fold Seeding**: Pairs top seeds against lowest seeds (e.g. Seed 1 vs Seed 16, Seed 2 vs Seed 15) to preserve bracket integrity.
- **Automatic Power-of-2 Padding**: Automatically computes ceiling power-of-2 bracket sizes (`4, 8, 16, 32, 64, 128`) and awards Round 1 `BYE` advancements to the highest-seeded players.
- **Cross-Bracket Loser Routing**: Losers from Winners Round 1 drop to Losers Round 1; Winners from subsequent rounds drop to even Losers rounds with inverted indexing to prevent premature rematches.

---

## 2. Table Allocation & Physical Venue Management

### Table Models & Sizing
- **Physical Table Records**: Custom table naming, numbering, physical surface size (`7ft Valley bar box`, `8ft home table`, `9ft Diamond Pro-Am / Brunswick Gold Crown`).
- **Real-Time State Machine**: `AVAILABLE` | `IN_MATCH` | `WARMUP` | `RESERVED` | `MAINTENANCE`.
- **Match Association**: Stores active match references with automated assignment and cleanup.

### Interaction & Scheduling
- **Two-Way Drag-and-Drop**: Native HTML5 Drag and Drop API supporting dragging match cards onto tables and dragging table pills onto match cards.
- **Table Quick View Popover**: Modal-free inspection tray displaying active match participants, current race score, table size, match elapsed time, and mini rack steppers (`+` / `-`).
- **Continuous Auto-Assign**: Priority queue evaluates waiting matches (`READY`) and assigns available tables immediately with 1 click.
- **Automated Table Release**: When a match is finalized, the assigned table is automatically returned to `AVAILABLE` status for the next waiting match.

---

## 3. Real-Time Scoring & Progression

### Scorekeeping Workflow
- **Live Rack-by-Rack Autosave**: Directors can record score increments as racks finish without prematurely concluding matches or clearing tables.
- **Immediate Data Persistence**: All rack scores and match lifecycle states persist instantly to Dexie.js (IndexedDB).
- **Match Finalization Guard**: Prevents accidental finalization until one player reaches the required race target.
- **Winner / Loser Propagation**: Automatically advances the winner to the next round slot (`nextMatchId`, `nextMatchSlot`) and routes the defeated player to the Losers bracket or eliminates them.

---

## 4. Hardware Display & Mobile Integration

### Fullscreen Bar TV Signage Kiosk (`#display`)
- **Resolution Support**: Optimized for standard 1080p and 4K venue displays, projectors, and digital signage sticks (Chromecast, Fire TV, Raspberry Pi).
- **Zero-Touch Kiosk**: Direct URL routing (`#display`) automatically strips navigation sidebars and headers for borderless kiosk presentation.
- **Broadcast Scoreboards**: High-contrast, large-format table cards with glowing table numbers, active player names, live rack counters, and game discipline tags.
- **Upcoming Queue Ribbons**: Real-time "On Deck" and "In The Hole" scrolling ribbons informing players who is scheduled next.

### Mobile Player Portal (`#player`)
- **QR Code Placard Generator**: Built-in modal generates high-contrast QR codes and downloadable high-resolution graphics for barstools and tables.
- **No-App Experience**: Runs entirely in the mobile web browser. Zero app store downloads, zero account registration.
- **Find Your Match Search**: Instant auto-filtering player directory showing active match status, assigned table, and current score.
- **Persistent Repeating Haptic Table Alert (Digital Pager)**: In loud, high-decibel pool halls, standard notifications are missed. TableRun commands the phone's native vibration motor (via Web Vibration API on Android and hybrid sub-bass impulse on iOS Safari) to buzz continuously every 2.2 seconds when a match is called to an active table.
- **Mandatory Confirmation Lifecycle**: The repeating vibration alert **only stops when explicitly confirmed** by the player tapping `[ I'M ON MY WAY (CONFIRM) ]` in the high-priority glowing modal (`TableCallAlertModal.vue`). Confirmation issues `navigator.vibrate(0)` to cancel hardware motor queues and delivers a crisp tactile acknowledgment.
- **Safety Ceiling (60s)**: Built-in 60-second automatic safety ceiling (`ALERT_TIMEOUT_MS = 60000`) prevents battery depletion if a player leaves their phone unattended.
- **Spectator Security**: Strict read-only viewer mode (`bracketStore.canEditMatches === false`). Spectators cannot edit scores, drag tables, or reset tournaments.

### Shot Clock & Referee Engine (`#clock`)
- **WPA / BCA Regulation Compliance**: 30-second standard shot timer, 60-second break shot countdown, and +30-second extension bank.
- **Web Audio API Synthesizer**: Produces custom audio alerts including 10s tick, 5s urgent beep, 160Hz+220Hz dual sports horns, and extension tones.
- **Visual Alert States**: Green normal state (`> 10s`), amber warning state (`<= 10s`), pulsing red critical state (`<= 5s`).

---

## 5. Security & Multi-Device Governance

### Device Verification
- **Creator Hardware Token**: Device initializing a tournament is minted a unique cryptographic `creatorToken` stored in local browser storage.
- **4-Digit Creator PIN**: Protected by a customizable 4-digit PIN (default: `8888`).
- **Role-Based Protection**: Non-creator devices attempting to reset the tournament or access director tools are prompted for the Creator PIN.

### Cross-Device Synchronization
- **BroadcastChannel API**: 0ms instant tab-to-tab synchronization across multi-monitor setups.
- **Server-Sent Events (SSE)**: Real-time unidirectional event stream relaying live director edits across the venue Wi-Fi to all connected mobile phone portals.

---

## 6. Tournament Financial & Payout Ledger

### Cash Purse & Deductions Accounting
- **Gross Entry Calculation**: Computes registered competitor pot ($N \times \text{Entry Fee}$).
- **Added Money Support**: Real-time integration of venue or sponsor cash infusions.
- **Green Fee Deductions**: Automatically calculates venue table rental deductions per player.
- **Director Admin Fees**: Configurable administrative percentage deduction from gross pot.

### Cash Denomination Rounding & Breakage
- **Bill Denominations**: Cash-friendly rounding to $1, $5, or $10 bills to match physical bills on hand.
- **Breakage Balancing**: Remainder delta between sum of rounded tiers and net purse is mathematically absorbed by 1st place, guaranteeing 100% purse balance down to the dollar.
- **Automated Payout Depth**: Auto-selects Top 2, Top 4, Top 8, or Top 16 curves based on field size.
- **DAG Placement Extraction**: Directly identifies 1st, 2nd, 3rd, 4th, and 5th/6th place finishers as matches complete in the bracket tree.
- **Cash Disbursement Tracking**: Tactile `Mark Paid` checkmarks allow tournament directors to log physical envelopes handed out during awards.

### Late-Night Prize Split Calculator (Chops)
- **Equal Split (50/50 or N-Way)**: Even distribution of remaining cash pot across all surviving finalists with remainder balanced to top seed.
- **Position-Weighted Split (Double Elimination)**: Grants an equity premium ($\approx 62\% / 38\%$) to the undefeated Hot Seat champion, reflecting the challenger's necessity to win two consecutive sets.

---

## 7. Calcutta Auction Ledger (`#calcutta`)

### Live Auctioneer Block
- **Lot Information**: Displays competitor name, seed number, and FargoRate / skill rating.
- **Tactile Increment Controls**: One-tap bid adjustments (`+$5`, `+$10`, `+$25`, `+$50`, `+$100`) and custom bid inputs.
- **Bidder Attribution**: Tracks buyer name or paddle number for every winning bid.
- **Rapid Navigation**: Single-key lot progression (`SOLD!` and `PASS`).

### Standard Pool Hall 50% Buy-Back Rule
- **Player Buy-Back Right**: Built-in toggle to record when a player exercises their traditional right to purchase back 50% equity of their lot from the winning bidder.
- **Automated Payout Split**: Directly divides final Calcutta prize payouts between the winning bidder and the competitor.
- **Venue / Charity Cut**: Configurable percentage deduction (0% – 20%) retained by house before net distribution.

---

## 8. Owner Admin Suite & Self-Aware Hardware Fleet (`#owner` / `#admin`)
*Strictly internal operator governance — isolated from spectator feeds and customer sales tiers.*

### Multi-Venue CRM & Vanity Broadcast Slugs
- **Master PIN Barrier (`OwnerPinModal.vue`)**: 4-digit PIN security challenge (default `9999`, rotatable) with session isolation (`sessionStorage`).
- **Facility Profiles (`OwnerVenuesTab.vue`)**: Stores venue contact details, Wi-Fi SSID/password with 1-click copy, physical table fleet inventory (`7ft`/`8ft`/`9ft`/`10ft` availability), and license status.
- **Live Vanity Slug Sync**: Saving a venue's broadcast slug immediately calls `reconnectSyncChannel()`, updating `setOwnChannelId`, browser query params (`?channel=<slug>`), and live SSE/BroadcastChannel listeners.

### Warehouse Stock & Self-Aware Media Sticks
- **Warehouse vs. Deployed Inventory (`OwnerHardwareTab.vue`)**: Separates unassigned stock (`IN_STOCK`: `• Factory Sealed Box` or `✓ Flashed & Ready`) from active venue units (`DEPLOYED`), with 1-click deploy and stock recall.
- **1-Tap Batch Minting & Printable Box Stickers (`OwnerStickBatchModal.vue`, `OwnerStickLabelSheet.vue`)**: Mints 1–20 sticks in a single action with sequential `TR-STICK-###` tags, 128-bit cryptographic keys, and print-ready QR box labels (`?stick=...&k=...#display`).
- **Autonomous Stick Runtime & HUD (`useStickRuntime.ts`, `StickHud.vue`)**: Provisioned sticks auto-register into stock on first boot, send 30s heartbeats (`/api/sync/stick-checkin`) reporting viewport resolution, app version, and boot count, and expose an on-screen HUD via the remote `I` / `INFO` key or top-left touch hotspot.
- **Ladder-Friendly QR Tap-to-Claim (`StickClaimScreen.vue`, `OwnerStickClaimModal.vue`)**: Unassigned sticks display a claim QR (`?claim=TR-STICK-###`); scanning with a phone opens `#owner` to assign the venue, screen name, feed, and overscan preset over the air without touching the TV remote.

### Non-Payment Enforcement & Offline License Guard (`licenseGuard.ts`)
- **Over-The-Air Cloud Kill Switch (`OwnerStickSecurityModal.vue`)**: Remote `Suspend Stick` toggle locks delinquent sticks on their next check-in (`StickLockScreen.vue`).
- **35-Day Dead-Man's Lease**: Monthly venue sticks hold a 35-day local lease that auto-renews while online and in good standing; if Wi-Fi is unplugged to evade billing, the stick locks itself offline when the lease expires.
- **Deterministic 6-Digit Offline Service Codes (`StickCodeEntry.vue`)**: Monthly rotating HMAC-SHA256 codes (`KILL`, `UNLOCK`, `RENEW`) verified 100% offline on the stick with previous-month rollover tolerance.

### Internal Financial Ledger & Portable Backups
- **Offline Ledger (`OwnerFinancialsTab.vue`)**: Tracks operator transactions across Cash, Cash Envelope, Check, Stripe, Venmo, and Zelle.
- **1-Click JSON Backup & Restore (`OwnerSecurityTab.vue`)**: Full export/import of venues, hardware (including `stickKey` secrets), and ledger entries (`Dexie.js` v2).

---

## 9. Technical Architecture & System Requirements

- **Client Framework**: Vue 3 (`<script setup lang="ts">`) + Vite.
- **State Architecture**: Pinia modular stores adhering to strict Single Source of Truth (SSOT).
- **Offline Storage**: Dexie.js (IndexedDB wrapper) with zero cloud dependencies.
- **Offline Delivery**: Progressive Web App (PWA) with Workbox Service Worker caching.
- **Design System**: High-contrast Dark Glassmorphism, Vanilla CSS tokens, Lucide vector icons.
- **File Modularity**: 100% compliance with Anti-God Component standards (all files strictly `< 500 lines`).
- **Browser Compatibility**: Chrome, Safari, Edge, Firefox (Desktop & Mobile iOS/Android).

