# Changelog

All notable changes to TableRun are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/) and [SemVer](https://semver.org/).

## [0.19.0] - 2026-11-16

### Added
- **Multi-Phone Co-Captain Sync & Login Notifications (`server/syncCore.ts`, `syncService.ts`, `useChampsMultiTable.ts`, `ChampsLineupSetupStep.vue`)**:
  - Shared `#league` sync channel (`champs-billiards-8ball`), active 1.5s mobile HTTP delta polling alongside SSE, synchronous `bumpSheetRevision()` on persist, and side-aware Home/Away CRDT merges (`homeSideUpdatedAt` / `awaySideUpdatedAt`).
  - High-priority toast notification (`🛡️ Home/Away Captain <Name> (<Team>) logged in!`) and live `🛡️ Captain` pill badges when the opposing captain connects.
- **Match Date Picker & Closest-Week Schedule Anchoring (`ChampsTeamGrid.vue`, `champsScheduleCalendarEngine.ts`, `ChampsSeasonScheduleTab.vue`)**:
  - Stage 1B Match Date / Week selector after picking a team in `ChampsTeamGrid.vue` (`selectLeagueTeamAndPopulate(teamName, matchDate?)`).
  - `getInitialScheduleStartDate()` anchors the 14-week schedule view to the closest match date or prior week instead of a hardcoded start date.
- **Core Roster Prioritization & 3-Way `Roster | Bench | Sub` Toggles (`champsRosterPopulationEngine.ts`, `ChampsLineupBuilder.vue`, `ChampsRosterMemberPicker.vue`)**:
  - Normalized team key matching (`"Newby's"`, `"Triple Ds"`, `"Giants Legends"`) and prioritized core non-sub starters (`totalGamesPlayed > 4`) so Week 11 `"Newby's"` populates `Paul, Mike S., Dan`.
  - Defaulted lineup builder and member picker to the **Roster** tab and added `>= 44×44px` **Roster | Bench | Sub** toggle pills on starter and bench cards.
- **1-Sided Scorebook Auto-Fill, Unlocked Historical Editing & Dexie Hydration (`champsLeagueEngine.ts`, `champsHistoricalSheetsEngine.ts`, `champsHistoricalStore.ts`, `ChampsViewModeBanner.vue`, `ChampsQuickScoreDrawer.vue`)**:
  - Added `inferOpponentRackScore()` (`<10 -> 10`, `10 -> 0`) and batch `Auto-Fill Opp` (`autoCompleteOpponentScores()`).
  - Added `Edit Sheet` toggle (`isScorebookEditUnlocked`) to unlock historical and cross-team scorebooks in `ChampsMatrixView` and `ChampsQuickScoreDrawer`, plus `upsertCanonicalHistoricalSheet()` and Dexie `liveSheets` hydration.

## [0.10.0] - 2026-10-28

### Added
- **ADR-011: Dual-Captain Match Governance, First-to-Login Captaincy & Real-Time Player Layout (`useChampsSession.ts`, `ChampsTeamPickerModal.vue`, `ChampsPlayerMatchView.vue`, `ChampsCaptainStatusBar.vue`)**:
  - **Per-Device Role Management (`useChampsSession.ts`)**: Device identity persistence in `localStorage`, automated role routing (`CAPTAIN` vs `PLAYER`), and profile switching.
  - **First-to-Login Captain Responsibility Warning (`ChampsTeamPickerModal.vue`, `champsCaptains.css`)**: Warns the first player to connect for Home or Away of their official scoring, lineup approval, Changing of the Guard, and scorecard-signing duties before granting captain authority.
  - **1-Tap League Team Selection & Auto-Population (`champsRosterPopulationEngine.ts`)**: Added `resolveScheduledMatchupForTeam` and `selectLeagueTeamAndPopulate` to automatically resolve scheduled opponents from the 14-week division calendar and populate official 3-player lineups and numerical handicaps without manual entry.
  - **Dedicated Mobile `#player` Live Match View (`ChampsPlayerMatchView.vue`, `champsPlayerMatch.css`)**: High-impact real-time dashboard for non-captain players and spectators featuring live match scoreboards, active table rack status with `YOU` shooter indicators, a personal 4-round schedule ("Your Matchups Tonight"), and a 1-tap toggle to inspect the full official 4-round scoresheet in spectator mode.
  - **Captain Preview Toggle (`ChampsLeagueModal.vue`)**: Allows active captains to preview the mobile `#player` layout with one click.
- **Mutual Dual-Captain Scoring & Changing of the Guard Protocol (`useChampsCaptains.ts`, `champsCaptainsEngine.ts`, `ChampsChangingOfTheGuardModal.vue`)**:
  - Real-time connection hub requiring both captains to assume control of the official scoresheet.
  - Changing of the Guard modal allowing captain substitution with mutual digital signature verification and an audit trail.
- **Mutual Drag-and-Drop Lineup Reordering & Per-Round Adjuster (`champsLineupEngine.ts`, `champsRoundLineupEngine.ts`, `ChampsLineupApprovalModal.vue`, `ChampsRoundLineupAdjusterModal.vue`)**:
  - Drag-and-drop 3-player roster reordering requiring mutual captain sign-off before committing changes to the scoresheet.
  - Per-round lineup pairing adjustments with dual-captain sign-off and audit logging.
- **Real-Time Calendar-Aware Schedule & Announcements (`champsScheduleCalendarEngine.ts`, `ChampsSeasonScheduleTab.vue`, `champsScheduleTab.css`)**:
  - Calendar engine resolving the current day (e.g. Wednesday, Oct. 28, 2026) to dynamically flag active/completed weeks and generate real-time countdown banners (`TONIGHT`, `TOMORROW`, `IN X DAYS`, `COMPLETED`) with BYE alerts and milestone descriptions.
  - Date search filter and custom season start date projection across consecutive Thursdays.
- **Option 4: First-Class Hybrid Root Landing Suite (`LandingHero.vue`, `LandingPageView.vue`, `MobileNavDrawer.vue`)**:
  - Direct 1-click League Suite access from the landing page hero banner, feature showcase grid, and mobile 8-ball navigation drawer without requiring tournament creation.

## [0.9.0] - 2026-10-27

### Added
- **Mobile Director Floor Commander (`MobileDirectorFloorView.vue`, `mobileFloorView.css`)**:
  - Dedicated mobile room floor dashboard tailored for directors walking the pool hall with a phone on viewports `< 768px`.
  - Live metric capsules: `IN MATCH`, `OPEN TABLES`, `ON DECK`.
  - In-match table cards with 44px tactile rack steppers (`-` / `+`), Web Audio haptic feedback, and real-time live rack auto-save.
  - Hill-hill pulse alerts (`🔥 HILL-HILL ALERT`) and direct 30-second BCA/WPA shot clock trigger.
  - 1-tap ready match dispatch drawer on available tables, bypassing broken desktop HTML5 drag-and-drop on mobile touchscreens.
  - Header segmented quick switcher (`[ 🏟️ Floor | 🌳 Tree ]`) in `TournamentControls.vue`.
- **Responsive Mobile Bottom Sheet Scorekeeper (`ScoreModal.vue`, `scoreModal.css`)**:
  - Refactored `ScoreModal.vue` into a modern mobile slide-up bottom sheet with grab handle, rounded top corners (`24px 24px 0 0`), 48px tactile steppers, and stacked action buttons.
  - Extracted `scoreModal.css`, reducing component line count from 481 down to 242 lines.
- **ADR-009: Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing (`ADR-009`, `printable-table-tents.html`, `QrShareModal.vue`, `TournamentRulesTab.vue`, `PlayerChannelConnectCard.vue`)**:
  - Dynamic `?channel=${slug}` embedding in physical 4x6 acrylic table tents, coasters, and QR matrices to prevent orphaned spectator rooms.
  - Venue broadcast channel slug configuration in Step 1 of the Tournament Setup Wizard, allowing pool halls to print durable collateral once and lock weekly tournaments to the same slug.
  - Cyber glassmorphic `PlayerChannelConnectCard.vue` fallback when opening unhydrated channels.
  - Monospace retro black channel slug mounted cleanly on the QR camera placard header (`QrCodeFrame.vue`).
- **Tournament Financials & Roster Buy-In Tracking (`TournamentRulesTab.vue`, `PlayerRosterTab.vue`, `playerRoster.css`)**:
  - Choice between Free/Casual events and Track Financials with quick entry fee chips ($10, $20, $25, $50).
  - Real-time gross pot calculation, individual player paid/unpaid status pills, and bulk `Mark All Paid` shortcut.
  - Synthesized acoustic cash register sound (`playCashChink`) on payment.
- **TV Pairing `###-###` Mask & 6-Number Strict Validation (`TvPairingModal.vue`, `useTvPairing.test.ts`)**:
  - Masked `###-###` placeholder and auto-formatting.
  - Keyboard filter rejecting non-numeric characters and enforcing a strict 6-digit limit.
  - Submit button disabled until exactly 6 digits are entered.
- **Simultaneous Dual-Lane Double Elimination Visualization & Ambient Focus Glow (`SubBracketPills.vue`, `DualBracketLanes.vue`, `useBracketConnectors.ts`, `ADR-010`)**:
  - Mobile floating glassmorphic 4-pill sub-bracket navigation dock (`[ Winners | Both | Losers | Finals ]`) with live round badges and `≥ 44×44px` touch targets.
  - Stacked simultaneous dual canvas for Double Elimination tournaments when "Both" is selected, featuring independent horizontal scrolling and 1-tap `Solo` zoom buttons.
  - Interactive Ambient Focus Glow: tapping a lane focuses it with an electric cyan or warm amber glow.
  - High-contrast legibility engine: eliminated dimming by locking subdued lane opacity at `0.88`, raising empty/pending match slots to `0.75`, and boosting SVG connector lines to `0.65` opacity with dedicated cyan/amber gradients.
- **Resilient Direct `#bracket` Routing & Demo Auto-Seeding (`displayStore.ts`, `App.vue`)**:
  - Direct navigation to `/#bracket` explicitly sets `mobileDirectorMode` to `'BRACKET'`, unblocking direct mobile bracket access.
  - Auto-seeds an 8-player Double Elimination demo tournament when navigating to `/#bracket` without local state, preventing blank views.
  - Cloned BroadcastChannel payloads safely via JSON cloning in `syncService.ts`, resolving `DataCloneError` warnings.

### Fixed
- **Auto-Assign Notification Toast Stuck on Screen (`bracketStore.ts`, `rounds.ts`, `App.vue`)**:
  - Resolved issue where auto-assign notification toast remained stuck on screen indefinitely due to missing timeout and `pointer-events: none;`.
  - Added synchronous watcher `watch(notificationMessage, ..., { flush: 'sync' })` in `bracketStore.ts` that auto-clears notifications after 4000ms.
  - Added `showNotification(msg, durationMs)` and `clearNotification()`.
  - Updated `.global-toast-bar` to `pointer-events: auto;`, adding `@click="bracketStore.clearNotification"`, hover effects, and an explicit `[✕]` dismiss button.
  - Extracted `buildTournamentModel` into `src/engine/bracket/rounds.ts`, keeping `bracketStore.ts` strictly at 498 lines (< 500 threshold).
- **TV Scoreboard Table Grid & Header Clutter (`BarTvDisplay.vue`, `barTvDisplay.css`)**:
  - Removed `TvSponsorCard.vue` from `.tv-tables-grid` so only active tournament table cards are displayed.
  - Removed `<span class="tv-title-sponsor">` from header title, dedicating the scoreboard exclusively to live match tracking while preserving the commercial carousel in the footer marquee.
  - Cleaned up unused rotation intervals (`headerIntervalId`, `gridIntervalId`).
- **TV Pairing Screen Responsive Zero-Scroll Polish across All Viewports (`TvPairingScreen.vue`, `tvPairing.css`, `TvShowcaseCarousel.vue`)**:
  - Enforced `overflow: hidden; max-height: calc(100vh - 120px)` and responsive media queries across 720p, 1080p, and mobile orientations.

### Tests
- **212 / 212 tests passing** across 31 test files (`npm test`), including dedicated `dualBracket.test.ts` suite. Zero TypeScript errors (`vue-tsc -b`). Production build clean (604ms).

## [0.8.0] - 2026-10-25

### Added
- **Real-Time Display Telemetry & Diagnostics Modal (`TvDiagnosticModal.vue`, `useTvDiagnostics.ts`, `tvDiagnostics.css`)**:
  - Live diagnostics modal for the 4K Bar TV Signage Kiosk and secondary display screens.
  - Real-time display of active channel slug, slug origin (`URL_QUERY` vs `LOCAL_STORAGE`), persistent SSE push connection status, adaptive HTTP delta polling mode, and last sync timestamp.
  - Automated host LAN IP address detection (`/api/sync/network-ip`) for frictionless venue network troubleshooting.
  - Full bracket telemetry breakdown: active tournament title, discipline, format, race length, progress percentage, match completion statistics, live/queued counts, and registered player roster.
  - Table allocation shelf metrics (Total, In Play, Open) and hardware display metrics (viewport dimensions, screen resolution, native fullscreen state, user agent).
  - Local-first storage health report showing IndexedDB record counts across tournaments, matches, players, and tables.
  - One-click diagnostic utilities: `Force Re-Sync` (immediate state fetch), `Copy Full JSON Report` (clipboard export with visual confirmation), and `Unlink / Re-Pair TV` (channel reset).
  - Instant keyboard shortcut access: press **`D`** on any keyboard or TV remote to toggle diagnostics, or **`Esc`** to close.
- **Mobile Landscape Round Navigation (`MobileRoundNavigator.vue`)**:
  - Floating round navigator dock optimized for high-resolution mobile devices (Samsung Galaxy S25 Ultra, iPhones, Pixels).
  - Quick one-tap scrolling between Winners, Losers, and Finals bracket rounds.
  - Enhanced touch padding and responsive typography preventing horizontal toolbar cutoff in landscape viewports.
- **Architectural Decision Record (ADR-008)**:
  - Documented TV Screen Rendezvous Reconnection & Real-Time Display Telemetry architecture.

### Fixed
- **Two-Sided Rendezvous TV Pairing Disconnect (`syncService.ts`, `useTvPairing.ts`, `TvPairingScreen.vue`, `BarTvDisplay.vue`)**:
  - Resolved issue where paired TV screens remained frozen on the 6-digit code screen after director claim on mobile.
  - Added dynamic channel reconnection (`reconnectSyncChannel`) that closes stale SSE connections, updates `localStorage` and URL parameters, restarts SSE/polling on the claimed channel, and hydrates Pinia stores via `fetchRemoteTournamentState()`.
  - Converted TV pairing state into a module-level singleton (Single Source of Truth) shared across Director modals and kiosk displays.
  - Immediately broadcasts the director's tournament snapshot upon successful claim (`broadcastStateUpdate()`).
  - Added high-contrast emerald confirmation state and seamless transition directly into the live 4K Bar TV scoreboard.

### Tests
- **187 / 187 tests passing** across 28 test files. Zero TypeScript errors (`vue-tsc -b`).

## [0.7.0] - 2026-10-25

### Added
- **Official Champ's 8-Ball League Week 8 Records & Honors (`champsSeasonEngine.ts`, `champsScheduleEngine.ts`)**:
  - Transcribed official standings and match results through Week 8 (Oct 22, 2026), keeping all 7 division teams fully synchronized (Da Pooligans #1 with 169 pts, +39 diff, 35-13 record).
  - Transcribed complete 40+ player division rosters with individual win rates, Top Gun statistics (Michael 20 wins, Travis 236 pts, Matt 9.30 PPG), and Feat King records (Dave F. 3 feats).
  - Spotlighted Week 8 Shooter of the Week honors ("Tyler & Dave" — 39 pts, 100% win rate).
  - Advanced schedule engine with Week 8 marked completed and Week 9 active.
- **TV Showcase Commercial & League Carousel (`TvShowcaseCarousel.vue`, `useTvShowcase.ts`, `PlayerSponsorBanner.vue`)**:
  - Idle 4K TV broadcast billboard rotating smoothly between League Honors (Shooter of the Week, Division Standings, Top Gun MVP, Feat King) and commercial sponsor ads.
  - Ghostly 3D cylinder axis-rotation animation (`perspective: 1200px`) transitioning between luminous blur and sharp focus.
  - Generous bottom stadium marquee padding (3.5rem / 56px) and safe-area inset protection to eliminate screen clipping on overscan-prone TVs and mobile devices.
- **Dynamic Tournament Cue Slug Generation & Legacy Migration (`syncChannel.ts`, `bracketStore.ts`, `TvPairingModal.vue`)**:
  - Generating a new tournament (`createNewTournament()`) automatically generates a fresh, randomized cue-sports passphrase (`regenerateOwnChannelId()`) and clears lingering spectator query parameters.
  - Automatically migrates legacy Base64 channel IDs stored in `localStorage` to clean cue slugs upon access (`CUE_SLUG_PATTERN`).
  - Reactive `activeChannel` computed ref in `TvPairingModal.vue` guarantees real-time pairing modal updates.
- **Universal Collateral & StolenThunda Brand Identity**:
  - Standardized `"TableRun - A StolenThunda Product"` branding across printable table tents, drink coasters, wall posters, TD announcement scripts, league modals, and matrix scorecards.
  - Production-ready printable HTML script station (`public/templates/printable-td-scripts.html`).
  - Bundled local `public/templates/qrcode.min.js` for offline, zero-internet collateral printing.
- **Architectural Decision Record (ADR-007)**:
  - Documented Public Snapshot Kiosk Security & Remote Spectator Authorization Isolation.

### Fixed
- **Spectator Kiosk Escape Vulnerability & Creator Authorization Isolation (`bracketStore.ts`, `BarTvDisplay.vue`)**:
  - Enforced `creatorLocked: true` verification in `bracketStore.ts`, ensuring public snapshots sent to remote spectator devices or TV Bro browsers cannot execute administrative actions (`canEditMatches = false`, `isCurrentDeviceCreator = false`).
  - Conditioned the `[← Bracket]` exit button in `BarTvDisplay.vue` with `v-if="bracketStore.canEditMatches"`, locking overhead TVs into dedicated, tamper-proof scoreboards.

### Tests
- **177 / 177 tests passing** across 26 test files. Zero TypeScript errors (`vue-tsc -b`).

## [0.6.0] - 2026-10-24

### Added
- **Random Cue-Sports Channel Slugs (`src/utils/channelSlug.ts`)**:
  - Replaced cryptic Base64 channel IDs (`UoifdZWoNuayf2VFfb4Xug`) with randomized, human-readable pool hall terms (e.g. `gold-vector-snap-51`, `chalk-break-run-42`).
  - Curated dictionaries of 37 cue adjectives, 36 cue nouns, 36 actions, and 90 numbers ($4.3\text{M}+$ combinations). 100% lowercase, hyphen-delimited, and effortless to type on TV remotes without switching to caps/symbols keyboards.
- **6-Digit TV Screen Rendezvous Pairing (`server/syncCore.ts`, `useTvPairing.ts`, `TvPairingScreen.vue`, `TvPairingModal.vue`)**:
  - Unpaired televisions opening `#display` display a high-contrast 4K kiosk pairing screen featuring a large 6-digit code (`779 - 227`) and zero-typing camera QR code with 10-minute ephemeral relay TTL.
  - Directors pair any venue screen in 10 seconds from their phone via `TvPairingModal.vue`.
  - Accessible via the 🎱 8-ball mobile drawer, bracket overflow menu, and QR share modal.
- **Onn Google TV & TV Bro Hardware Setup Guide**:
  - Published comprehensive turnkey venue hardware guide: `docs/vault/04 - Billiards & Pool League Operations/Onn Google TV Hardware Setup & Display Kiosk Guide.md`.
  - Detailed Walmart onn. Full HD Streaming Device unboxing, HDMI-CEC setup, TV Bro browser installation, fullscreen kiosk mode, and auto-launch on boot.
- **Auto LAN IP QR Code Discovery for Mobile Testing (`useQrTargetUrl.ts`, `vite.config.ts`, `QrShareModal.vue`)**:
  - Automatically discovers host Wi-Fi IPv4 address (`os.networkInterfaces()`) at dev server start and runtime via `/api/sync/network-ip`, solving loopback connection errors when mobile phones scan local QR codes.
- **Rotating Eight-Ball Mobile Hamburger Navigation Drawer (`MobileEightBallTrigger.vue`, `MobileNavDrawer.vue`)**:
  - Interactive rotating Eight-Ball trigger with billiard-spin physics (`transform: rotate(360deg)`) and slide-down glassmorphic drawer. De-cluttered mobile header by 62%.
- **Architectural Decision Record (ADR-006)**:
  - Documented Random Cue-Sports Channel Slugs and 6-Digit TV Rendezvous Pairing mechanics.
- **Anti-God Component Decomposition**:
  - Extracted `QrWifiHelper.vue` (258 lines), reducing `QrShareModal.vue` from 594 down to 416 lines. All files strictly under the 500-line threshold.

### Tests
- **168 / 168 tests passing** across 25 test files. Clean production build in 664ms.

## [0.5.0] - 2026-10-23

### Added
- **Champ's 8-Ball League Operating Suite (`src/packages/champs-league`)**:
  - Full 4-round, 12-game official league score sheet matrix (`ChampsMatrixView.vue`) mirroring the official paper scoresheet.
  - 1-handed thumb-optimized mobile scoring drawer (`ChampsQuickScoreDrawer.vue`) with `0–10` buttons, quick win, and achievements (`10-0 Skunk`, `ERO`, `8OB`).
  - Dual-captain digital touch signature pad (`ChampsSignaturePad.vue`) enforcing legally certified match commit (`sheet.status = 'signed'`).
  - Strict Champ's 8-Ball per-round handicap engine: cumulative 3-player handicap difference is added in full to the underdog's score in every single round (never split).
  - 14-week division schedule engine (`ChampsScheduleEngine.ts`) with adjustable 3–5 table auto-balancing and strict BYE isolation (zero table allocations for BYE teams).
  - Division standings table, Top Gun MVP leaderboard, and 10-superlative awards cabinet (`ChampsAwardsShowcaseTab.vue`).
- **All-Cash League Dues & Prize Purse Ledger (`champsDuesStore.ts`)**:
  - 1-click cash match envelope recording ($20 total: $5/player × 3 + $5 team table fee).
  - Individual shooter fee tracking for $35 regular start fees and $10 first-time sub fees.
  - Division accounts ledger tracking $1,805.00 cash on hand and $1,560.00 prize pot across all 7 division teams with void protection and audit trail.
- **Tournament Payout Ledger & Calcutta Auctioneer Block (`payoutStore.ts`, `calcuttaStore.ts`)**:
  - Automated payout distribution curves (Top 2 to Top 16) with configurable bill rounding ($1, $5, $10) and green/admin fee deductions.
  - Real-time 50/50 and ICM chop agreement calculator for late-night pot splits.
  - Built-in Calcutta auction block with live bidding arena, 50% player buyback equity math, and automated buyer payout receipts.
- **Venue Sponsorship Engine & Bar TV Broadcast Integration (`sponsorStore.ts`)**:
  - Master demo toggle (`isDemoMode`) in director top bar for instant stakeholder demonstrations.
  - Multi-zone sponsor banners rotating across 4K Bar TV signage (`#display`) and mobile player portals (`#player`).
- **Sleek 3-Zone Bracket Toolbar & Event Suites Hub (`EventHubDropdown.vue`)**:
  - Streamlined bracket header dropping `TournamentControls.vue` from 534 to 392 lines (Anti-God Component compliant).
  - Unified Event Suites dropdown consolidating Calcutta, Payouts, Shot Clock, League Suite, and Sponsor Manager.
- **Tournament Shot Clock & Referee Operations (`ShotClockModal.vue`, `useShotClock.ts`)**:
  - BCA/WPA 30s/60s shot clock engine with +30s extension bank and procedural Web Audio alarm synthesizers (660Hz warning, 880Hz countdown, 0s buzzer horn).
  - Hands-free keyboard hotkeys (`Space`, `R`, `B`, `E`) for rail-side referees and "Neutral Villain" dispute resolution.
- **Commercial Sales Package & Turnkey Venue Collateral**:
  - Turnkey "TD-in-a-Box" 1-page commercial agreement template (`Turnkey TD-in-a-Box Venue Agreement.md`).
  - Competitive battle card with 10-point matrix and objection handling (`TableRun vs Challonge & DigitalPool Battle Card.md`).
  - Production-ready printable HTML print station (`public/templates/printable-table-tents.html`) with dual 4"x6" table tents and 4"x4" beer coasters.
  - Architectural blueprint for zero-cloud cryptographic venue capability tokens and unmetered display broadcasts (`Venue Licensing & Multi-Display Hardware Architecture.md`).
- **Continuous Repeating Haptic Table Alert & Confirmation Lifecycle (`hapticFeedback.ts`, `TableCallAlertModal.vue`)**:
  - Continuous repeating vibration loop: pulses rhythmic cue-sports table call pattern every 2.2 seconds and **only stops when confirmed** by the player.
  - High-priority glowing modal (`TableCallAlertModal.vue`) with animated pulsing pager rings and thumb-friendly `[ I'M ON MY WAY (CONFIRM) ]` button.
  - Confirmation lifecycle (`confirmAlert()`): aborts intervals, purges hardware motor queues via `navigator.vibrate(0)`, and delivers a crisp tactile acknowledgment.
  - 60-second automatic safety ceiling (`ALERT_TIMEOUT_MS = 60000`) prevents battery drain if device is unattended.
  - Mobile test trigger button `[ 📳 ]` in `PlayerHeader.vue` for 1-tap on-device simulation and verification.
- **Rotating Eight-Ball Mobile Hamburger Navigation Drawer (`MobileEightBallTrigger.vue`, `MobileNavDrawer.vue`)**:
  - Replaced cramped 4-button mobile header strip with a spacious, clean bar featuring the interactive rotating Eight-Ball trigger and 3-bar animated hamburger icon.
  - Billiard-spin physics: tapping the Eight-Ball or hamburger button smoothly spins the ball 360 degrees (`cubic-bezier(0.34, 1.56, 0.64, 1)`) and slides down the glassmorphic navigation drawer.
  - De-cluttered `PlayerHeader.vue` line count by 62% (487 down to 184 lines).
- **Auto LAN IP QR Code Discovery for Physical Phone Testing (`useQrTargetUrl.ts`, `vite.config.ts`, `QrShareModal.vue`)**:
  - Automatically discovers host machine's Wi-Fi IPv4 address (`os.networkInterfaces()`) at dev server start and runtime via `/api/sync/network-ip`.
  - Solves the mobile testing loopback failure where phones scanning `localhost` QR codes fail with connection refused.
  - Injected `__DEV_LAN_IP__` into Vite config; extracted modular composable `useQrTargetUrl.ts` (196 lines).
  - Refactored `QrShareModal.vue` from 465 down to 370 lines with live `AUTO LAN IP` badge, manual override input, and 1-click reset.
  - Unified access to Director Operations (with Creator PIN unlock modal for spectators), Player Portal, 4K Bar TV signage kiosk, Landing Page, Haptic pocket alerts toggle/test buzz, QR Placards, and Help & Support.
  - Reduced `PlayerHeader.vue` line count by 62% (from 487 lines down to 184 lines).
- **Architectural Decision Record (ADR-005)**:
  - Documented all-cash league dues ledger, mobile captain attestation, and per-round handicap mechanics.
- **Visual Narrated Walkthroughs**:
  - 6 comprehensive visual walkthroughs with 52+ high-resolution screenshots covering Payouts & Calcutta, Sponsor Assets, Champ's League Suite, Dues Ledger, Sleek Toolbar, Shot Clock, Mobile Captain Match Night Flow, Continuous Haptic Alerts, and Rotating Eight-Ball Mobile Navigation.

### Changed
- Refactored `EventHubDropdown.vue` and `ChampsLeagueModal.vue` to eliminate unused imports and satisfy strict `vue-tsc -b` type checking.

### Tests
- **154 / 154 tests passing** across 23 test files with 100% clean production build bundle.

## [0.4.0] - 2026-10-22

### Added
- **Root Landing Page Experience (`LandingPageView.vue`)**:
  - Serves as the default public entry point at root (`/`) with seamless round-trip navigation to the live director bracket (`#bracket`).
  - Interactive Grand Finals match showcase card (`LandingHeroPreviewCard.vue`) with live reactive rack score steppers (`+`/`-`), hill-hill pressure alerts, and victory confetti.
  - Atmospheric dark arena aesthetic with animated floating emerald aura orbs, SVG grid mesh, and button light-sweep shimmers.
  - 6-card feature grid (`LandingFeatureGrid.vue`) with top gradient border illumination on hover.
  - 3-step organizer walkthrough (`LandingWorkflowSection.vue`) and bottom conversion banner (`LandingCtaBanner.vue`).
- **Unified Setup Store (`setupStore.ts`)**:
  - Centralized Pinia store coordinating single-source-of-truth tournament creation modal state across the landing page hero and director top bar controls.
- **Obsidian Technical Architecture Vault**:
  - Complete architectural deep-dives for `Elimination Bracket Mechanics`, `Smart Table Allocation`, `Real-Time Cross-Device Synchronization`, and `Venue Hardware & Software Setup`.
  - Comprehensive retrospective trade-off analyses (Option 1 vs Option 2 vs Option 3) using the `/brainstorm` methodology.
  - Updated Product Roadmap (`Roadmap.md`) charting Phase 4 and Phase 5 milestones.
- **Narrated Feature Walkthroughs**:
  - Upgraded 2026-10-21 walkthrough with high-resolution visual captures of default-ON auto-assign, 30-player bracket, and telemetry diagnostics.
  - New 2026-10-22 visual walkthrough showcasing the root landing page, interactive scoring widget, setup modal, and multi-display ecosystem.

### Changed
- Promoted `/answer` workflow to `/explain` across global rules and workflow guides.
- Root route (`/` or `#landing`) now defaults to `LandingPageView` with `#bracket` dedicated to live tournament operations.

## [0.3.0] - 2026-10-21

### Added
- **Landing Page & App Overview**:
  - High-impact dark mode landing page (`#landing` or `#about`) presenting app features, rules, organizer workflow, and direct entry points to tournament creation.
  - Prominent "Create Tournament" CTA launching the 3-step setup modal (`TournamentSetupModal`), instant "Try Live Demo (8-Player)", and "Return to Live Bracket" resumption banner.
  - Centralized `setupStore` for single-source-of-truth tournament creation modal coordination across the landing page and director controls.
  - Anti-God Component compliant modular subcomponents (`LandingHero`, `LandingFeatureGrid`, `LandingWorkflowSection`, `LandingCtaBanner`, `LandingFooter`), each strictly under 400 lines.
  - "App Info & Overview" entry point in the director top bar brand logo and overflow menu.
- **Auto-assign tables ON by default**: fills tables at tournament start and immediately feeds freed tables the next READY Winners/Losers match. Director-only; toggle in the ⋮ menu (persisted in localStorage).
- 30-player Double Elim demo preset, roster of 32 pro players, and "8 / 16 / 30 Names" quick-load in the setup roster.
- Help & Support modal with auto-attached tournament diagnostics, mailing `antonio.moses79+tablerunsupport@gmail.com`.
- Read-only mobile viewer, creator-only reset (PIN), live cross-device sync, and refresh persistence.
- **Serverless Netlify Sync**: Netlify serverless function (`/api/sync/*`) backed by `@netlify/blobs` (with memory fallback) supporting cloud cross-device sync without persistent socket server.
- **Adaptive HTTP Delta Polling**: Efficient client delta polling (`?since=...`) with visibility-change throttling for viewers (#player, #display) when SSE stream is unavailable.
- **Multi-Channel Sync & Security Hardening (S1 & S2)**:
  - Per-channel isolation (`?channel=<id>`) preventing multi-venue cross-contamination.
  - Trust-on-first-use write bearer authentication on `POST /api/sync/publish`.
  - Automatic severance of `creatorPin` and `creatorToken` from public broadcasts/snapshots.
  - Server-side PIN claim endpoint (`POST /api/sync/claim`) with SHA-256 salted hashes, 5-attempt threshold, and 15-minute brute-force lockout.
  - Cryptographic 4-digit PIN generation via Web Crypto API.
- Abbreviations guide, sales presentation, and feature specification docs.

### Changed
- Defaults: flat race, 8-Ball, Race to 3, 9ft tables.

### Tests
- 75 passing tests (auto-assign flows, 30-player bracket, help store, sync service delta polling, syncCore security isolation & lockout).

## [0.2.0] - 2026-10-19
- Bracket elimination engine, table allocation, shot clock, Bar TV display, PWA, player QR portal.
