# Project Status — TableRun

**Current Phase**: Phase 16 — Launch Readiness: Security, Ops Monitoring, Full Backups & Legal Notices  
**Current Version**: `v0.27.0`  
**Last Updated**: 2026-12-25  

---

## 🎯 Completed Objectives

1. ✅ **Launch Readiness — Ops Monitoring, Full Backups, Legal Notices & Security Audit (`v0.27.0` — see [Walkthrough](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/2026-12-25-launch-readiness-security-ops-and-backups.md), `ADR-031`, `ADR-032`)**:
   - **Legal & Non-Custodial Notices**: Added `LICENSE`, `PRIVACY.md`, `TERMS.md`, `FargoRate®`/`APA®` attribution + npm dependency license audit (`5 MIT`, `1 Apache-2.0`, `1 ISC`) in `README.md`, and score-and-math-only disclaimers in `CalcuttaAuctionModal.vue` and `PayoutLedgerModal.vue`.
   - **Trusted IP & League Audit (`ADR-031`)**: Hardened `resolveClientIp` in `netlify/functions/sync.ts` (trusted Netlify IP only, `403` fail closed), added `20`-revision league audit buffer (`GET /api/sync/history`, owner-only `POST /api/sync/rollback`), and added `GET /api/sync/health`.
   - **Ops, Backups & Onboarding (`ADR-032`)**: Added `src/utils/errorReporter.ts`, `docs/vault/10 - Operations & Stewardship/Secret Rotation & Monitoring Runbook.md`, `src/utils/fullBackup.ts` (all 8 Dexie tables + `localStorage`), and `FirstNightGuideModal.vue` in `HelpSupportModal.vue`.

2. ✅ **Owner Sales Kit, Multi-Venue Ledger, Receipt PDF Fix & PIN `0415` (`v0.26.0`–`v0.26.1`)**:
   - **Printable Commercial Sales Collateral (`docs/sales/`, `public/sales/`, `OwnerSalesKitTab.vue`)**: Added `💼 Sales Kit` tab in `#owner` linking to 8 print-ready HTML/SVG packets, ROI calculator, TD agreement, sponsor media kit, battle card, QR table tents/coasters, and cold walk-in scripts.
   - **Multi-Venue Ledger & Overview (`OwnerFinancialsTab.vue`, `OwnerAllVenuesTable.vue`, `ownerFinancialsHelpers.ts`)**: Added **Venue** column, search/category/status/venue filters, dynamic summary cards, editable uniform description auto-fill, 3 sample venues generator, and side-by-side venue table.
   - **Official Receipt PDF Fix & PIN (`OwnerReceiptModal.vue`, `ownerStore.ts`)**: Fixed blank PDF print CSS (`@media print`) with formal receipt copy and updated default Owner Master PIN to `0415`.
   - **Sync Security, Audit History & CI Hardening (`server/syncCore.ts`, `netlify/functions/sync.ts`, `vitest.config.ts`)**: Added atomic `storage.update` league snapshot merging, shape/size/`30/min` publish guards, trusted-IP fail-closed rate limiting, 20-revision league audit history & owner rollback (`/api/sync/history`, `/api/sync/rollback`), `fake-indexeddb` test setup, ESLint/Prettier, and coverage thresholds.

2. ✅ **Bracket Pinch-Zoom, Dynamic Table Controls, Multi-Venue League Rooms & Sales Packet (`v0.25.0` — see [Walkthrough](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/2026-12-18-pinch-zoom-dynamic-tables-and-league-rooms.md), `ADR-028`, `ADR-029`, `ADR-030`)**:
   - **Pinch-Zoom & Pan Viewport (`#bracket`)**: Added `usePinchZoom.ts`, `BracketZoomControls.vue`, and transform-aware `useBracketConnectors.ts` SVG path scaling (`0.4x`–`2.0x`).
   - **Mid-Competition Table Add/Remove (`#bracket`, `#league`)**: Added `+ Add Table` (`addNextTable`), `removeTable` match release & re-assign, `bracketStore` `result.tournamentUpdated` completion merge, and `ChampsMultiTableLiveBar.vue` `3`–`8` stepper with displaced `liveSheets` rebalancing.
   - **Multi-Venue League Room Picker (`#league`)**: Added `getLeagueChannelId`, `setLeagueChannelId`, and `ChampsChannelPickerModal.vue` for isolated venue and simultaneous league-event rooms.
   - **Commercial Sales Packet & E2E Replication**: Built `docs/sales/TableRun_Sales_Packet.html` (6 Letter pages + QR code) and `tests/e2e/doubleElim14TableExpansion.test.ts`.

2. ✅ **End-of-Tournament Fanfare, 2·1·3 Podium, Square Victory Card & Filigree Theme (`v0.24.0`–`v0.24.1` — see [Walkthrough](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/2026-12-14-ornate-filigree-and-podium-fanfare.md) & `ADR-027`)**:
   - **Bar TV Spotlight (`#display`)**: Added `TvChampionSpotlight.vue` with a 2 · 1 · 3 glossy black and metallic cylindrical podium (`1st` gold + laurel wreath, `2nd` silver, `3rd` bronze), scoreline/purse pills, confetti, and `View Tables` dismiss.
   - **Shareable `1080×1080` Victory Card (`#bracket`, `#player`)**: Added `victorySummary.ts` (`renderVictoryCardPng`, `shareOrDownloadVictoryCard`), `VictoryCardPreviewModal.vue`, and `VictoryCardButton.vue`, with touch-aware Web Share and instant desktop PNG download.
   - **Flowery Gold Filigree Theme**: Created `OrnateFiligreeFrame.vue` (`ornate` variant on victory spotlight & preview modal; `subtle` variant on `PayoutLedgerModal.vue` and `ChampsLeagueModal.vue`).
   - **Real-Time Chop Sync & Dexie Fixes (`v0.23.1`–`v0.23.2`)**: Synced `chopAgreement` and `netPrizePurse` across `#display` and `#player`, fixed 2-phone League Night lineup sync (`ADR-022`), added `toPlainRecord` for Dexie structured cloning, and added `sundayTourney112926.test.ts`.

