# 📌 Pinned Context

> Last pinned: 2026-10-29T00:52:00-04:00  
> Session: Completed Domain Realignment, Context Guard & Fast Test Runner (411ms Vitest), TV Resolution Detection & Safe-Zone Overscan Insets (ADR-012, `useTvViewport.ts`), Plug-and-Play LeagueRuleKit Architecture (ADR-013), and full Obsidian Vault restructuring with logical subdirectories. All 39 test suites (251 tests) passing in 517ms; 0 TypeScript errors.

## What Was Done
- **TableRun Owner Admin Suite (`ADR-014`, `ownerStore.ts`, `OwnerAdminView.vue`, `ownerAdmin.css`)**:
  - Implemented offline back-office mission control (`/#owner` / `/#admin`) protected by interactive 4-digit Master Security PIN keypad challenge (`OwnerPinModal.vue`).
  - **Venue CRM & Facility Profiles (`OwnerVenuesTab.vue`)**: Multi-venue facility directories, primary GM contacts, Wi-Fi credentials with 1-click copy, permanent broadcast vanity slugs, and physical table fleet management with add/edit/delete/availability toggles.
  - **Hardware Streaming Stick Fleet (`OwnerHardwareTab.vue`)**: Managed inventory for deployed commodity sticks (Walmart onn. Google TV 4K, Amazon Fire TV), assigned bar TV screen mapping, kiosk browser lockdown (TV Bro), default feed presets (`TOURNAMENT` vs `LEAGUE`), Title Safe overscan modes (`AUTO`, `MINIMAL`, `SAFE`, `NONE`), and 6-digit display rendezvous pairing PIN generators.
  - **Commercial Financial Ledger (`OwnerFinancialsTab.vue`)**: Offline transaction accounting for SaaS subscriptions, turnkey kit hardware sales, weekly TD pot cuts, and 50/50 TV sponsor ad splits, with live revenue metrics (Total Collected, Monthly SaaS, Hardware, Pending).
  - **Security & Data Sovereignty (`OwnerSecurityTab.vue`)**: Master PIN credential rotation, 1-click portable JSON offline backup export and restore, and strict Dexie v2 schema isolation preventing public spectator data leakage.
  - Added unit test suite `src/stores/__tests__/ownerStore.test.ts` (18 unit tests; all 40 test files / 271 tests passing in ~490ms; 0 TypeScript errors).
- **Bar TV Overhead League Signage Mirroring (`Step 3`, `TvLeagueScoreboard.vue`, `tvLeagueScoreboard.css`, `BarTvDisplay.vue`, `displayStore.ts`)**:
  - Implemented `TvLeagueScoreboard.vue` (<300 lines) displaying live Division Team Battle header (Home vs Away match points, round wins, VS badge, active round pill, handicap differential).
  - Implemented 3-Table active matchup cards with live rack scoring, break indicators, shooter ratings, and achievement tags (10-0, ERO, 8OB).
  - Implemented Next Round On-Deck queue strip and bottom rolling division standings marquee (#1 to #6) and Top Gun honors.
  - Added TV Feed toggle button (`[ 🛡️ League / 🏆 Tourney ]`) in `BarTvDisplay.vue` and bound `'L'` key for instant TV remote feed switching.
  - Added URL parameter detection in `initDisplayRoute()` (`?feed=league` / `?feed=tournament`).
  - Added full test coverage in `src/stores/__tests__/displayStore.test.ts` (11 unit tests).
- **TV Viewport Resolution Detection, Broadcast Safe Zones & Adaptive Kiosk Scaling (`ADR-012`, `useTvViewport.ts`, `barTvDisplay.css`, `TvDiagnosticModal.vue`, `displayStore.ts`)**:
  - Implemented `useTvViewport.ts` calculating physical display buffers ($\text{screen} \times \text{dpr}$) and categorizing displays into `COMPACT_720P`, `STANDARD_1080P`, and `ULTRA_4K` tiers.
  - Implemented SMPTE RP 2046 Title Safe Inset system (`AUTO`, `NONE`, `MINIMAL` 2.5%, `SAFE` 5.0%), eliminating top broadcast banner and footer clipping on overscanned bar TVs.
  - Added responsive compact TV rules to `barTvDisplay.css`, smoothly truncating tournament titles and collapsing control button text labels to high-contrast icons for $\le 1280\text{px}$ viewports.
  - Integrated 1-tap overscan calibration selector into `TvDiagnosticModal.vue`.
  - Added unit test suite `useTvViewport.test.ts` (6 tests).
- **Plug-and-Play LeagueRuleKit Architecture (`ADR-013`, `docs/vault/04 - Billiards & Pool League Operations/`)**:
  - Formulated declarative `LeagueRuleKit` Strategy Pattern decoupling roster sizes (2, 3, 4, 5 players), rounds, break rotations, scoring systems (`TEN_POINT_MUST`, `RACK_COUNT_RACE`, `APA_BALL_COUNT`), and dues policies.
  - Authored comprehensive commercial packaging and venue kit guide for white-label venue onboarding.
- **Obsidian Vault Restructuring & MOC Modernization (`docs/vault/`)**:
  - Organized vault into logical subdirectories: `03 - Technical Architecture/ADRs/` (10 ADRs), `Core Systems/`, `04 - Billiards & Pool League Operations/` (Hardware, Tournament Rules, League Systems), and `05 - Sales & Outreach/` (Battle Cards, Playbooks, Agreements, Collateral).
  - Populated missing sections with `Design System & Visual Tokens.md`, `Tournament & Calcutta Compliance.md`, and `Release Management & Workflow Standards.md`.
  - Rewrote master `MOC.md` with active Obsidian wikilinks.
- **Fast-Loop Test Runner & Domain Decoupling**:
  - Added `npm run test:fast` (`--isolate=false`, running full 39 files in ~450ms) and `npm run test:changed`.
  - Modernized `code-style-guide.md` and created TableRun root domain rule `GEMINI.md`.

## What's Next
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

## Known Issues
- None. (Zero open regressions; all 251 unit tests pass; `npx tsc --noEmit` passes with 0 errors).

## Hot Files
- [src/components/display/BarTvDisplay.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue) - Fullscreen TV kiosk display container
- [src/components/display/barTvDisplay.css](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/barTvDisplay.css) - Kiosk stylesheet with safe insets & compact TV queries
- [src/packages/champs-league/stores/champsLeagueStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts) - League match state SSOT
- [src/packages/champs-league/components/ChampsLeagueModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLeagueModal.vue) - League night master modal
- [src/composables/useTvViewport.ts](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useTvViewport.ts) - TV resolution tier detection & safe inset calculations
