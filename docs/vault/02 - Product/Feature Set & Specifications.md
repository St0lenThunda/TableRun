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

## 6. Technical Architecture & System Requirements

- **Client Framework**: Vue 3 (`<script setup lang="ts">`) + Vite.
- **State Architecture**: Pinia modular stores adhering to strict Single Source of Truth (SSOT).
- **Offline Storage**: Dexie.js (IndexedDB wrapper) with zero cloud dependencies.
- **Offline Delivery**: Progressive Web App (PWA) with Workbox Service Worker caching.
- **Design System**: High-contrast Dark Glassmorphism, Vanilla CSS tokens, Lucide vector icons.
- **File Modularity**: 100% compliance with Anti-God Component standards (all files strictly `< 500 lines`).
- **Browser Compatibility**: Chrome, Safari, Edge, Firefox (Desktop & Mobile iOS/Android).
