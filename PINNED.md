# 📌 Pinned Context

> Last pinned: 2026-10-21T16:30:00-04:00  
> Session: Multi-Sport Architecture Analysis, Security S1+S2 Implementation (Channel Isolation & Auth), and Multi-Sport App Identity Brainstorm. 65/65 tests pass.

## What Was Done
- **Netlify Serverless Sync & Adaptive HTTP Delta Polling**:
  - Implemented Netlify Function (`netlify/functions/sync.ts`) backed by `@netlify/blobs` with memory fallback.
  - Implemented client-side adaptive delta polling (`/api/sync/state?since=...`) with screen visibility throttling in `syncService.ts`.
  - Added full test coverage for delta polling and timers (`65/65 tests passing`).
- **Security Hardening (S1 & S2)**:
  - **Shared Sync Core** (`server/syncCore.ts`): Built platform-agnostic, zero-dependency sync core used by both Netlify Function and Vite dev server.
    - **Channel Isolation (S1)**: Replaced single global snapshot with per-channel storage (`ch/<channelId>/snapshot`), preventing cross-venue collisions.
    - **Write Authentication (S1)**: Enforced Trust-On-First-Use (TOFU) bearer token secrets on `POST /api/sync/publish`.
    - **Credential Stripping (S2)**: Director credentials (`creatorPin`, `creatorToken`) are severed before public storage/broadcast; added `creatorLocked` flag.
    - **Server-Side PIN Claim & Brute-Force Lockout**: Added `POST /api/sync/claim` with SHA-256 salted PIN comparison, 5-attempt threshold, and 15-minute lockout timer.
  - **Client Channel Module** (`src/services/syncChannel.ts`): Standalone leaf module managing channel IDs, cryptographic write secrets, URL-safe RNG, and sanitized public tournament projections.
  - **Vite & Netlify Parity**: Updated both adapters to run the exact same sync core logic.

## What's Next
- [ ] [P0] Complete S1+S2 client integration: Wire `syncChannel.ts` into `syncService.ts`, `bracketStore.ts`, `QrShareModal.vue`, and `PlayerHeader.vue` so viewer links include `?channel=...` and PIN unlock calls `/api/sync/claim`.
- [ ] [P1] Sport Pack Architecture (A1 & A3): Define `SportPack` interface and extract default Billiards engine/vocabulary into `src/sports/billiards/` (Plug-and-Play pattern).
- [ ] [P1] Second Sport Pack Implementation (Decision 2 Pinned): Build second sport pack (candidate: **Darts** or **Table Tennis**) to prove the plug-and-play contract.
- [ ] [P2] Performance Boosts (P1 & P2): Add O(1) `matchById` computed Map index and replace deep watchers on `matches` with numeric revision counters.
- [ ] [P2] Domain Generalization (A2): Transition `BilliardTable` to `Venue` and `fargoRate` to `ratings` with seamless Dexie v2 database schema migration.
- [ ] [P3] Calcutta Auction Ledger: Player bidding ledger, house deduction %, live prize pool calculation, and winning bidder payout tracking.
- [ ] [P3] Printable Bracket & Clipboards: High-contrast 1-page print stylesheet / SVG export for physical paper clipboards.
- [ ] [P3] Audio Ambiance & Sound FX: Sport-specific audio packs (pool cue strikes, dart thuds, ping pong bounces) via Web Audio API.

## Pinned Decisions
- **Decision 1 (Security S1+S2)**: Approved and currently in progress.
- **Decision 2 (Second Sport Pack)**: Pinned for execution right after Phase 1 security and Phase 3 billiards pack extraction. Leading candidates:
  1. **Darts**: 501 / Cricket, Legs & Sets, Dartboards, PPD/MPR ratings.
  2. **Table Tennis (Ping Pong)**: Singles/Doubles, Games & Matches, Tables/Courts, USATT/Ratings Central.
  3. **Esports / Fighting Games**: Best of 3/5, Games/Rounds, Stations/Setups, Elo/Matchmaking rating.
  4. **Pickleball / Badminton**: Games to 11/15, Courts, DUPR ratings.
- **Decision 3 (Multi-Sport Naming / Branding)**: Brainstorm completed below.

## Known Issues
- None. (Zero open regressions; all 65 unit tests pass).

## Hot Files
- [server/syncCore.ts](file:///Users/thunda/Desktop/Development/TableRun/server/syncCore.ts) - Single source of truth for channel storage, write auth, and PIN claim lockout
- [src/services/syncChannel.ts](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts) - Client channel identity and credentials manager
- [src/services/syncService.ts](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts) - Real-time sync hub and delta poller
- [netlify/functions/sync.ts](file:///Users/thunda/Desktop/Development/TableRun/netlify/functions/sync.ts) - Netlify serverless sync function adapter
- [src/stores/bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts) - Bracket engine SSOT & creator authorization
- [src/components/common/QrShareModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue) - QR code sharing & channel URL generator
