# Product Roadmap — TableRun 🎱

> **Vision**: The zero-friction, commercial-grade tournament management and table allocation operating system for cue-sports venues, pool leagues, and billiard halls.  
> *100% Offline-First • Zero Logins • Broadcast Bar TV Signage • Instant Mobile QR Portals*

---

## 🎯 Release Horizons & Progress Status

| Phase | Milestone | Focus Area | Status | Target / Released |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | **v0.1.0 – v0.2.0** | Core Bracket Engine & Local Persistence | **Completed** | Oct 2026 |
| **Phase 2** | **v0.2.0 – v0.3.0** | Multi-Display Ecosystem & Smart Allocation | **Completed** | Oct 2026 |
| **Phase 3** | **v0.3.0** | Landing Showcase, Serverless Sync & Security | **Completed** | Oct 2026 |
| **Phase 4** | **v0.4.0** | Calcutta Ledger, Handicap Matrix & PDF Exports | **In Progress** | Q4 2026 |
| **Phase 5** | **v0.5.0+** | Voice Announcer, Group Stages & Hardware Bridge | **Planned** | Q1 2027 |

---

## Phase 1: Core Bracket Engine & Local Persistence (v0.1.0 – v0.2.0) ✅
*Foundational tournament topology, mathematical seeding, and zero-loss local storage.*

- [x] **Project Architecture & Design System**: Dark glassmorphic arena aesthetic, high-contrast typography, and Spectral Suite modularity guidelines.
- [x] **Pre-Wired Immutable DAG Bracket Engine**: Directed Acyclic Graph topology supporting Single Elimination and True Double Elimination with $O(1)$ forward progression.
- [x] **Recursive Binary Folding Seeding (`seeding.ts`)**: Mathematical serpentine seed pairing ($S \leftrightarrow N + 1 - S$) with automatic Round 1 `BYE` distribution up to 128 players.
- [x] **True Double Elimination Mechanics**: Alternating Losers bracket Consolidation rounds vs. Dropout rounds with rematch prevention and sudden-death Grand Finals Reset (`GF-RESET`).
- [x] **Local-First Database Schema (`Dexie.js`)**: Offline IndexedDB storage for tournaments, matches, players, and tables with automatic schema upgrades.
- [x] **Physical Venue Table Dock (`tableStore.ts`)**: Tracking physical 7ft bar boxes, 8ft home tables, and 9ft regulation tables with two-way drag-and-drop match placement.

---

## Phase 2: Multi-Display Ecosystem & Smart Allocation (v0.2.0 – v0.3.0) ✅
*Turning any venue into an ESPN-grade tournament arena without proprietary hardware.*

- [x] **Overhead Bar TV Display Kiosk (`#display`)**: Fullscreen 4K/1080p kiosk view displaying active tables, rack scores, and live "On Deck" match queues.
- [x] **Mobile Player Portal (`#player`)**: Zero-login, read-only smartphone view with real-time player search and instant match status lookups.
- [x] **BCA/WPA Shot Clock Referee Tool (`#clock`)**: 30s shot timer, 60s break reset, +30s extensions, and Web Audio API synthesized warning beeps and 160Hz+220Hz buzzer horns.
- [x] **Smart Table Allocation Engine**: Event-driven automatic match-to-table pairing with re-entrancy mutex guards and default-ON policy ([`ADR-004`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md)).
- [x] **Tabletop QR Placard Engine (`QrShareModal.vue`)**: Instant SVG/PNG QR code generator for printable table tents and direct mobile phone access.
- [x] **PWA Offline Manifest & Service Worker**: Installable desktop and mobile home screen app capable of running with 100% offline isolation.

---

## Phase 3: Commercial Polish, Serverless Sync & Security (v0.3.0) ✅
*Zero-overhead cloud synchronization, enterprise security hardening, and public presentation.*

