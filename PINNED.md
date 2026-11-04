# 📌 Pinned Context

> Brand: ⚡ **ASTP - Another Stolen Thunda Product**  
> Last pinned: 2026-11-04T00:50:00-05:00  
> Session: ADR-018 Pre-Match Manual Placement, Mid-Flight Roster Substitutions & Tablet Touch Viewport Calibration + Pre-Flight Draw Review Sheet

## What Was Done
- **ADR-018 Implementation (Field Usability & Operational Agility)**:
  - **Pure Engine Functions (`src/engine/bracket/progression.ts`)**:
    - Implemented `swapRound1Participants()`: Strictly restricted to unplayed Round 1 matches in WINNERS bracket. Safely handles player-to-player, player-to-BYE, and re-evaluates downstream Round 2 advancement and Losers bracket flags.
    - Implemented `substituteTournamentPlayer()`: Validates player has not commenced or completed any matches, replaces identity in roster and all pending match slots while preserving payment status.
    - Implemented `updatePlayerRosterDetails()`: Allows instant correction of player name typos, nicknames, and FargoRate / skill levels, propagating updates reactively across all bracket slots.
  - **Store Integration (`src/stores/bracketStore.ts`)**:
    - Added `pendingSlotSwap`, `isPreFlightReviewOpen`, `initiateSlotSwap()`, `cancelSlotSwap()`, `executeSlotSwap()`, `substitutePlayer()`, `updatePlayerDetails()`, and `openPreFlightReview()`.
    - Persists all modifications immediately to Dexie.js (`db.matches.bulkPut`, `db.players.bulkPut`) for 100% offline SSOT.
  - **Mobile-First Pre-Flight Draw Review Sheet (`PreFlightDrawModal.vue` & `preFlightDrawModal.css`)**:
    - Mobile-first, full-screen/bottom-sheet modal (<335 lines) designed specifically for one-handed operation on phones and 10" tablets.
    - Displays Round 1 pairings stream with seed badges, competitor names, ratings, and BYE indicators.
    - 1-tap slot swapping with tactile haptic feedback (`hapticKeyTap()`) and pulsating cyan selection states.
    - Inline editing for name corrections and walk-in competitor substitutions.
    - One-thumb bottom sticky bar: `[ 👥 Full Roster ]` and `[ 🚀 Lock Draw & Start Tournament ]`.
  - **Tournament Setup Wizard Integration (`TournamentSetupModal.vue` & `tournamentSetupModal.css`)**:
    - Added dual launch options in Step 3:
      - `[ 🎯 Auto-Seed & Review ]`: Auto-seeds the bracket and transitions immediately into the Pre-Flight Draw Review sheet.
      - `[ ⚡ Quick Launch ]`: Quick starts the tournament and dispatches directly to the bracket canvas.
  - **Director Overflow Menu Trigger (`DirectorOverflowMenu.vue`)**:
    - Added `[ 🎯 Review & Swap Draw... ]` action for any active tournament before matches begin.
  - **Match Card Slot Swapping UI (`MatchCard.vue` & `matchCard.css`)**:
    - Extracted 145 lines of CSS to `matchCard.css` (reducing component to 357 lines).
    - Added interactive `ArrowUpDown` swap handles on Round 1 match cards with WCAG 2.5.5 minimum 44×44px touch targets.
  - **Roster Manager Modal (`RosterManagerModal.vue` & `rosterManagerModal.css`)**:
    - Glassmorphic modal (<270 lines) with real-time competitor search/filter, inline edits, and walk-in substitutions.
    - Added permanent `[ 👥 Roster ]` button in the master director bar (`TournamentControls.vue`).
  - **10-Inch Tablet Touch Viewport Calibration (800px–1080px)**:
    - Calibrated `TournamentControls.vue` and extracted CSS to `tournamentControls.css` (reducing component to 326 lines).
    - Preserved text labels on tablet viewports and guaranteed >= 44×44px hit targets across buttons and segments.
    - Calibrated `BracketTree.vue` canvas padding (16px 20px 48px) and column gap (24px) for 3-4 round visibility on 10" landscape tablets.
  - **Unit Tests & Integrity**:
    - All 46 test files (361 unit tests) pass; 0 TypeScript errors.