2. ✅ **Pot Manager, Bracket Progression & Demo Wizard Overhaul (`v0.23.0` — see [Walkthrough](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/2026-12-09-pot-manager-bracket-flow-and-demo-wizard.md))**:
   - **Demo Wizard**: Added `Demo: ON / OFF` toggle in `PlayerRosterTab.vue`, started `playerList` empty when Demo Mode is `OFF`, and gated `8 / 16 / 30` presets behind `sponsorStore.isDemoMode`.
   - **Pot Manager**: Renamed `Tournament Financial Ledger` to `Pot Manager`, added 2-column Director Admin Fee (`%` and `$`), added `TOP_3` and `TOP_5` curves filtered by `playerCount`, enabled `POSITION_WEIGHTED` chop for `2+` surviving players, added Winners Finals `Payouts` button + provisional `ledger-table` competitors, auto-opened on completion, and completed tournament on full split payment.
   - **Bracket Flow & Readability**: Filtered `Edit Players` by active bracket lane and table availability, added `BYE` finalization and `syncCompletedFeeders()`, interleaved `LOSERS`/`WINNERS` in `filterReadyQueue()`, fixed dual-lane SVG connector `z-index`, and removed unfocused lane dimming.

2. ✅ **Sync & Stick Relay Security Hardening, Non-HTTPS LAN UUID Fallback & CI (`syncCore.ts`, `stickCore.ts`, `sync.ts`, `randomId.ts`, `.github/workflows/ci.yml`)**:
   - **League Publish & Auth Isolation**: Restricted `isLeaguePayload` bypass to `champs-billiards-8ball` + `STATE_UPDATE`, gated `privateAuth` updates behind a valid `channelSecret`, and serialized first-publisher channel registration via `storage.update()`.
   - **Stick Registration & Clone Enforcement**: Removed anonymous TOFU registration from `handleStickCheckin`, failed closed (`503`) when `TABLERUN_OWNER_SECRET` is unset, required `ownerToken` for new stick registration/enrollment, required per-stick `keyHash` proof on `stick-status`, and required `deviceFp` (`403 FINGERPRINT_REQUIRED`) once provisioned.
   - **Pairing Rate Limits & Fail-Closed Blobs**: Added per-IP + global-backstop rate limiting to `pair-claim` and `pair-status`, expired session cleanup, atomic PIN claim lockouts (`storage.update`), and fail-closed HTTP `503` on Netlify Blobs errors.
   - **Crypto RNG & LAN Fallback**: Replaced `Math.random()` for PINs, tokens, and IDs with `generatePairingPin()` and `randomUuid()` (`crypto.getRandomValues()` fallback on non-HTTPS LAN URLs).
   - **Repo Hygiene & CI**: Untracked symlinks and `screenshots/`, moved root notes into `docs/`, documented `TABLERUN_OWNER_SECRET` in `.env.example`, and added GitHub Actions CI.

2. ✅ **Champ's League Suite Modularization, Defensive Remote Sync, Poolside Touch Ergonomics & League TV Pairing Fix (`champsLeagueStore.ts`, `champsScoresheetStore.ts`, `champsFixtureStore.ts`, `champsHistoricalStore.ts`, `useChampsMultiTable.ts`, `useChampsLineupProposals.ts`, `champsSyncEngine.ts`, `BarTvDisplay.vue`, `useTvPairing.ts`, `syncCore.ts`)**:
   - **Store & Composable Decomposition**: Refactored `champsLeagueStore.ts` from 894 lines down to a 259-line backward-compatible facade backed by `champsScoresheetStore.ts` (334 lines), `champsFixtureStore.ts` (76 lines), `champsHistoricalStore.ts` (212 lines), `useChampsLineupProposals.ts` (225 lines), and `useChampsMultiTable.ts` (335 lines).
   - **Defensive Remote Sync & Memory Optimization**: Added monotonic `revision` and `updatedAt` timestamp conflict checking (`champsSyncEngine.ts`) inside `syncRemoteSheet()` so stale remote updates never clobber uncommitted local score edits. Replaced `JSON.parse(JSON.stringify)` cloning with `structuredClone(toRaw(...))` and converted `seasonStats` to `shallowRef`.
   - **Component Sub-Panel Extraction (< 500 Lines)**: Extracted `ChampsCaptainAcceptanceCard.vue`, `ChampsLineupSetupStep.vue`, `ChampsGuardHandoverForm.vue`, `ChampsMatrixRoundCard.vue`, and `ChampsMatrixTeamsStrip.vue`, bringing `ChampsTeamPickerModal.vue` (357 lines), `ChampsChangingOfTheGuardModal.vue` (325 lines), and `ChampsMatrixView.vue` (238 lines) well under the 500-line ceiling.
   - **Poolside Touch Ergonomics ($\ge 44 \times 44\text{px}$)**: Updated `.key-btn`, `.win-btn`, `.badge-chip`, `.done-btn`, and `.close-btn` across `champsQuickScoreDrawer.css` and `champsLeagueModal.css` to meet $\ge 44 \times 44\text{px}$ hit target standards with active tactile scaling.
   - **League TV Display Pairing Fix**: Fixed the League Display pairing hang by propagating `feed: 'LEAGUE'` through `/api/sync/pair-claim` and `/api/sync/pair-status`, recognizing `champsStore.activeSheet` via `hasActiveBroadcastContent` in `BarTvDisplay.vue`, and correcting the fallback reload URL query syntax (`?channel=...&feed=league#display`).
   - All 55 test files (537 unit & E2E tests) passing in `1.22s`; 0 TypeScript errors.

