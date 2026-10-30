# 📌 Pinned Context

> Brand: ⚡ **ASTP - Another Stolen Thunda Product**  
> Last pinned: 2026-10-30T13:24:00-04:00 (v0.14.0)  
> Session: Shipped `v0.14.0` — Progressive Disclosure Landing Page, 5-Mode Hero Interactive Sandbox (including Bar Owner ROI Calculator), State-Aware Sticky Scroll Compaction, Competitive Comparison Matrix, Anti-Subscription Pricing & FAQ Drawers, Venue League Entitlement Gate (`ADR-016` with Champ's North Sanctuary), and global `ASTP - Another Stolen Thunda Product` badge. All 46 test suites (348 unit tests) passing; 0 TypeScript errors.

## What Was Done
- **Global `ASTP - Another Stolen Thunda Product` Brand Badge (`LandingFooter.vue`, `ChampsLeagueModal.vue`, `ChampsMatrixView.vue`, `README.md`, `.agent/rules/astp-branding.md`)**:
  - Added the glowing `⚡ ASTP • Another Stolen Thunda Product` pill badge to `LandingFooter.vue` and updated the League scorecard print footers and `README.md` shield badge.
  - Enforced the ASTP badge globally across all `/Users/thunda/Desktop/Development/` projects via `.agent/rules/astp-branding.md`, `/pin`, and `/genesis`.
- **State-Aware Sticky Docks with Smooth Scroll Compaction (`useStickyStuckObserver.ts`, `LandingPlaygroundWidget.vue`, `landingPlayground.css`, `LandingFeatureGrid.vue`, `landingFeatureGrid.css`)**:
  - Created `useStickyStuckObserver.ts` to detect when sticky docks become pinned at the top of `.landing-page-container` and toggle `.is-stuck` alongside native CSS `@container scroll-state(stuck: top)`.
  - Both `INTERACTIVE SANDBOX` and `PICK YOUR DOMAIN` smoothly collapse their top prompt/description drawers (`grid-template-rows: 1fr -> 0fr`, `opacity: 1 -> 0`) and morph into sleek `border-radius: 999px` floating pill capsules (`transform: scale(0.96)`) on scroll.
- **Competitive Comparison Matrix & Tactile Pill Switcher Upgrade (`LandingComparisonMatrix.vue`, `landingFeatures.ts`)**:
  - Added 8-row head-to-head comparison matrix (**TableRun** vs **Challonge**, **DigitalPool**, and **Paper Wall Charts**) and upgraded all segmented pill switchers across the app with recessed dark tracks and raised tactile pills.
- **Venue League Entitlement Gate, Champ's North Sanctuary & Resumable Bracket State (`ADR-016`, `licenseGuard.ts`, `ownerStore.ts`, `bracketStore.ts`, `OwnerVenueLicenseCard.vue`, `LandingHero.vue`, `LandingPageView.vue`, `App.vue`)**:
  - **League Suite Entitlement Engine (`evaluateVenueLeagueEntitlement`, `isChampsSanctuaryVenue`)**: Added pure entitlement evaluation in `src/engine/license/licenseGuard.ts`. Permanently exempts **Champ's North** (`venue-champs-billiards`, `champs-billiards`, `champs-north`) while requiring explicit `leagueEnabled: true` and active license status (`ACTIVE` / `TRIAL`) for all other commercial venues.
  - **Owner Admin League Toggle (`OwnerVenueLicenseCard.vue`, `OwnerVenuesTab.vue`)**: Extracted `OwnerVenueLicenseCard.vue` (183 lines, reducing `OwnerVenuesTab.vue` to 413 lines) with a 1-click `✓ League Enabled` / `• Tournament Only` toggle and a `★ Champ's North Sanctuary Exempt` badge.
  - **Landing & `#league` Route Gate (`ownerStore.isLeagueEntitled`)**: Gated interactive `League Night` / `League Suite` launch buttons in `LandingPageView.vue`, `LandingHero.vue`, `LandingCtaBanner.vue`, `LandingFeatureCard.vue`, and the `#league` hash handler in `App.vue` behind `ownerStore.isLeagueEntitled`, while preserving passive League marketing copy and interactive playground previews.
  - **Navigation State & Resumable Bracket Guard (`bracketStore.hasResumableTournament`)**: Removed the duplicate `.active-tourney-banner` and `Resume Live Bracket` button from `LandingHero.vue`, keeping only the single sticky header `Live Bracket` pill in `LandingPageView.vue` bound to `bracketStore.hasResumableTournament` (which ignores completed brackets and untouched 0-match demo seeds).
- **Progressive Disclosure Landing Page Upgrade & Interactive Playground (`landingFeatures.ts`, `landingPlayground.ts`, `LandingPlaygroundWidget.vue`, `LandingFeatureGrid.vue`, `LandingFeatureCard.vue`, `LandingSpecsAccordion.vue`, `LandingPageView.vue`)**:
  - **Approach 1 (Persona / Domain Category Pill Tabs)**: Added 5 category filter pills (`Tournaments & Pace`, `League Night Suite`, `Payouts & Calcutta`, `TVs & Phone Pager`, and `All Capabilities (12)`) with `>= 44×44px` hit targets so visitors see a focused 3-card view by default without visual overload.
  - **Approach 3 (In-Place Expandable Cards via Native `<details>`)**: Trimmed surface card text to a concise 1-sentence hook and added mutually exclusive `<details name="landing-feature-card">` disclosures (`Reveal 4 Technical Specs`) revealing capability bullets, a rulebook callout, and direct modal quick actions (`LandingFeatureCard.vue`).
  - **Approach 4 (Collapsible "Under the Hood" Full System Spec Matrix)**: Added `LandingSpecsAccordion.vue` collapsed behind a single `<details>` bar (`Full System Specifications & Rulebook Matrix (7 Modules)`), containing 7 mutually exclusive `<details name="landing-spec-module">` drawers covering all customer-facing modules while keeping `#owner` strictly isolated.
  - **Approach 5 (Interactive "Try the Widget" Micro-Playground Switcher)**: Removed `LandingHeroPreviewCard.vue` and the "Try Live Demo" buttons, replacing them with `LandingPlaygroundWidget.vue` and pure engine `src/engine/playground/landingPlayground.ts` featuring 4 interactive mini-simulations (`Live Table & Auto-Assign`, `Purse & Chop Calculator`, `Player Haptic Pager`, and `League Night Matrix`).
- **Self-Aware Media Stick Fleet & Offline License Guard (`v0.13.0`, ADR-015)**:
  - **Approach 1 (Batch Mint & Box Stickers)**: 1-click batch minting (`OwnerStickBatchModal.vue`, `batchMintSticks()`) assigning sequential `TR-STICK-###` tags and 128-bit secret keys. Interactive printable QR sheet (`OwnerStickLabelSheet.vue`) embedding `?stick=...&k=...#display`. Flashing a stick takes 15 seconds: scanning the label auto-registers it into stock as `✓ Flashed & Ready`.
  - **Approach 2 (Autonomous Stick Runtime & Telemetry HUD)**: Lightweight 30s check-in heartbeat (`/api/sync/stick-checkin`) reporting viewport resolution, build version, boot counter, and venue slug. On-screen TV HUD (`StickHud.vue`) summoned via `I` / `INFO` remote key or 64×48px top-left touch hotspot. Fleet status cards display live `🟢 ONLINE` (< 90s), `🟡 Seen recently` (< 15m), and `🔴 OFFLINE` indicators.
  - **Approach 3 (Over-The-Air Cloud Kill Switch)**: Instant remote suspension via `/api/sync/stick-control`. Toggling `Suspend Stick` in `OwnerStickSecurityModal.vue` transmits `suspended: true`, locking delinquent units upon next check-in.
  - **Approach 4 (35-Day Dead-Man's Lease & Deterministic Offline Codes)**: Unplugging Wi-Fi cannot evade billing: local leases expire in 35 days without auto-renewal check-ins (`licenseGuard.ts`, `StickLockScreen.vue`). Pure HMAC-SHA256 engine derives deterministic 6-digit monthly service codes (`KILL`, `UNLOCK`, `RENEW`) verified 100% offline via `StickCodeEntry.vue` with month-rollover grace.
  - **Approach 5 (Ladder-Friendly QR Tap-to-Claim)**: Unassigned sticks boot into a high-contrast setup screen (`StickClaimScreen.vue`) displaying a claim QR code. Installers on ladders scan the TV with a mobile phone running `#owner`, opening `OwnerStickClaimModal.vue` to select venue and screen label, instantly beaming the configuration without touching a TV remote.
- **Manual Venue Vanity Slug ↔ Live Broadcast Sync (`OwnerVenuesTab.vue`, `syncService.ts`)**:
  - Connected the vanity slug field in `OwnerVenuesTab.vue` directly to `reconnectSyncChannel(cleanSlug)`, immediately updating `setOwnChannelId`, URL query params, and live SSE/BroadcastChannel listeners upon saving venue edits.
- **Prior Features**:
  - Owner Admin Suite (`#owner` / `#admin`) with Venue CRM, Warehouse/Trunk stock inventory, and Commercial Financials (ADR-014).
  - TV Display Pairing rendezvous and real-time cross-device sync for Champ's League Night (ADR-008, ADR-011).
  - Mobile League Team Picker touch ergonomics, 100dvh viewport height, and momentum scrolling.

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
- **Decision 11 (League Display Pairing & Cross-Device State Sync)**: Automatic QR code loopback (`?pair=...#league`), direct top-bar "Pair TV" action button in `#league`, and real-time `champsSheet` payload replication over `BroadcastChannel` and SSE locked into sync architecture.
- **Decision 12 (Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning)**: Batch minting with box-label QR sheets, 30s telemetry heartbeat HUD, over-the-air cloud suspend, 35-day offline dead-man's lease with deterministic HMAC-SHA256 service codes, and ladder-friendly QR tap-to-claim locked into ADR-015.
- **Decision 13 (Progressive Disclosure Landing Page, Resumable Bracket State & Venue League Entitlement with Champ's North Sanctuary)**: 4-mode interactive hero playground, native `<details>` progressive disclosure, single sticky-header `hasResumableTournament` guard, and `isLeagueEntitled` gatekeeper (with Champ's North permanently exempted) locked into ADR-016.

## Known Issues
- None. (Zero open regressions; all 46 test suites / 345 unit tests pass; `npx tsc --noEmit` passes with 0 errors).

## Hot Files
- [src/components/landing/LandingPlaygroundWidget.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingPlaygroundWidget.vue) - 4-mode interactive hero micro-playground switcher
- [src/engine/playground/landingPlayground.ts](file:///Users/thunda/Desktop/Development/TableRun/src/engine/playground/landingPlayground.ts) - Pure TypeScript playground engine (auto-assign, purse/chop, league matrix)
- [src/data/landingFeatures.ts](file:///Users/thunda/Desktop/Development/TableRun/src/data/landingFeatures.ts) - Progressive-disclosure feature & spec matrix registry
- [src/components/landing/LandingFeatureGrid.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingFeatureGrid.vue) - Domain category tabs & feature grid container
- [src/components/landing/LandingFeatureCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingFeatureCard.vue) - Compact feature card with `<details>` progressive disclosure
- [src/components/landing/LandingSpecsAccordion.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingSpecsAccordion.vue) - Collapsible 7-module technical specification drawer
- [src/components/owner/OwnerVenueLicenseCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/owner/OwnerVenueLicenseCard.vue) - Venue license tier, vanity slug, and League Night Suite entitlement toggle
- [src/engine/license/licenseGuard.ts](file:///Users/thunda/Desktop/Development/TableRun/src/engine/license/licenseGuard.ts) - Pure offline cryptographic lease, code & venue league entitlement engine
- [server/stickCore.ts](file:///Users/thunda/Desktop/Development/TableRun/server/stickCore.ts) - Stick checkin, fleet poll & control relay core
- [src/composables/useStickRuntime.ts](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useStickRuntime.ts) - Self-aware stick reactive singleton & telemetry
- [src/components/owner/OwnerHardwareTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/owner/OwnerHardwareTab.vue) - Hardware fleet & warehouse stock manager
- [src/components/owner/OwnerStickSecurityModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/owner/OwnerStickSecurityModal.vue) - Remote suspend & offline codes
- [src/components/display/StickClaimScreen.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/StickClaimScreen.vue) - Unassigned stick QR tap-to-claim screen
- [src/components/display/StickLockScreen.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/StickLockScreen.vue) - Suspended / expired fullscreen lockout