- [x] **Root Landing Page Experience (`LandingPageView.vue`)**: High-impact root (`/`) landing page with interactive match score preview card, animated grid mesh, and 1-click tournament creation.
- [x] **3-Tier Synchronization Architecture**: Zero-latency same-device `BroadcastChannel`, local LAN Server-Sent Events (SSE), and cloud adaptive delta polling.
- [x] **Serverless Netlify Sync (`netlify/functions/sync.ts`)**: Distributed cloud sync backed by `@netlify/blobs` with zero persistent server costs.
- [x] **Multi-Channel Isolation & Zero-Trust Auth**: 128-bit channel separation, trust-on-first-use 256-bit write bearer tokens, and public credential stripping (`toPublicTournament`).
- [x] **Cryptographic PIN Claiming & Anti-Brute-Force**: 4-digit PIN generation with salted SHA-256 verification, timing-safe comparisons, and 15-minute lockouts.
- [x] **Plug-and-Play Sport Registry (`sportRegistry.ts`)**: Multi-sport expansion framework for billiards, darts, and table tennis.
- [x] **Automated Help & Diagnostics (`HelpSupportModal.vue`)**: Auto-attached diagnostic telemetry for director assistance.
- [x] **Obsidian Knowledge Vault**: Complete technical documentation for Bracket Mechanics, Table Allocation, Sync Protocols, and Venue Setup.

---

## Phase 4: Billiards League Specials & Financial Tools (v0.4.0 — Next Milestone) 🚀
*Financial ledgers, handicap matrices, and tournament director print utilities.*

- [x] **Tournament Financial & Payout Ledger (`PayoutLedgerModal.vue`)**:
  - Gross entry pot, sponsor added cash, venue green fees, and admin fee accounting.
  - Automated payout depth curves (Top 2, Top 4, Top 8, Top 16) with bill denomination rounding ($1, $5, $10).
  - Exact breakage delta balancing to 1st place ensuring 100% envelope reconciliation.
  - Live bracket DAG placement extraction and physical cash disbursement tracking.
  - Late-night prize split calculator: 50/50 Equal splits and Position-Weighted Double Elimination chops.
- [x] **Calcutta Auction Ledger & Payout Calculator (`#calcutta` / `CalcuttaAuctionModal.vue`)**:
  - Live auctioneer block with FargoRate / seed display, tactile `+$5`–`+$100` increments, and `SOLD!` / `PASS` controls.
  - Standard pool hall 50% player buy-back equity rule tracking with automated prize divisions.
  - Roster lot table with filter chips (`All`, `Sold`, `Upcoming`, `Passed`) and jump-to-block actions.
  - Calcutta placement payouts linked directly to bracket DAG winners and winning bidders.
- [ ] **Dynamic FargoRate & APA Equalizer Handicap Matrix**:
  - Auto-calculated race differentials (e.g. Fargo 610 vs. 490 = Race to 6 vs. 4).
  - Built-in APA skill level chart converter (SL 2 to 7).
- [ ] **Printable PDF Bracket & Scorecard Exports**:
  - Vector PDF bracket sheet generation for paper backups and bulletin boards.
  - Printable table assignment call sheets and match score slips.
- [ ] **Round-Robin Group Stage into Double Elimination**:
  - Pool play / round-robin preliminary groups feeding top finishers into the championship playoff bracket.
- [ ] **Enhanced Match Clock Binding**:
  - Direct 1-click binding of shot clocks to specific active tables from the Director shelf.

---

## Phase 5: Voice Announcer, Smart Bar Integrations & Enterprise (v0.5.0+) 🔮
*Automated venue audio, entry fee payments, and multi-venue division management.*

- [ ] **Web Speech API Automated Table Call Voice Announcer**:
  - Synthesized audio table callouts over venue PA systems: *"Now playing on Table 4, Match W2-M1: Shane Van Boening vs. Joshua Filler."*
- [ ] **Digital Entry Fee Collection & Digital Tip Jar**:
  - Deep-link integration with Stripe, Venmo, CashApp, and PayPal QR codes on the `#player` portal.
- [ ] **Multi-Venue Division Aggregation**:
  - Inter-bar travel leagues aggregating match results across multiple remote locations simultaneously.
- [ ] **Bluetooth Low Energy (BLE) / WebSerial Scoreboard Bridge**:
  - Output match rack scores directly to physical LED digital scoreboard digits hanging over venue tables.
