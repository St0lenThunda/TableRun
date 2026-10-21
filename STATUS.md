# Project Status — TableRun

**Current Phase**: Phase 1 Complete — Bracket Elimination Engine Active  
**Current Version**: `v0.3.0`  
**Last Updated**: 2026-10-21  

---

## 🎯 Completed Objectives

1. ✅ **Bracket Elimination Engine** (`src/engine/bracket/`):
   - Canonical binary fold seeding (`seeding.ts`) with power-of-2 auto-expansion and Round 1 BYE auto-advancement.
   - Single Elimination knockout tree generation and forward slot linking.
   - True Double Elimination engine (`doubleElimination.ts`) with Winners bracket, Losers bracket crossover routing (avoiding early rematches), and Grand Finals Reset sudden-death logic.
   - Comprehensive Match Progression Engine (`progression.ts`) handling rack score commits, winner/loser routing, and championship declaration.
   - 9 automated unit tests in Vitest covering all seeding math, knockout flows, and double elimination dropouts.
2. ✅ **Local-First Dexie.js Schema** (`src/db/index.ts`):
   - Tournaments, Players, Matches, and BilliardTables IndexedDB tables for offline pool hall resilience.
3. ✅ **Single Source of Truth Store** (`src/stores/bracketStore.ts`):
   - Pinia store managing active tournament lifecycle, ready queues, and reactive round calculations.
4. ✅ **Interactive Visual Bracket UI & Connectors**:
   - High-contrast, dark glassmorphism pool-hall design system with custom scrollbars, glowing status pills, seed badges, FargoRate tags, and tactile rack counters (`CompetitorScoreCard.vue`, `ScoreModal.vue`).
   - Clean sub-component decomposition with all files strictly under the 500-line threshold.
   - Dynamic SVG connecting lines (`useBracketConnectors.ts`, `BracketConnectors.vue`) with responsive bounding-rect measurements, glowing flow lines for advanced winners, and animated pulse strokes for active matches.
5. ✅ **Table Allocation & Drag-and-Drop Assignment Engine**:
   - Pinia Table Store (`tableStore.ts`) managing physical venue tables (Diamond 9ft, Brunswick Gold Crown 9ft, Valley 7ft).
   - `TableAssignmentDock.vue`: Interactive dock with drag handles on available tables, drop zones for ready match cards, live in-match status badges, and one-click queue auto-assign.
   - Full drag-and-drop support on `MatchCard.vue` to receive table drops or drag ready matches to tables.
   - Continuous auto-assign availability releasing tables automatically on match completion.
6. ✅ **BCA/WPA Shot Clock & Referee Engine**:
   - 30s shot countdown, 60s break reset, +30s extension bank, active shooter toggles, and match elapsed timer.
   - Web Audio API synthesizer for 10s/5s warnings, 160Hz+220Hz dual sports horns, and extension chimes.
   - Seamless referee launch points across Master Header, Table Quick View, and Match Scorekeeper.
7. ✅ **Venue Bar TV Signage & Kiosk View (`#display`)**:
   - Fullscreen broadcast scoreboard for overhead bar TVs and projectors.
   - High-contrast, large-format table cards with glowing table numbers, live match indicators, Fargo/APA ratings, race thresholds, and real-time competitor rack scores.
   - Upcoming match "ON DECK" and "IN THE HOLE" queue ribbon.
   - URL hash routing (`#display`) for zero-touch venue kiosk launch.
8. ✅ **Progressive Web App (PWA) & 100% Offline Resilience**:
   - Workbox service worker caching all assets for instant loading with zero internet.
   - Custom billiard neon 8-ball vector branding, web app manifest, maskable icons, and app shortcuts.
   - Single-source-of-truth PWA store (`pwaStore.ts`) tracking connectivity and installation prompts.
9. ✅ **Player Phone QR Code & Mobile Portal (`#player`)**:
   - High-contrast QR code generator modal (`QrShareModal.vue`) with 1-click URL copy, high-res placard image download, and venue Wi-Fi IP helper.
   - Mobile-optimized, intuitive player portal (`PlayerPortalView.vue`, `PlayerFinderCard.vue`, `PlayerHeader.vue`).
   - "Find Your Match" instant lookup displaying live table calls, real-time rack score counters, on-deck reminders, active table cards, and read-only match standings.
   - Direct purple `[ QR ]` header action and director menu trigger.
10. ✅ **Real-Time Live Scoring & In-Progress Rack Autosave**:
   - Progression engine method `updateMatchLiveScore` updating rack scores live without premature progression or table freeing.
   - Live synchronization across Dexie IndexedDB, bracket cards, Bar TV overhead signage, and mobile player portals.
   - `ScoreModal.vue` with green pulsing `Live Rack Autosaved` indicator and separate `Keep In Progress & Close` vs `Finalize Match & Advance` buttons.
   - 1-click mini inline rack steppers (`+` / `-`) directly inside `TableQuickView.vue` for immediate director score updates without opening modals.
11. ✅ **Mobile Viewer Read-Only Security & Race Status**:
   - Phone viewers are strictly read-only: displays real-time race standings (`Race to X`), live rack scores, on-deck reminders, and active table calls without edit ability.
   - Replaced open Director switch in mobile header with locked `Viewer Mode` badge and 4-digit Creator PIN (`8888`) unlock modal.
   - Match cards, table assignment docks, and quick-view trays enforce `bracketStore.canEditMatches`, preventing spectators from dragging tables or editing matches.