- **Permanent Connect QR Ad Dock (`TvTournamentQrDock.vue`, `tvTournamentQrDock.css`)**:
  - Pinned a sleek 52px high-contrast bar TV bottom dock across `TvOnDeckQueue.vue`, `TvLeagueScoreboard.vue`, and `TvShowcaseCarousel.vue`.
  - Generates live QR code pointing directly to `#player?c=<channel>`, displaying spectator count, channel vanity code, and ASTP branding pill.

## What's Next
- [ ] **[P0] [Documentation] Network Prerequisites & Poolside Connection Guide**:
  - Add a field-ready operational guide to the Turnkey Venue Kit documentation (`docs/vault/10 - Operations & Stewardship/` and quick-start card) detailing Venue Wi-Fi vs. Laptop HDMI vs. Mobile Hotspot.
  - Clarify the Android TV captive portal probing behavior and how carrier client isolation affects wireless sync when cell service is dead.
- [ ] **[P0] [Strategy/Hardware] Autonomous Zero-Cell Travel Router Specification**:
  - Formulate a $25 pocket travel router add-on specification (e.g. GL.iNet / TP-Link Nano) for the Turnkey Venue Kit.
  - Spec an autonomous local LAN setup broadcasting a private SSID (`TableRun-Local`) that enables phone-to-TV wireless sync even in basement venues with zero cellular and zero venue Wi-Fi.
- [ ] **[P0] [Architecture] ADR-017: Multi-Device Sync Architecture & Network Topology**:
  - Document the architectural trade-offs between Cloud Relay Synchronization (Netlify Blobs over HTTPS), Local Subnet P2P / SSE over LAN, and Direct Physical HDMI Mirroring.
  - Define failover paths and recovery heuristics when network links degrade mid-tournament.
- [ ] **[P1] [Features] Multi-Division League Support (Step 2 — Pinned)**:
  - Parameterize 14-week schedule engine for variable team counts (4, 6, 8, 10, 12 teams) with automatic BYE calculations.
  - Multi-table division scheduling across simultaneous matches (e.g. Division 1 on Tables 1–3, Division 2 on Tables 4–6).
  - Division switcher tab in `ChampsLeagueModal.vue` allowing players and captains to navigate between active divisions.
- [ ] **[P2] [Sports] Second Sport Pack Implementation (Darts or Table Tennis)** to prove the plug-and-play contract.
- [ ] **[P2] [Performance] Performance Boosts**: Add O(1) `matchById` computed Map index and replace deep watchers on `matches` with numeric revision counters.
- [ ] **[P3] [Print] Printable Bracket & Clipboards**: High-contrast 1-page print stylesheet / SVG export for physical paper clipboards.

## Known Issues
- **Dead-Cell Mobile Hotspot Multi-Device Wireless Sync**: When a mobile phone has 0 bars of cell service, using it as a hotspot for an untethered Android TV stick causes Android TV to flag the network as "No Internet" and drop sockets, while cellular AP isolation blocks local routing. Workaround: Use venue Wi-Fi, direct laptop HDMI, or a dedicated local travel router.
- Zero open regressions; all 46 test suites / 361 unit tests pass; `npx tsc --noEmit` passes with 0 errors.

## Hot Files
- [src/components/bracket/PreFlightDrawModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/PreFlightDrawModal.vue) - Mobile pre-flight draw review sheet with 1-tap slot swapping
- [src/components/setup/TournamentSetupModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentSetupModal.vue) - Wizard with dual launch options (Auto-Seed & Review vs Quick Launch)
- [src/engine/bracket/progression.ts](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/progression.ts) - Pure tournament progression engine, slot swapping & roster substitutions
- [src/stores/bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts) - SSOT bracket state, slot swapping actions, and Dexie persistence
- [src/components/bracket/MatchCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MatchCard.vue) - Match card with Round 1 slot swap triggers
- [src/components/bracket/RosterManagerModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/RosterManagerModal.vue) - Post-creation live roster manager & walk-in substitution modal
- [src/components/bracket/TournamentControls.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) - Master director bar with tablet responsive layout and Roster trigger
- [docs/vault/03 - Technical Architecture/ADRs/ADR-018 Pre-Match Manual Bracket Placement, Mid-Flight Roster Substitutions & Tablet Touch Viewport Calibration.md](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADRs/ADR-018%20Pre-Match%20Manual%20Bracket%20Placement,%20Mid-Flight%20Roster%20Substitutions%20&%20Tablet%20Touch%20Viewport%20Calibration.md) - Architectural decision record for ADR-018