2. ✅ **Progressive Disclosure Landing Page, 4-Mode Hero Playground, Resumable Bracket State Guard & Venue League Entitlement Gate (`ADR-016`, `landingPlayground.ts`, `LandingPlaygroundWidget.vue`, `LandingFeatureGrid.vue`, `LandingFeatureCard.vue`, `LandingSpecsAccordion.vue`, `licenseGuard.ts`, `OwnerVenueLicenseCard.vue`)**:
   - **Option 5 (4-Mode Interactive Hero Playground)**: Replaced static `LandingHeroPreviewCard.vue` and removed all `"Try Live Demo"` buttons in favor of `LandingPlaygroundWidget.vue` backed by pure engine `src/engine/playground/landingPlayground.ts` (`Live Table & Auto-Assign`, `Purse & Chop Calculator`, `Player Haptic Pager`, and `League Night Matrix`).
   - **Approaches 1, 3 & 4 (Domain Category Tabs, `<details>` Progressive Disclosure Cards & Collapsible 7-Module Spec Drawer)**: Added 5 category filter pills (`Tournaments & Pace`, `League Night Suite`, `Payouts & Calcutta`, `TVs & Phone Pager`, `All (12)`), compact cards (`LandingFeatureCard.vue`) with mutually exclusive `<details name="landing-feature-card">` technical spec drawers, and a collapsed-by-default 7-module specification accordion (`LandingSpecsAccordion.vue`).
   - **Navigation State Cleanup (`bracketStore.hasResumableTournament`)**: Removed duplicate `.active-tourney-banner` and `Resume Live Bracket` CTA from `LandingHero.vue`, consolidating to the single sticky header `Live Bracket` pill in `LandingPageView.vue` bound to `hasResumableTournament` (which ignores completed tournaments and untouched 0-match demo seeds).
   - **Venue League Suite Entitlement & Champ's North Sanctuary (`ownerStore.isLeagueEntitled`, `evaluateVenueLeagueEntitlement`)**: Gated interactive `League Night` / `League Suite` launch buttons (`LandingPageView.vue`, `LandingHero.vue`, `LandingCtaBanner.vue`, `LandingFeatureCard.vue`) and `#league` route (`App.vue`) behind `ownerStore.isLeagueEntitled`. Permanently exempted **Champ's North** (`venue-champs-billiards`, `champs-billiards`, `champs-north`) via `isChampsSanctuaryVenue`, and added a per-venue `League Night Suite (#league)` toggle in `#owner` (`OwnerVenueLicenseCard.vue`).
   - All 46 test files (345 unit tests) passing; 0 TypeScript errors.

