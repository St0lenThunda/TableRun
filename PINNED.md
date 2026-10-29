# 📌 Pinned Context

> Last pinned: 2026-10-29T17:15:00-04:00  
> Session: Fixed mobile team picker scrolling in Champ's League modal; implemented complete TV Pairing capabilities for League Night displays (`ChampsLeagueModal.vue`, `TvPairingScreen.vue`, `BarTvDisplay.vue`, `App.vue`, `syncService.ts`, `champsLeagueStore.ts`). Pinned manual setting of the venue slug. All 41 test suites (281 tests) passing; 0 TypeScript errors.

## What Was Done
- **Mobile League Team Picker Touch Ergonomics & Scroll Fix (`ChampsTeamPickerModal.vue`, `champsCaptains.css`, `champsLeagueModal.css`)**:
  - **Global Teleport Overlay**: Wrapped `ChampsTeamPickerModal.vue` in `<Teleport to="body">`, resolving stacking context issues where ancestor `backdrop-filter: blur(12px)` and clipping overflow trapped the modal inside `.champs-modal-dialog`.
  - **Full-Height Responsive Mobile Styling**: Styled `.guard-modal-backdrop` and `.team-picker-modal-card` with full `100dvh` mobile height, safe-area top/bottom insets (`env(safe-area-inset-*)`), and pinned `.guard-modal-header` with dedicated 44 × 44px dismiss button.
  - **Momentum Touch Scrolling**: Configured `.team-picker-body`, `.player-selection-body`, and `.lineup-builder-body` with `flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-y: contain`, ensuring all 7 teams scroll smoothly on smartphones without dual-scrollbar trapping.
- **TV Display Pairing Capabilities for League Night (`ChampsLeagueModal.vue`, `TvPairingScreen.vue`, `BarTvDisplay.vue`, `App.vue`, `syncService.ts`, `champsLeagueStore.ts`)**:
  - **Direct "Pair TV" Action Button (`ChampsLeagueModal.vue`)**: Added a 1-tap green TV pairing button directly to the top action bar of the Champ's League modal, opening `TvPairingModal.vue` without requiring directors to exit `#league`.
  - **League-Aware QR Code & Display Rendezvous (`TvPairingScreen.vue`)**: TV pairing screen detects when `effectiveTvFeed === 'LEAGUE'` and automatically generates QR code links pointing directly to `?pair=XXXXXX#league` with specialized league signage badges and instructions.
  - **Zero-Typing Camera QR Scan Auto-Pairing (`App.vue`)**: Scanned QR codes containing `pair=` automatically claim the pairing code via `claimPairCode()`, display a success toast, and link the TV screen immediately with zero manual code typing.
  - **TV Remote Shortcut (`BarTvDisplay.vue`)**: Added `P` key shortcut on TV remotes/keyboards to toggle the pairing rendezvous screen on/off in either Tournament or League mode, preserving `?feed=league` across reloads.
  - **Real-Time Cross-Device League Sync (`syncService.ts`, `champsLeagueStore.ts`)**: Integrated `champsSheet` into `SyncPayload`, subscribed `champsLeagueStore.$subscribe` to `syncService`, and added `syncRemoteSheet()` to mirror live league scores, table racks, and round points on paired overhead Bar TVs in sub-100ms.
- **Prior Features**:
  - Unified Captain Roster Management Hub, Clean Slate 7-Team Picker, Side-by-Side Lineup Builder ("Who's Playing Tonight?"), and Mid-Match Sub Wizard.
  - 2-Table Overhead Bar TV Carousel & 7s auto-rotation (`useTvTableCarousel.ts`, `TvCarouselPagination.vue`).
  - TableRun Owner Admin Suite (`#owner` / `#admin`) with Venue CRM, Hardware Device Fleet, and Commercial Financials.

## What's Next
- [ ] [P1] **Manual Setting of the Venue Slug**:
  - Allow venue owners and tournament directors to manually input, customize, and persist their custom permanent venue vanity channel slug (e.g. `champs-sanctuary`, `tonys-billiards`) in settings/director controls with validation against `CHANNEL_ID_PATTERN` instead of relying solely on randomized cue-sports word slugs (`chalk-break-run-42`).
  - Wire custom slug persistence into `syncChannel.ts`, `ownerStore.ts`, and `QrShareModal.vue` so printed table tents and spectator links permanently reflect the venue brand.
- [ ] [P1] **Multi-Division League Support (Step 2 — Pinned)**:
  - Parameterize 14-week schedule engine for variable team counts (4, 6, 8, 10, 12 teams) with automatic BYE calculations.
  - Multi-table division scheduling across simultaneous matches (e.g. Division 1 on Tables 1–3, Division 2 on Tables 4–6).
  - Division switcher tab in `ChampsLeagueModal.vue` allowing players and captains to navigate between active divisions.
- [ ] [P2] Second Sport Pack Implementation (Darts or Table Tennis) to prove the plug-and-play contract.
- [ ] [P2] Performance Boosts: Add O(1) `matchById` computed Map index and replace deep watchers on `matches` with numeric revision counters.
- [ ] [P3] Printable Bracket & Clipboards: High-contrast 1-page print stylesheet / SVG export for physical paper clipboards.
- [ ] [P3] Audio Ambiance & Sound FX: Sport-specific audio packs (cue ball strikes, pocket drops, 30s shot clock beeps).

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

## Known Issues
- None. (Zero open regressions; all 41 test suites / 281 unit tests pass; `npx tsc --noEmit` passes with 0 errors).

## Hot Files
- [src/services/syncChannel.ts](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts) - Channel slug generation, persistence & identity
- [src/services/syncService.ts](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts) - Real-time sync engine & league sheet replication
- [src/stores/ownerStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/ownerStore.ts) - Venue profile & permanent vanity slug store
- [src/components/common/QrShareModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue) - QR share modal with channel slug placard
- [src/packages/champs-league/components/ChampsLeagueModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLeagueModal.vue) - League night master modal & Pair TV action
- [src/components/display/TvPairingScreen.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvPairingScreen.vue) - League-aware TV pairing rendezvous screen
- [src/components/display/BarTvDisplay.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue) - Overhead Bar TV kiosk & remote shortcut handler
- [src/packages/champs-league/components/ChampsTeamPickerModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsTeamPickerModal.vue) - Mobile-friendly team picker overlay