## Pinned Decisions
- **Decision 1 (Security S1+S2)**: Channel isolation and TOFU bearer auth approved.
- **Decision 2 (League Scorecard Architecture)**: Implementing Approach 3 (Dual-Pane Hybrid Matrix + Mobile Drawer) as a plug-and-play addon package (`src/packages/champs-league/`), with Approach 4 pinned as the season-long expansion.
- **Decision 3 (Anti-Programmatic Advertising)**: Direct local sponsorship model locked into core architecture.
- **Decision 4 (Strictly All-Cash League Business)**: All league fees, weekly dues, envelopes, and prize purse disbursements are strictly managed in cash. Interface provides dual cash channels (Direct Cash in Hand and Cash Envelope Drop) with bill denomination and envelope note shortcuts. No digital apps, checks, or bar tabs.
- **Decision 5 (TV Display Pairing & Telemetry)**: Real-time rendezvous pairing with 6-digit PIN code loopback verification locked into ADR-008. Overcomes low-power smart TV memory caps and ensures zero-configuration TV stick boot.
- **Decision 6 (Explicit Table Assignment Strategy)**: Directors explicitly choose Automated vs Manual table allocation at tournament creation, with modal prompt dispatching when automated allocation is toggled off.
- **Decision 7 (Permanent Venue Vanity Slugs & Physical Collateral Alignment)**: Permanent venue vanity slugs locked into ADR-009.
- **Decision 8 (TV Resolution Safe Insets & Compact Flex Scaling)**: SMPTE RP 2046 Title Safe insets and responsive header flex collapsing locked into ADR-012.
- **Decision 9 (Declarative LeagueRuleKit Strategy Pattern)**: Multi-venue commercial white-label packaging and custom rule kits locked into ADR-013.
- **Decision 10 (Owner Admin Multi-Venue Suite & Data Sovereignty)**: Master PIN-guarded back-office suite (`#owner`), Dexie v2 isolated tables (`venues`, `hardwareDevices`, `ownerFinancials`), and zero-spectator-leakage guarantee locked into ADR-014.
- **Decision 11 (League Display Pairing & Cross-Device State Sync)**: Automatic QR code loopback (`?pair=...#league`), direct top-bar "Pair TV" action button in `#league`, and real-time `champsSheet` payload replication over `BroadcastChannel` and SSE locked into sync architecture.
- **Decision 12 (Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning)**: Batch minting with box-label QR sheets, 30s telemetry heartbeat HUD, over-the-air cloud suspend, 35-day offline dead-man's lease with deterministic HMAC-SHA256 service codes, and ladder-friendly QR tap-to-claim locked into ADR-015.
- **Decision 13 (Progressive Disclosure Landing Page, Resumable Bracket State & Venue League Entitlement with Champ's North Sanctuary)**: 4-mode interactive hero playground, native `<details>` progressive disclosure, single sticky-header `hasResumableTournament` guard, and `isLeagueEntitled` gatekeeper (with Champ's North permanently exempted) locked into ADR-016.
- **Decision 14 (ADR-018: Pre-Match Manual Bracket Placement, Mid-Flight Roster Substitutions & Tablet Touch Viewport Calibration)**: Manual competitor slot swapping on unplayed Round 1 matches, walk-in substitutions, typo corrections, and calibrated 800px-1080px tablet viewport ergonomics locked into ADR-018.
- **Decision 15 (Auto-Seed & Review Pre-Flight Draw Workflow)**: Dual-mode launch options in Setup Wizard and standalone PreFlightDrawModal with 1-tap slot swaps and thumb-reach lock CTA.