12. ✅ **Creator-Only Reset Capabilities & PIN Authorization**:
   - Added `creatorToken` and `creatorPin` attributes to the `Tournament` domain model.
   - Device creation tokens are stored in `localStorage` upon tournament initialization (`tablerun_creator_<id>`).
   - `resetTournament(pinOrToken?)` strictly blocks non-creator devices unless verified with the 4-digit Creator PIN (`8888`).
   - Dedicated glassmorphic `ResetTournamentModal.vue` displaying verified creator status for the director and a locked PIN modal for external clients.
13. ✅ **Real-Time Cross-Device Sync & Page Refresh Persistence**:
   - Implemented `loadActiveTournament()` in `bracketStore.ts`: on boot or page refresh, checks Dexie IndexedDB for an existing active tournament and restores state without wiping or resetting to a blank demo.
   - Built `syncService.ts` combining native `BroadcastChannel` (for instant 0ms cross-tab sync) and native `EventSource` (Server-Sent Events) to stream director score edits and table assignments live to mobile phones over Wi-Fi.
   - Added `tableRunSyncPlugin()` to `vite.config.ts` providing `/api/sync/stream`, `/api/sync/state`, and `/api/sync/publish` relays.
   - Extracted `rounds.ts` keeping `bracketStore.ts` well under the 500-line threshold (491 lines).
14. ✅ **Abbreviations & Nomenclature Documentation**:
   - Created dedicated reference guide `docs/vault/07 - UX & Language/Abbreviations & Nomenclature.md` documenting all match codes (`R1-M1`, `W1-M1`, `WF`, `L1-M1`, `LF`, `GF-1`, `GF-RESET`), handicap scales (`FR`, `SL`), tournament formats, table identifiers, and URL view modes.
   - Updated `README.md` and Obsidian vault Map of Content (`docs/vault/00 - Overview/MOC.md`).
15. ✅ **Sales Presentation & Commercial Feature Guide**:
   - Built comprehensive sales deck and feature presentation in `docs/vault/05 - Sales & Outreach/Sales Presentation & Feature Guide.md` detailing operational ROI for pool halls, table turnover benefits, beverage revenue growth, competitor comparison matrix (vs Challonge, DigitalPool, Scoreholio), customer personas, commercial tiers, and 30-second elevator pitch.
   - Added technical feature specification guide in `docs/vault/02 - Product/Feature Set & Specifications.md`.
16. ✅ **Updated Tournament & Venue Defaults**:
   - Made flat races (`handicapType === 'NONE'`) and `Race to 3` the default across tournament creation, demo initialization, bracket generators, and setup modals.
   - Made `8-BALL` the default game discipline across `App.vue`, `bracketStore.ts`, setup modals, and preset pickers.
   - Set all default venue tables to regulation 9ft tables (`Diamond 9ft` and `Gold Crown 9ft`) in `tableStore.ts`.
17. ✅ **Help, Support & Problem Reporting Modal with Auto-Diagnostics**:
   - Added global `HelpCircle` icon triggers in `TournamentControls.vue`, `DirectorOverflowMenu.vue`, and mobile `PlayerHeader.vue`.
   - Created `helpStore.ts` coordinating modal state and feedback categories (`SUGGESTION`, `PROBLEM`, `QUESTION`).
   - Built `HelpSupportModal.vue` and `TournamentDiagnosticsCard.vue` sub-component (< 500 lines threshold) automatically assembling live tournament telemetry (tournament ID, discipline, format, race, progress %, table count, in-match tables, client role, and offline status).
   - Added 1-click clipboard report generator, pre-filled mailto support launcher targeting `antonio.moses79+tablerunsupport@gmail.com`, and offline `localStorage` persistence (`tablerun_feedback_history`).
18. ✅ **Auto-Assign Tables (Default ON) & 30-Player Demo**:
    - `tableStore.ts` auto-fills tables at tournament start and refills any freed table with the next READY Winners/Losers match (director-only, persisted ⋮-menu toggle). See ADR-004.
    - Added 30-player Double Elim preset, 32-player demo roster, and 8/16/30 name quick-load chips.

---

## 🚀 Next Objectives

1. **Calcutta Auction Ledger**:
   - Player bidding ledger, house deduction %, live prize pool calculation (1st/2nd/3rd/highest bidder payouts), and export/print.
2. **Printable Bracket & Clipboards**:
   - High-contrast 1-page printable stylesheet / SVG layout for physical clipboards and venue walls.
3. **Audio Ambiance & Sound FX Engine**:
   - Cue strikes, ball pockets, and tournament champion fanfare via Web Audio API.

---

## 🧱 Architectural Decisions

- **ADR-001: Local-First with Dexie.js**: All state persists to IndexedDB locally. Offline pool hall operation guaranteed.
- **ADR-002: Spectral Suite Standards**: Anti-God Component compliance (< 500 lines per file), centralized logger utility (`src/utils/logger.ts`), zero native alerts, and strict TypeScript types (`vue-tsc --noEmit`).
- **ADR-003: True Double Elimination**: Full compliance with BCA and US Open rules, including crossover drops and Grand Finals Reset matches.