2. ✅ **Self-Aware Media Stick Fleet, 35-Day Dead-Man's Lease, Offline Kill/Unlock Codes & QR Tap-to-Claim Provisioning (`ADR-015`, `licenseGuard.ts`, `stickCore.ts`, `useStickRuntime.ts`)**:
   - **Approach 1 (Batch Minting & Printable Box Stickers)**: 1-tap batch minting (`OwnerStickBatchModal.vue`, `batchMintSticks()`) generating sequential `TR-STICK-###` asset tags and 128-bit cryptographic secrets (`stickKey`), paired with a print-ready QR box sticker sheet (`OwnerStickLabelSheet.vue`). Scanning a box label once auto-enrolls the stick and flips its warehouse status from `• Factory Sealed Box` to `✓ Flashed & Ready`.
   - **Approach 2 (Autonomous Stick Runtime & Telemetry HUD)**: Provisioned sticks persist their identity in `localStorage`, track boot counts, and transmit 30s heartbeats (`/api/sync/stick-checkin`) reporting viewport resolution, app version, and active venue channel. Pressing `I` / `INFO` on the TV remote (or tapping the top-left 64×48px hotspot) opens `StickHud.vue`; `#owner` cards render live `🟢 ONLINE` (< 90s), `🟡 Seen recently` (< 15m), or `🔴 OFFLINE` presence dots (`OwnerStickStatusStrip.vue`).
   - **Approach 3 & 4 (Remote Cloud Kill Switch, 35-Day Dead-Man's Lease & Offline HMAC-SHA256 Codes)**: Over-the-air `Suspend Stick` toggle (`OwnerStickSecurityModal.vue`, `/api/sync/stick-control`) locks delinquent sticks on next check-in (`StickLockScreen.vue`). Monthly sticks hold a 35-day local lease that auto-renews while online and in good standing, locking autonomously if Wi-Fi is unplugged to evade billing. Pure `licenseGuard.ts` engine derives monthly rotating 6-digit HMAC-SHA256 codes (`KILL`, `UNLOCK`, `RENEW`) verified 100% offline via `StickCodeEntry.vue` with previous-month rollover tolerance.
   - **Approach 5 (Ladder-Friendly QR Tap-to-Claim)**: Unassigned sticks boot into `StickClaimScreen.vue` displaying a claim QR (`?claim=TR-STICK-###`). Scanning with an operator's phone opens `#owner` straight to `OwnerStickClaimModal.vue` to select venue, screen name, feed, and overscan preset and beam the configuration over the air without touching the TV remote.
   - **Manual Venue Vanity Slug ↔ Live Broadcast Sync (`OwnerVenuesTab.vue`)**: Saving a venue profile immediately calls `reconnectSyncChannel(cleanSlug)` so live broadcast channels and QR placards update in real time.
   - **Warehouse Stock Inventory, Admin Scroll Fix & Cost-Anchored Pricing**: Added unassigned warehouse/trunk stock tracking (`IN_STOCK` vs `DEPLOYED`), fixed full-viewport touch/desktop scrolling in `.owner-admin-container`, and aligned commercial pricing to non-9 cost-anchored rates (`$18`, `$24`, `$42`, `$68`, `$185`, `$385`, `$58`, `$65`, `$115`, `$840`).
   - All 44 test files (332 unit tests) passing; 0 TypeScript errors.

2. ✅ **Mobile League Team Picker Touch Ergonomics & League Night TV Display Pairing (`ChampsTeamPickerModal.vue`, `ChampsLeagueModal.vue`, `TvPairingScreen.vue`, `BarTvDisplay.vue`, `syncService.ts`)**:
   - Wrapped `ChampsTeamPickerModal.vue` in `<Teleport to="body">` with `100dvh` mobile height and momentum touch scrolling.
   - Added 1-tap `Pair TV` action in `#league`, league-aware QR rendezvous (`?pair=XXXXXX#league`), zero-typing camera scan auto-pairing in `App.vue`, `P` remote shortcut in `BarTvDisplay.vue`, and real-time `champsSheet` cross-device sync.

3. ✅ **Approach 3: Unified Captain Roster Management Hub (`ChampsTeamPickerModal.vue`, `ChampsTeamGrid.vue`, `ChampsLineupBuilder.vue`, `ChampsMidMatchSubModal.vue`, `ChampsPromoteSubModal.vue`, `ChampsLineupManager.vue`, `champsLineupEngine.ts`)**:
   - **Clean Slate 7-Team Picker (`ChampsTeamGrid.vue`)**: Replaced example-geared score sheet cards with a neutral 7-team grid showing each team's number, scheduled matchup tonight (e.g. `vs Opponent • Table #`), and live captain status (`Claimed` vs `Unclaimed`). Selecting any team auto-populates the official fixture and roster pool.
   - **Side-by-Side Lineup Builder ("Who's Playing Tonight?", `ChampsLineupBuilder.vue`)**: Dedicated two-column view (Left: Available Shooters with All/Members/Subs filtering; Right: Tonight's 3 Starters) featuring drag-and-drop, 1-tap touch slot swap, live total handicap tally, and 1-click access to mid-match sub and promote sub modals.
   - **Mid-Match Substitution Wizard (`ChampsMidMatchSubModal.vue`, `champsLineupEngine.ts`)**: Solves the real-world pool hall scenario where a substitute (e.g. Bud) plays Rounds 1 & 2, then the starter (e.g. Logan) arrives for Round 3. Prior completed rounds are permanently preserved with Bud's scores and original handicap bonuses via `homeLineupSnapshot` and `awayLineupSnapshot`; subsequent rounds ($\ge 3$) update to Logan with recalculated round handicap points. Captain audit trail automatically logged.
   - **Sub-to-Permanent Roster Promotion (`ChampsPromoteSubModal.vue`, `champsLeagueStore.ts`)**: Upgrades an active substitute to official permanent roster status, updating `seasonStats.teamRosters` and recording the official \$25 dues balance adjustment (\$35 season fee minus \$10 initial sub fee) in `champsDuesStore` under `PLAYER_START`.
   - **Dual Matrix & Pre-Match Integration (`ChampsMatrixView.vue`, `ChampsLineupManager.vue`)**: Direct access to Mid-Match Sub and Promote Sub modals both during initial match setup and live during the match across all 4 rounds.
   - All 41 test files, 281 tests passing in 510ms; 0 TypeScript errors.

2. ✅ **Full Roster Members & Substitutes Pool for League Night (`ChampsRosterMemberPicker.vue`, `ChampsTeamPickerModal.vue`, `ChampsNewSheetModal.vue`)**:
   - When picking a team or starting a scoresheet, all regular starters, reserves, and division substitutes are available for choosing with official handicaps.
   - Category filtering (`All`, `Members`, `Subs`) and quick search.
   - Interactive 3-player lineup slot preview (Slots 1, 2, 3) with live swapping, real-time total handicap updates, and automatic round differential calculation.
   - 1-tap Guest / Unlisted Substitute entry with custom handicap assignment.
   - 280 automated unit tests passing across all 41 test files in 506ms; 0 TypeScript errors.
2. ✅ **2-Table Overhead Bar TV Carousel & Stadium Mode (`#display`, `useTvTableCarousel.ts`, `TvCarouselPagination.vue`)**:
   - **Configurable 2-Up Jumbo vs All-Table Grid Mode (`tvTableLayout: 'PAGED_2' | 'GRID_ALL'`)**: In 2-Up mode, tables are displayed jumbo-sized in pairs for readability across long pool halls and sports bars.
   - **7-Second Hardware-Accelerated Auto-Rotation Engine (`useTvTableCarousel.ts`)**: Rotates tables in pairs every 7000ms with directional CSS slide animations (`.tv-slide-next-*` and `.tv-slide-prev-*`). Automatically suppresses rotation if venue has $\le 2$ tables.
   - **Full TV Remote & Keyboard Mapping**:
     - `'T'` / `'t'`: Instant toggle between 2-Up Jumbo and All-Table Grid.
     - `Spacebar`: Toggle pause/resume (`isTvRotationPaused`) with default scroll suppression.
     - `ArrowLeft` / `ArrowRight`: Manual previous/next table page cycling with wrap-around.
   - **Interactive Pagination & Progress Bar (`TvCarouselPagination.vue`)**: Table range label ("Tables 1–2 of 3"), interactive jump dots, 7-second linear fluid progress bar, pause status pill, and layout mode switcher.
   - 6 automated unit tests in `src/composables/__tests__/useTvTableCarousel.test.ts` (all 41 test files, 277 tests passing in 442ms; 0 TypeScript errors).
2. ✅ **TableRun Owner Admin Suite — Multi-Venue CRM, Hardware Fleet & Offline Commercial Ledger (ADR-014)**:
   - Dedicated Master PIN-guarded back-office mission control (`/#owner` / `/#admin`, `OwnerAdminView.vue`).
   - Tactile 4-digit Master Security PIN challenge pad (`OwnerPinModal.vue`) with haptic feedback, shake animation on invalid PIN, and session isolation.
   - **Venue CRM & Facility Profiles (`OwnerVenuesTab.vue`)**: Multi-venue facility directories, primary GM contacts, Wi-Fi credentials with 1-click copy, permanent broadcast vanity slugs, and physical table fleet management with add/edit/delete/availability toggles.
   - **Hardware Streaming Stick Fleet (`OwnerHardwareTab.vue`)**: Managed inventory for deployed commodity sticks (Walmart onn. Google TV 4K, Amazon Fire TV), assigned bar TV screen mapping, kiosk browser lockdown (TV Bro), default feed presets (`TOURNAMENT` vs `LEAGUE`), Title Safe overscan modes (`AUTO`, `MINIMAL`, `SAFE`, `NONE`), and 6-digit display rendezvous pairing PIN generators.
   - **Commercial Financial Ledger (`OwnerFinancialsTab.vue`)**: Offline transaction accounting for SaaS subscriptions, turnkey kit hardware sales, weekly TD pot cuts, and 50/50 TV sponsor ad splits, with live revenue metrics (Total Collected, Monthly SaaS, Hardware, Pending).
   - **Security & Data Sovereignty (`OwnerSecurityTab.vue`)**: Master PIN credential rotation, 1-click portable JSON offline backup export and restore, and strict Dexie v2 schema isolation preventing public spectator data leakage.
   - Unit tests: 18 automated tests in `src/stores/__tests__/ownerStore.test.ts` (40/40 files, 271/271 tests passing in ~490ms; 0 TypeScript errors).
2. ✅ **Bar TV Overhead League Signage Mirroring (`#display` + `#league`)**:
   - `TvLeagueScoreboard.vue` (<300 lines) with high-contrast stadium dark aesthetic and SMPTE RP 2046 Title Safe insets.
   - Live Division Team Battle header: Home vs Away points numerals, round wins, VS badge, active round status pill, and handicap differential banner.
   - Active 3-Table Matchups grid: Table numbers, shooter names/ratings, break ball cue badges, live 10-point rack score boxes, and achievement badges (`10-0`, `ERO`, `8OB`).
   - Next-Round On-Deck strip: Real-time preview of upcoming round pairings for shooters.
   - Bottom Division Standings Marquee: Rolling top division standings (#1–#6) and Top Gun honors (averages, EROs), alternating with commercial sponsor slides if active.
   - Dual Feed TV Routing: Header Feed toggle button (`[ 🛡️ League / 🏆 Tourney ]`), `'L'` key TV remote shortcut, and URL parameter auto-selection (`?feed=league`).
2. ✅ **TV Viewport Resolution Detection, Broadcast Safe Zones & Adaptive Kiosk Header Scaling (ADR-012)**:
   - `useTvViewport.ts`: Composable calculating physical render buffers ($\text{screen} \times \text{dpr}$) and categorizing displays into `COMPACT_720P`, `STANDARD_1080P`, and `ULTRA_4K` tiers.
   - Title Safe Zone Overscan System: Implements SMPTE RP 2046 standards (`AUTO`, `NONE`, `MINIMAL` 2.5%, `SAFE` 5.0%), injecting `--tv-safe-inset-*` custom properties to prevent physical TV bezel clipping.
   - Responsive Header Flex Collapsing: Fluid tournament title truncation (`text-overflow: ellipsis`), button text label collapse to high-contrast icons, and secondary badge minimization for $\le 1280\text{px}$ viewports and budget TV sticks (onn. Google TV, Fire TV Sticks).
   - Interactive TV Calibration: In `TvDiagnosticModal.vue`, venue AV operators can inspect detected resolution tiers, physical render buffers, and toggle overscan compensation modes with 1-tap/remote control.
   - Unit tests: 6 automated tests in `src/composables/__tests__/useTvViewport.test.ts` (39/39 files, 251/251 tests passing in ~430ms).
2. ✅ **Champ's League Dual-Captain Governance & Player Experience (ADR-011)**:
   - Device session persistence (`useChampsSession.ts`) and dynamic role routing (`CAPTAIN` vs `PLAYER`).
   - First-to-login Captain Responsibility Warning (`ChampsTeamPickerModal.vue`) presenting explicit scoring and signing mandates before granting control.
   - Dedicated mobile `#player` live match state layout (`ChampsPlayerMatchView.vue`, `champsPlayerMatch.css`) featuring live scoreboards, active rack focus with `YOU` shooter indicators, personal 4-round schedule ("Your Matchups Tonight"), and 1-tap full scoresheet spectator inspection.
   - 1-tap League Team Picker with automatic scheduled opponent, table, and 3-player lineup/handicap population from the 14-week calendar (`champsRosterPopulationEngine.ts`).
   - Mutual dual-captain connection bar (`ChampsCaptainStatusBar.vue`) and Changing of the Guard protocol (`ChampsChangingOfTheGuardModal.vue`).
   - Mutual drag-and-drop lineup reordering (`ChampsLineupApprovalModal.vue`) and per-round lineup pairing adjuster (`ChampsRoundLineupAdjusterModal.vue`).
   - Real-time date-aware calendar announcement engine (`champsScheduleCalendarEngine.ts`).
   - Option 4 hybrid root access from landing page hero, feature grid, and mobile nav drawer (`LandingHero.vue`, `LandingPageView.vue`, `MobileNavDrawer.vue`).
2. ✅ **Bracket Elimination Engine** (`src/engine/bracket/`):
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
19. ✅ **Champ's 8-Ball League Suite & Schedule Matrix**:
    - 14-week 8-team round-robin schedule generator with round-by-round bye isolation, real-world 16-rack scorecards, dues ledger, and captain digital signature attestation.
20. ✅ **Hybrid Haptic Vibration Engine & Ambient Pocket Alerts** (`src/utils/hapticFeedback.ts`):
    - Hybrid hardware model using native Web Vibration API on Android and synthesized sub-bass audio transients (110Hz -> 45Hz) on iOS Safari.
    - Standardized cue-sports vibration patterns: `KEY_TAP` (18ms), `CONFIRM` (45ms), `FEAT_CELEBRATION` ([50, 40, 100]), `TABLE_CALL` ([250, 100, 250, 100, 450]), `CLOCK_TICK` (60ms), and `CLOCK_EXPIRED` (800ms).
    - Wired into `ChampsQuickScoreDrawer.vue` (0-10 keypad scoring, rack steps, achievements), `PlayerFinderCard.vue` (instant table assignment call buzz), and `useShotClock.ts` (10s/5s warning ticks and expiration buzzer).
    - Added 1-tap phone testing button `[ 📳 ]` and sensory toast in `PlayerHeader.vue` for immediate on-device testing.
    - 100% green unit test suite (`src/utils/__tests__/hapticFeedback.test.ts`).
21. ✅ **Table Auto-Assign Notifications (Who & Where) & Mobile Winners Bracket View**:
    - Enhanced table auto-assign notifications in `tableStore.ts`: explicitly states who was assigned and where (e.g. `Auto-Assigned: Joshua Filler vs Skyler Woodward → Table 1 (9ft)`).
    - Built `PlayerBracketView.vue` sub-component (< 500 lines) displaying sequential Winners Bracket rounds, Losers Bracket paths, and rich match info (seeds, Fargo ratings, table calls, and winner progression).
    - Updated `PlayerFinderCard.vue` to recognize `ASSIGNED` matches immediately with pulsing report-to-table banners and round/bracket metadata.
22. ✅ **Continuous Repeating Haptic Alert & Confirmation Lifecycle**:
    - Continuous repeating sensory alert loop (`startContinuousAlert(tableLabel)` in `src/utils/hapticFeedback.ts`): pulses rhythmic cue-sports vibration pattern every 2.2 seconds and **only stops when confirmed** by the player.
    - Added 60-second automatic safety ceiling (`ALERT_TIMEOUT_MS = 60000`) to prevent battery drain if a device is unattended.
    - Built high-priority glassmorphic sensory modal `TableCallAlertModal.vue` (262 lines, < 500 threshold) with pulsing concentric pager rings and an unmistakable thumb-friendly `[ I'M ON MY WAY (CONFIRM) ]` button.
    - Confirmation lifecycle (`confirmAlert()`): immediately terminates repeating intervals, issues `navigator.vibrate(0)` to purge hardware motor queues, resets active state, and dispatches a crisp tactile confirmation tick (`hapticConfirm()`).
    - Wired into mobile player portal (`PlayerPortalView.vue`, `PlayerFinderCard.vue`) and mobile test button in `PlayerHeader.vue`.
    - Comprehensive Vitest unit tests covering continuous interval repetition, confirmation lifecycle, and safety timeouts.
23. ✅ **Rotating Eight-Ball Mobile Hamburger Navigation Drawer**:
    - Uncluttered the mobile header: replaced the crowded 4-button horizontal strip with a sleek, spacious header featuring the interactive rotating Eight-Ball trigger (`MobileEightBallTrigger.vue`) and an animated 3-bar hamburger icon button.
    - Billiard-Spin Ball Physics: Tapping the 8-ball or hamburger button rotates the eight-ball 360 degrees (`transform: rotate(360deg) scale(1.1)`) with smooth spring physics (`cubic-bezier(0.34, 1.56, 0.64, 1)`).
    - Slide-Down Glassmorphic Drawer (`MobileNavDrawer.vue`, 465 lines): Categorized sections for Display & Role Modes (Director with PIN claim, Player Portal, Bar TV Signage, App Info), Ambient Pocket Haptics (toggle switch and continuous alarm test buzz), and Tournament Utilities (QR Placards, Help & Support).
    - Single Source of Truth (`displayStore.ts`): `isMobileMenuOpen` coordinates 8-ball rotation and drawer visibility across both mobile player view and director header.
    - Reduced `PlayerHeader.vue` line count from 487 lines down to 184 lines. 155/155 unit tests passing.
24. ✅ **Auto LAN IP QR Code Discovery for Physical Phone Testing**:
    - Automatic Subnet IP Resolution: In local development, mobile phones scanning a QR code with `localhost` cannot connect (loopback error). `vite.config.ts` automatically discovers the host computer's active Wi-Fi IPv4 address (`os.networkInterfaces()`) and injects it via `__DEV_LAN_IP__` and a live `/api/sync/network-ip` endpoint.
    - Extracted Modular Composable (`src/composables/useQrTargetUrl.ts`, 196 lines): Encapsulates URL resolution priority (manual override > auto LAN IP > window origin), QR code matrix rendering, clipboard copy, and high-res image download.
    - Refactored `QrShareModal.vue` (reduced from 465 down to 370 lines): Added a cyan `AUTO LAN IP` badge confirming "Broadcasting on 10.0.0.192 for phone testing" with seamless manual override and 1-click `Reset` to auto.
    - Added comprehensive unit tests in `src/composables/__tests__/useQrTargetUrl.test.ts` (160/160 tests passing).
25. ✅ **Random Cue-Sports Channel Slugs & 6-Digit TV Rendezvous Pairing**:
    - **Random Cue-Sports Slug Engine** (`src/utils/channelSlug.ts`, 164 lines): Default broadcast channels generate human-readable, randomized cue-sports passphrases (e.g. `gold-vector-snap-51`, `chalk-break-run-42`) combining 37 adjectives, 36 nouns, 36 actions, and 2-digit numbers (4.3M combinations) with crypto randomness. 100% lowercase, hyphen-delimited, matching `/^[A-Za-z0-9_-]{8,64}$/`. Easily typed on TV on-screen keyboards without switching to symbol/caps layers.
    - **6-Digit TV Screen Rendezvous** (`server/syncCore.ts`, 474 lines): Backend relay endpoints (`/api/sync/pair-request`, `/api/sync/pair-status`, `/api/sync/pair-claim`) with 10-minute ephemeral TTL.
    - **4K Bar TV Pairing Screen** (`src/components/display/TvPairingScreen.vue`, 431 lines): Rendered on unpaired TV displays or Fire Sticks, showcasing a glowing 6-digit code (`779 - 227`), zero-typing camera QR code, and demo scoreboard launcher.
    - **Director Phone TV Pairing Modal** (`src/components/common/TvPairingModal.vue`, 336 lines): Allows directors to claim TV codes in 10 seconds from their phone. Integrated into 8-ball mobile drawer, overflow menu, and QR share modal.
    - **Strict Anti-God Compliance**: Extracted `QrWifiHelper.vue` (258 lines), reducing `QrShareModal.vue` from 594 down to 416 lines. 168/168 tests passing across 25 files.
26. ✅ **Bar TV Pairing Screen & Player Portal Commercial Showcase (`TvShowcaseCarousel.vue`, `PlayerSponsorBanner.vue`, `useTvShowcase.ts`)**:
    - **Commercial Broadcast Mode for Idle TVs**: Transforms idle, unpaired 4K Bar TVs into active venue billboard kiosks while waiting for tournament directors to claim the screen.
    - **Interleaved League Highlights & Commercial Ads**:
      - Resolved missing league honors by fixing `superSub` property access and guaranteeing an interleaved playlist starting immediately with **Slide 1: 👑 LEAGUE HIGHLIGHT · SHOOTER OF THE WEEK** (Dustin & Michael — 40 Pts, 100% Win Rate).
      - Alternates seamlessly between League Honors and commercial sponsors: Slide 1 (Shooter of the Week) → Slide 2 (Fast Freddy's Cue Repair) → Slide 3 (Division Standings: 1st Da Pooligans) → Slide 4 (Tony's Brick Oven Pizza) → Slide 5 (Top Gun MVP: Matt / Michael) → Slide 6 (Predator Cues) → Slide 7 (Super Sub Honors: Tyler / Craig) → Slide 8 (Valley-Dynamo / Apex Auto) → Slide 9 (Venue Announcement / Player Tip).
      - Prominent `LEAGUE HIGHLIGHT` glowing gold/emerald marquee badges with pulsing live indicator dots.
    - **Interactive Controls & Auto-Rotation**: Dwell timers (6.5s) with real-time countdown laser line, smooth slide transitions, previous/next navigation arrows, indicator dots, and instant pause/resume (via hover or remote click).
    - **Generous Bottom Padding & Standout Stadium Marquee**:
      - TV Banner (`TvShowcaseCarousel.vue`): `padding: 1.25rem 2.5rem 3.5rem 2.5rem;` provides 3.5rem (~56px) of generous breathing room below all controls, text, and dots above the bottom screen edge and laser progress track.
      - Mobile Banner (`PlayerSponsorBanner.vue`): `padding: 10px 14px calc(28px + env(safe-area-inset-bottom, 0px)) 14px;` protects against mobile bezels and home indicators with ample bottom padding.
      - Scroll Area clearance (`PlayerPortalView.vue`): `padding-bottom: 2.5rem` ensures scrollable match content is never obscured by the bottom-docked banner.
    - **Ghostly 3D Axis-Rotation Animation ("WOW Factor")**: Revolves slides around a 3D horizontal cylinder axis (`perspective: 1200px`), transitioning from an ethereal luminous blur and color-aura into razor-sharp focus, accompanied by holographic scanning beams and 3D floating orb graphics.
    - **Strict Architectural Compliance (< 500 lines)**:
      - `TvShowcaseCarousel.vue` at 360 lines
      - `PlayerSponsorBanner.vue` at 369 lines
      - `useTvShowcase.ts` at 326 lines
      - `TvPairingScreen.vue` at 460 lines
      - `PlayerPortalView.vue` at 384 lines
      - 100% green unit tests (175/175 tests passing across 26 test suites) and 0 TypeScript build errors.
27. ✅ **Official Champ's League Week 8 Records & TV Spotlight (`champsSeasonEngine.ts`, `champsScheduleEngine.ts`, `useTvShowcase.ts`)**:
    - **Transcribed Official Standings & Rosters**: Updated standings reflecting Oct 22, 2026 results (Da Pooligans #1 with 169 pts, +39 diff, 35-13 record; 7 division teams fully synchronized).
    - **Official Player Honors**: Integrated individual leaderboards (Michael 20 wins, Travis 236 pts, Matt 9.30 PPG, Dave F. 3 feats).
    - **Shooter of the Week Honors**: Tyler & Dave (39 Pts, 100% win rate) spotlighted on Slide 1 of the TV and mobile commercial carousels.
    - **Schedule Progression**: Advanced schedule engine with Week 8 marked completed and Week 9 active.
28. ✅ **Public Snapshot Kiosk Security & Spectator Authorization Isolation (`bracketStore.ts`, `BarTvDisplay.vue`)**:
    - **Enforce `creatorLocked` SSOT**: In `bracketStore.ts`, verified `creatorLocked: true` from public tournament snapshots, definitively classifying remote TVs and spectator devices as read-only (`isCurrentDeviceCreator = false`, `canEditMatches = false`).
    - **Kiosk Escape Lockdown**: Conditioned `[← Bracket]` exit button in `BarTvDisplay.vue` with `v-if="bracketStore.canEditMatches"`, permanently locking overhead TVs and TV Bro browsers into tamper-proof scoreboards.
    - **Dynamic Cue-Sports Slug Generation**: Replaced static channel persistence with `regenerateOwnChannelId()` upon `createNewTournament()`, automatically migrating legacy Base64 IDs to clean cue-sports passphrases (`CUE_SLUG_PATTERN`) and clearing viewer URL query parameters.
29. ✅ **Universal Tournament Collateral & StolenThunda Branding Suite**:
    - **Print Station Overhaul**: Foldable 4"x6" table tents, 4"x4" drink coasters, wall posters, and Tournament Director announcement scripts (`public/templates/printable-td-scripts.html`).
    - **Universal Product Branding**: Standardized `"TableRun - A StolenThunda Product"` across all print templates, league modals, and matrix scorecards.
    - **Offline QR Generation**: Standalone `public/templates/qrcode.min.js` bundled to support zero-internet printing.
30. ✅ **TV Screen Rendezvous Reconnection, Display Telemetry & S25 Ultra Mobile Suite (`v0.8.0`)**:
    - **Two-Sided Rendezvous Reconnection (`reconnectSyncChannel`)**: Eliminated TV freeze upon pairing claim. Closes stale SSE streams, updates `localStorage` and URL parameters, restarts SSE/polling on director channel, and triggers `fetchRemoteTournamentState()` to hydrate Pinia stores.
    - **Singleton Pairing State & Instant Broadcast**: Promoted `useTvPairing.ts` state to module-level singleton refs (SSOT); immediately pushes director state via `broadcastStateUpdate()` on claim; transitions TV directly from code box to 4K scoreboard.
    - **Real-Time Display Telemetry & Diagnostics Modal (`TvDiagnosticModal.vue`, `useTvDiagnostics.ts`, `tvDiagnostics.css`)**: Live kiosk telemetry displaying active slug, slug origin, persistent SSE stream health, host LAN IP (`10.0.0.192`), complete tournament/bracket metrics, table allocations, display viewport resolution, and IndexedDB cache counts. Accessible via header `[ Diag ]` button and `D` key shortcut.
    - **Samsung Galaxy S25 Ultra Mobile Suite (`MobileRoundNavigator.vue`)**: Floating pill dock for one-tap round jumps, optimized touch padding, and responsive typography eliminating horizontal toolbar cutoff on 960px landscape viewports.
    - **187 / 187 Unit Tests Passing**: 100% green across 28 test files with zero TypeScript errors (`vue-tsc -b`).
31. ✅ **Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing (`ADR-009`, `v0.8.1`)**:
    - **Physical Print Collateral Slug Embedding**: Upgraded `printable-table-tents.html` and `QrShareModal.vue` to read and embed `?channel=${slug}` dynamically into QR codes and target URLs, preventing phones from falling into an orphaned offline room.
    - **Venue Broadcast Channel Slug Input in Setup Wizard**: Added dedicated "Venue Broadcast Channel Slug" input to Step 1 of `TournamentSetupModal.vue` (`TournamentRulesTab.vue`) with a "New Slug" cue-sports generator button. Calling `bracketStore.createNewTournament({ channelSlug })` persists vanity slugs via `setOwnChannelId(slug)`, enabling pool halls to print durable 4x6 acrylic table tents once and lock their weekly tournaments to the same slug.
    - **Resilient Player Channel Fallback (`PlayerChannelConnectCard.vue`)**: When a phone opens `/#player` without an active tournament, displays a sleek cyber glassmorphic connect card with monospace slug entry, active channel listening status pill, retry trigger, and seamless reconnection via `reconnectSyncChannel()`.
    - **206 / 206 Unit Tests Passing**: 100% green across 30 test files with zero TypeScript errors (`vue-tsc -b`).
32. ✅ **Mobile Director Floor Commander & Tactile Scoring Experience (`MobileDirectorFloorView.vue`, `ScoreModal.vue`, `mobileFloorView.css`, `scoreModal.css`)**:
    - **Dedicated Room Floor Dashboard**: Built `MobileDirectorFloorView.vue` tailored specifically for directors walking the pool room with a phone on mobile viewports (<768px). Eliminates panning/zooming a 1,500px desktop SVG tree by showing room status at a glance: `IN MATCH`, `OPEN TABLES`, `ON DECK`.
    - **Tactile 44px Rack Steppers & Hill-Hill Alerts**: Active table cards feature large thumb-zone rack increment/decrement steppers (`-` / `+`), hill-hill pulse alerts, 30s BCA/WPA shot clock trigger, and 1-tap direct scorekeeper launch.
    - **1-Tap Match Dispatch Drawer**: Solves broken desktop HTML5 drag-and-drop on mobile touchscreens. Available tables show a 1-tap "Dispatch Ready Match" drawer that assigns on-deck players immediately with zero touch friction.
    - **Responsive Bottom Sheet Scorekeeper**: Upgraded `ScoreModal.vue` into a modern mobile bottom sheet with rounded top corners (`24px 24px 0 0`), pull-down visual handle, 48px tactile buttons, synthesized audio haptics, and stacked action buttons.
    - **Header Mode Switcher & Docked Toast Bar**: Added `[ 㗊 Floor | ☊ Tree ]` switcher to mobile header. Docked `.toast-bar` notifications to top with backdrop blur to ensure bottom action docks are never blocked.
    - **Anti-God Component Discipline**: All components strictly `<500 lines` (`MobileDirectorFloorView.vue`: 434, `ScoreModal.vue`: 242, `BracketTree.vue`: 468, `TournamentControls.vue`: 466, `App.vue`: 213, `displayStore.ts`: 307). 207/207 tests passing (100% green).
33. ✅ **Synchronous Auto-Dismiss Toast Notifications, TV Pairing ###-### Mask & TV Ads Cleanup (`bracketStore.ts`, `rounds.ts`, `App.vue`, `TvPairingModal.vue`, `BarTvDisplay.vue`)**:
    - **Notification Auto-Dismiss Watcher**: Fixed auto-assign notifications getting stuck on screen indefinitely by adding a synchronous watcher `watch(notificationMessage, ..., { flush: 'sync' })` in `bracketStore.ts` that automatically dismisses toasts after 4000ms.
    - **Interactive Toast UI & Manual Dismissal**: Removed `pointer-events: none` on `.global-toast-bar` in `App.vue`, adding `@click="bracketStore.clearNotification"`, hover effects, and an explicit `[X]` dismiss button.
    - **TV Pairing Code Mask**: Implemented `###-###` placeholder and mask in `TvPairingModal.vue`, blocking non-numeric keystrokes, enforcing strict 6-digit input, and disabling submit until valid.
    - **Bar TV Scoreboard Clutter Cleanup**: Removed sponsor card from `.tv-tables-grid` and title sponsor from `.tv-header` in `BarTvDisplay.vue`, dedicating the scoreboard to live tournament tables while preserving the commercial carousel in the footer.
    - **208 / 208 Unit Tests Passing**: 100% green across 30 test files with zero TypeScript errors (`vue-tsc -b`).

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
- **ADR-004: Auto-Assign Default**: Queue matches are automatically allocated to free physical billiard tables upon match completion.
- **ADR-005: All-Cash League Dues & Mobile Captain Attestation**: Cash match envelopes ($20) and dual-captain digital signature locks.
- **ADR-006: Random Cue-Sports Channel Slugs & 6-Digit TV Pairing**: Human-readable cue passphrases (4.3M combinations) and 10-minute ephemeral relay rendezvous pairing for overhead TVs.
- **ADR-007: Public Snapshot Kiosk Security & Remote Spectator Authorization Isolation**: Strict `creatorLocked` enforcement and elimination of kiosk escape routes on remote displays.
- **ADR-008: TV Screen Rendezvous Reconnection & Real-Time Display Telemetry**: Two-sided rendezvous channel reconnection, singleton pairing state, and live cyberpunk telemetry modal.
- **ADR-009: Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing**: Embedding channel slug parameters into physical print collateral, TD vanity slug control at tournament instantiation, and resilient player-side pairing fallbacks for orphaned brackets.
- **ADR-010: Dual-Lane Simultaneous Double Elimination Visualization with Ambient Focus Glow**: 4-pill floating sub-bracket dock, stacked simultaneous dual canvas, ambient focus glow with high-contrast WCAG legibility, and resilient direct `#bracket` mobile routing.
- **ADR-011: Dual-Captain Match Governance, First-to-Login Captaincy & Real-Time Player Layout**: Mutual captaincy, Changing of the Guard protocol, and dedicated mobile `#player` live match view.
- **ADR-012: TV Viewport Resolution Detection, Broadcast Safe Zones & Adaptive Kiosk Header Scaling**: 720p/1080p/4K tier detection and SMPTE RP 2046 Title Safe overscan insets.
- **ADR-013: Plug-and-Play LeagueRuleKit Architecture & White-Label Commercial Kits**: Strategy pattern for multi-venue commercial rule kits (3v3, 5v5, Scotch Doubles).
- **ADR-014: Multi-Venue CRM, Hardware Fleet Management & Offline Commercial Ledger (Owner Admin Suite)**: Master PIN-guarded `#owner` suite, isolated Dexie v2 tables, and zero-spectator-leakage guarantee.
- **ADR-015: Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning**: Batch stick minting with box-label QR sheets, 30s telemetry heartbeat HUD, remote cloud suspend, 35-day offline dead-man's lease with deterministic HMAC-SHA256 service codes, and QR tap-to-claim provisioning.
