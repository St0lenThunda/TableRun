# 📌 Pinned Context

> Last pinned: 2026-10-27T19:30:00-04:00  
> Session: Implemented Simultaneous Dual-Lane Double Elimination Visualization & Ambient Focus Glow (Option 3 Hybrid with SubBracketPills, DualBracketLanes, and useBracketConnectors). Boosted WCAG AA contrast (0.88 subdued lane opacity, 0.75 empty match slots, 0.65 connector paths). Fixed direct #bracket URL navigation on mobile and auto-seeded Double Elimination demo. 212/212 unit tests passing (100% green), 0 TypeScript compiler errors (`vue-tsc -b`), strict compliance with Spectral Suite Anti-God Component rules (<500 lines per file).

## What Was Done
- **Simultaneous Dual-Lane Double Elimination Visualization & Ambient Focus Glow (`SubBracketPills.vue`, `DualBracketLanes.vue`, `BracketTree.vue`, `TournamentControls.vue`, `bracketStore.ts`, `ADR-010`)**:
  - **Option 3 Hybrid Architecture**: Implemented 4-pill floating glassmorphic sub-bracket navigation dock (`[ Winners | Both | Losers | Finals ]`) with live round badges and `≥ 44×44px` touch targets.
  - **Stacked Dual Canvas (`DualBracketLanes.vue`)**: When "Both" is selected, renders both Winners and Losers brackets stacked vertically with independent horizontal pan/scroll containers, status headers, and 1-tap `Solo` quick zoom buttons.
  - **Interactive Ambient Focus Glow**: Tapping either lane illuminates it with a cyber cyan or warm amber ambient glow.
  - **High-Contrast Legibility Engine**: Solved the dimming legibility trap by locking subdued lane opacity at `0.88`, raising empty/pending match slots to `0.75`, and boosting SVG connector lines to `0.65` opacity with dedicated cyan/amber gradients.
  - **Resilient Direct `#bracket` Routing & Demo Auto-Seeding (`displayStore.ts`, `App.vue`)**: Direct navigation to `/#bracket` sets `mobileDirectorMode` to `'BRACKET'`, unblocking direct mobile bracket access. Auto-seeds an 8-player Double Elimination demo tournament when navigating to `/#bracket` without local state.
  - **BroadcastChannel Structured Clone Fix (`syncService.ts`)**: Cloned sync payloads via plain JSON clone to prevent `DataCloneError` in the console.

- **Auto-Dismiss Notification Toast & Interactive Dismissal (`bracketStore.ts`, `rounds.ts`, `App.vue`)**:
  - **Root Cause Resolution**: `bracketStore.notificationMessage` was assigned when auto-assigning matches (`Auto-Assigned: ...`), resetting tournaments, or shuffling draws, but had no auto-clear timeout or dismiss action. Furthermore, `.global-toast-bar` had `pointer-events: none;`, preventing users from clicking to dismiss, leaving the banner permanently stuck on screen.
  - **Synchronous Auto-Dismiss Watcher (`bracketStore.ts`)**: Added `watch(notificationMessage, ..., { flush: 'sync' })` that intercepts any assignment (from internal or external stores) and automatically clears `notificationMessage.value = null` after 4000ms.
  - **Notification API**: Added `showNotification(msg, durationMs = 4000)` and `clearNotification()`.
  - **Interactive Toast UI (`App.vue`)**: Changed `.global-toast-bar` to `pointer-events: auto; cursor: pointer;`, added `@click="bracketStore.clearNotification"`, hover lift, and an explicit `[X]` dismiss button (`.toast-dismiss-btn`).
  - **Architectural Decomposition**: Extracted `buildTournamentModel` into `src/engine/bracket/rounds.ts`, keeping `bracketStore.ts` strictly at 497 lines (<500 limit).
- **TV Pair Code ###-### Mask & 6-Number Strict Constraint (`TvPairingModal.vue`, `useTvPairing.test.ts`)**:
  - Set input placeholder to `###-###`.
  - Auto-inserts the separator after the 3rd number (`###-###`) on input and paste.
  - Intercepts `keydown` to strictly reject non-numeric characters and enforce a hard limit of 6 digits (`slice(0, 6)`, `maxlength="7"`).
  - Submit button disabled until exactly 6 digits are entered.
- **Removed Ads from TV Tables Grid & TV Header Bar (`BarTvDisplay.vue`, `barTvDisplay.css`)**:
  - Removed `TvSponsorCard.vue` from the table grid so only active tournament table cards are displayed.
  - Removed `<span v-if="sponsorStore.activeHeaderSponsor" class="tv-title-sponsor">` from the tournament title in the header bar.
  - Cleaned up dead header and grid rotation interval timers (`headerIntervalId`, `gridIntervalId`).
  - Bottom commercial marquee carousel ([`TvShowcaseCarousel.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvShowcaseCarousel.vue)) remains fully functional at the bottom of `#display`.
- **Mobile TD Floor Commander & Tactile Scoring Experience (`MobileDirectorFloorView.vue`, `mobileFloorView.css`, `ScoreModal.vue`, `scoreModal.css`, `displayStore.ts`, `TournamentControls.vue`, `BracketTree.vue`, `App.vue`)**:
  - **Dedicated Mobile Floor Architecture**: Addressed the friction of navigating a 1,500px desktop SVG bracket tree on mobile screens by creating `MobileDirectorFloorView.vue`. On viewports `< 768px`, TableRun automatically routes `#bracket` to the Floor Commander view while allowing directors to toggle back to the full Bracket Tree via a top segmented pill (`🏟️ Floor` vs `🌳 Tree`).
  - **1-Tap Match Dispatch Drawer**: Solved mobile HTML5 drag-and-drop incompatibility (`dragstart` / `drop` failures on touch screens) by providing a 1-tap dispatch drawer directly on open tables to assign ready matches instantly.
  - **Tactile 44px Rack Steppers & Hill-Hill Alerts**: Provided large, thumb-friendly `-` and `+` scoring steppers with haptic vibration, live rack indicators, hill-hill warning badges with neon glow animations, and direct 30-second shot clock launcher.
  - **Mobile Bottom Sheet Score Modal (`ScoreModal.vue`, `scoreModal.css`)**: Refactored `ScoreModal.vue` into a responsive slide-up bottom sheet with grab handle, 48px tactile steppers, and extracted `scoreModal.css` (reducing component from 481 to 242 lines).
  - **Repositioned Toast Bar (`BracketTree.vue`)**: Docked `.toast-bar` to top (`top: 58px; bottom: auto;`) on `< 768px` viewports, unblocking the bottom thumb navigation area.
- **TV Pairing Screen Responsive Zero-Scroll Polish Across All Viewports (`TvPairingScreen.vue`, `tvPairing.css`, `BarTvDisplay.vue`, `barTvDisplay.css`, `TvShowcaseCarousel.vue`)**:
  - Solved vertical overflow that previously pushed the TV marquee off-screen on compact 720p and mobile displays.
  - Enforced `overflow: hidden; max-height: calc(100vh - 120px)` and flex shrinking with media queries (`@media (max-height: 820px)`, `@media (max-height: 600px)`, `@media (max-width: 768px)`).
  - Verified across 1280×720, 1920×1080, 844×390 (landscape), and 390×844 (portrait): verified 0px document scrolling (`isBodyScrollable: false`), centered pairing card, and full marquee visibility.
- **ADR-009: Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing (`ADR-009`, `printable-table-tents.html`, `QrShareModal.vue`, `bracketStore.ts`, `TournamentRulesTab.vue`, `TournamentSetupModal.vue`, `PlayerChannelConnectCard.vue`, `PlayerPortalView.vue`)**:
  - **Root Cause Resolution**: Solved orphaned tournament desync when scanning physical acrylic table tents or coasters. `printable-table-tents.html` previously generated bare `/#player`, causing mobile browsers to generate an ephemeral local slug rather than tuning into the tournament director's broadcast channel.
  - **Physical Print Collateral Dynamic Slug Embedding**: Updated `public/templates/printable-table-tents.html` and `QrShareModal.vue` (`handleOpenTableTents`) to automatically read and embed `?channel=${slug}` into target URLs and QR matrices.
  - **Venue Broadcast Channel Slug Input in Setup Wizard**: Added dedicated "Venue Broadcast Channel Slug" input to Step 1 of `TournamentSetupModal.vue` (`TournamentRulesTab.vue`), with a "New Slug" cue-sports generator button. Calling `bracketStore.createNewTournament({ channelSlug })` persists custom vanity slugs via `setOwnChannelId(slug)`, allowing venues to print durable acrylic materials once and lock their weekly tournaments to the same slug.
  - **Resilient Player Channel Fallback (`PlayerChannelConnectCard.vue`)**: When a phone opens `/#player` without a hydrated bracket (e.g. bare scan or network drop), renders a cyberpunk glassmorphic connect card with monospace slug entry, active channel listening status pill, retry trigger, and seamless reconnection via `reconnectSyncChannel()`.
  - **Educational /explain Workflow Enhancement**: Updated `.agent/workflows/explain.md` to offer automated ADR-interview and vault documentation next steps.
  - **Strict Anti-God & Type Safety Compliance**: All files strictly under 500 lines (`QrShareModal.vue`: 224, `bracketStore.ts`: 496, `TournamentRulesTab.vue`: 276, `TournamentSetupModal.vue`: 475, `PlayerChannelConnectCard.vue`: 361, `PlayerPortalView.vue`: 396). 206/206 Vitest tests passing (100% green), 0 TypeScript errors (`vue-tsc -b`).
- **Mobile QR Code & LocalStorage Slug Parity (`syncChannel.ts`, `useQrTargetUrl.ts`, `useQrTargetUrl.test.ts`)**:
  - Identified root cause of QR code slug mismatch: `buildChannelShareUrl` previously invoked `getActiveChannelId()`, which prioritized `window.location.search` (`?channel=...`), encoding stale or spectator channels if present in the URL bar.
  - Updated `buildChannelShareUrl(base, hash, channelId?)` to take an explicit `channelId` parameter and default directly to `getOwnChannelId()`.
  - Upgraded `getOwnChannelId()` to strictly preserve any existing valid hyphenated slug in `localStorage.getItem('tablerun_channel_id')` without discarding custom channels.
  - In `useQrTargetUrl.ts`, bound `channelSlug` as a reactive ref synchronized directly with `localStorage`, re-evaluating `targetUrl` dynamically and auto-refreshing on window focus, cross-tab storage events, and same-window `'tablerun:channel-changed'` events.
- **Top-Mounted Computer Font Channel Slug (`QrCodeFrame.vue`, `QrShareModal.vue`, `qrShareModal.css`)**:
  - **Camera Placard Header (`QrCodeFrame.vue`)**: Positioned the channel slug directly at the top of the white placard above the QR matrix, with no background, no prompt symbols, rendered in crisp black retro computer font (`'Courier New', Courier, Monaco, 'Lucida Console', 'JetBrains Mono', monospace; font-weight: 800; color: #000000`).
  - **Removed Terminal Card**: Removed `.terminal-slug-box` and its CSS to keep the modal uncluttered and focused directly on the QR code and portal link.
  - **Component Line-Count Health (<500 lines)**: `QrShareModal.vue` is 222 lines, `QrCodeFrame.vue` is 95 lines, and `qrShareModal.css` is 281 lines.
  - Bound `.paid-status-pill.is-paid` text directly to `entryFee`, so changing the tournament buy-in (e.g. from `$20` to `$14` or selecting quick chips `$10, $20, $25, $50`) immediately and reactively updates all paid pills to `Paid ($14)`.
  - Added reactive watchers on `entryFee` and `tourneyEntryFee` to synchronize `p.feePaid` on all registered paid players in the data model and correctly recalculate `totalCollected` and `projectedPot`.
- **Tournament Setup Step-by-Step Wizard & UX Optimization (`TournamentSetupModal.vue`, `TournamentRulesTab.vue`, `PlayerRosterTab.vue`, `VenueTablesTab.vue`)**:
  - **Auto-Reset to Step 1**: Setup modal automatically resets to Step 1 whenever opened.
  - **Cognitive Step Separation**:
    - **Step 1: Rules & Format**: Purely dedicated to Tournament Title, Rating Mode (Flat vs Handicapped), Format (Double vs Single Elim), and Discipline/Race. All financials and table allocations extracted.
    - **Step 2: Player Roster & Fees**: Houses player sign-ups, walk-in entry, and Tournament Financials configuration.
    - **Step 3: Venue Tables & Automation**: Houses physical table management and Table Allocation & Dispatch Automation (`⚡ Automated Table Assignment` vs `✋ Prompt When Table Opens`).
  - **All Defaults on Left Side**:
    - Step 1 Rating: `🍺 Flat Race` (Left / Default) vs `🎯 Handicapped` (Right).
    - Step 1 Format: `True Double Elimination` (Left / Default) vs `Single Elimination` (Right).
    - Step 1 Discipline: `8-Ball (Default)` placed first in dropdown.
    - Step 2 Financials: `🍺 Free / Casual Event` (Left / Default) vs `💵 Track Financials & Prize Purse` (Right).
    - Step 3 Table Automation: `⚡ Automated Table Assignment (Recommended)` (Left / Default) vs `✋ Prompt When Table Opens (Manual)` (Right).
  - **Free Play Default**: Defaulting to Free / Casual play eliminates all dues ledger clutter, unpaid warnings, and payment pills for casual walk-in events, while 1-click toggling to Track Financials instantly reveals the entry fee input, quick-presets ($10, $20, $25, $50), and interactive payment status pills.
  - **Component Health & Architecture**: Extracted `rosterFinancials.css` (147 lines), keeping `PlayerRosterTab.vue` at 393 lines, `TournamentRulesTab.vue` at 185 lines, `VenueTablesTab.vue` at 309 lines, and `TournamentSetupModal.vue` at 470 lines—all strictly under the 500-line threshold.
- **Tournament Financials & Entry Fee Sign-up Collection (`TournamentRulesTab.vue`, `PlayerRosterTab.vue`, `playerRoster.css`, `bracketStore.ts`)**:
  - **Step 1 (Rules Tab)**: Added explicit choice between `💵 Track Financials & Prize Purse` (with entry fee input and `$10`, `$20`, `$25`, `$50` quick-preset chips) and `🍺 Free / Casual Event`.
  - **Step 2 (Player Roster Tab)**: Added live financial banner tracking gross pot progress (`$X collected of $Y projected (Z/N Paid)`), interactive paid/unpaid status pills with 1-click toggle per player, inline fee status toggle on walk-in input row, and a `[Mark All Paid ($X)]` bulk-action shortcut.
  - **Footer Summary & Launch Sync**: Modal footer displays entry fee and total pot. On tournament launch, entry fee automatically syncs to `payoutStore.updateConfig({ entryFee })` and attaches to the tournament model in IndexedDB.
- **TV Rendezvous Reconnection & Display Telemetry (`ADR-008`, `useTvPairing.ts`, `TvPairingScreen.vue`, `TvDiagnosticModal.vue`)**:
  - Implemented 6-digit PIN rendezvous flow with loopback verification to eliminate smart TV browser freeze/desync on low-power devices (Walmart onn. stick with TV Bro browser).
  - Added TV Telemetry Diagnostics modal with live connection latency, channel status, ping monitors, and direct channel ID fallbacks.
  - Placed prominent `[PAIR]` CTA button in Group 2 (`DISPLAYS & AUDIENCE`) of the Director Overflow menu.
- **TV Ads Marquee Carousel on 4K Scoreboard (`TvShowcaseCarousel.vue`, `BarTvDisplay.vue`, `displayStore.ts`)**:
  - Brought the commercial sponsor banner from `#player` into the overhead `#display` scoreboard with 3D card flips, sponsor logos, taglines, and URLs.
  - Added reactive `isTvAdsVisible` state persisted in `localStorage` (`tablerun_tv_ads_visible`) and `toggleTvAds()`.
  - Added tactile top bar button `Ads: ON / OFF`, TV remote hotkey `[A]`, and synchronized control from the 3-dot Director menu.
- **Consolidated Demo & Testing Suite (`DirectorOverflowMenu.vue`)**:
  - Reorganized Director Overflow menu groups: Group 2 is now `DISPLAYS & AUDIENCE`.
  - Consolidated Demo Sponsors toggle, Champ's League Photo Demo Sheet, and 4 Bracket Demo Presets into a toggleable accordion (`DEMO & TEST SUITE [SHOW / HIDE]`), reducing vertical dropdown clutter by ~180px.
- **Explicit Table Allocation Automation & "Table Opened" Prompt Modal (`tableStore.ts`, `TableAssignmentPromptModal.vue`)**:
  - **Tournament Setup Choice**: Added explicit selection between `⚡ Automated Table Assignment` and `✋ Prompt When Table Opens (Manual)`.
  - **Interactive Table Opened Modal**: When auto-assign is OFF and an active match concludes, TableRun prompts the director via `TableAssignmentPromptModal.vue` with 1-click `[Enter]` dispatch.
- **Strict Anti-God Component & Modularity Auditing**:
- **Mobile TD Floor Commander & Tactile Scoring Experience (`MobileDirectorFloorView.vue`, `mobileFloorView.css`, `ScoreModal.vue`, `scoreModal.css`, `displayStore.ts`, `TournamentControls.vue`, `BracketTree.vue`, `App.vue`)**:
  - **Usability Audit & Architectural Shift**: Addressed the 6 friction points of the TD mobile experience (desktop SVG tree navigation, 17px steppers, broken HTML5 drag-and-drop, blocking toast pill, cramped header, and wizard inputs) by introducing a dedicated Room Floor Commander view (`#bracket` on mobile viewports `<768px`).
  - **MobileDirectorFloorView.vue & 1-Tap Match Dispatch**: Live venue floor dashboard tailored for a director walking the room with a phone. Features quick metrics (`IN MATCH`, `OPEN TABLES`, `ON DECK`), active match cards with 44px tactile rack steppers (`-` / `+`), hill-hill pulse alerts, 30s BCA/WPA shot clock trigger, and a 1-tap table dispatch drawer that replaces broken desktop HTML5 drag-and-drop on touch devices.
  - **Responsive Score Bottom Sheet**: Refactored `ScoreModal.vue` into an iOS-grade responsive bottom sheet (`scoreModal.css`) with rounded top corners (`border-radius: 24px 24px 0 0`), pull-down visual handle, 48px tactile rack adjusters with Web Audio synthesizer haptic feedback, and stacked 1-tap advance CTAs.
  - **Mobile View Switcher & Unblocked Navigation**: Added a quick `[ 㗊 Floor | ☊ Tree ]` segmented pill to the mobile header (`TournamentControls.vue`), allowing instant toggle between room operations and the visual bracket canvas. Docked `.toast-bar` to `top: 58px` with backdrop blur so notifications never cover bottom action buttons or round navigator pills.
  - **Anti-God Component & Code Quality**: Extracted `scoreModal.css` (248 lines) and `mobileFloorView.css` (286 lines), keeping all components well under the 500-line limit (`MobileDirectorFloorView.vue`: 434, `ScoreModal.vue`: 242, `BracketTree.vue`: 468, `TournamentControls.vue`: 466, `App.vue`: 213, `displayStore.ts`: 307). 207/207 tests passing (100% green), 0 TypeScript compiler errors.
- **Mobile 3-Dot Director Overflow Bottom Sheet & Unclipped Reset Button (`DirectorOverflowMenu.vue`, `directorOverflow.css`)**:
  - **Root Cause Resolution**: Previously, `.overflow-dropdown` was an absolute element with `max-height: calc(100vh - 65px)` anchored to the header. On mobile devices, `100vh` fails to account for mobile browser navigation chrome and safe-area insets (`env(safe-area-inset-bottom)`), pushing Group 7 ("Reset Tournament...") off-screen and under the fold.
  - **Teleported Responsive Mobile Bottom Sheet**: Teleports to `<body>` on mobile (`:disabled="!displayStore.isMobileViewport"`), rendering as a native-feeling bottom sheet with `max-height: 84dvh`, slide-up spring animation, grab handle, close button, blurred backdrop overlay for 1-tap dismiss, and generous safe-area-inset clearance (`padding-bottom: max(32px, env(safe-area-inset-bottom, 32px))`).
  - **Prominent Terminal Action**: Styled the Reset Tournament button with a red tinted accent card (`background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.35)`) and 44px touch target, ensuring it is unclipped, clearly separated, and comfortable to tap.
  - **Desktop Backward Compatibility**: Preserves in-place desktop dropdown positioning with escape-key and outside click dismissal. Component strictly under threshold (`DirectorOverflowMenu.vue`: 464 lines).

## What's Next
- [ ] [P0] **Owner Platform Admin & Venue Operations Suite (`#owner` / `AdminPortalView.vue`)** *(ACTIVE IMPLEMENTATION / TOP PRIORITY)*:
  - **Venue CRM & Point-of-Contact Directory**: Track pool halls, bar owners, GMs, physical addresses, Wi-Fi SSID/password notes, table inventory specs, and assigned permanent vanity slugs (`champs-8ball`).
  - **Commercial Tiers & Billing Ledger**: Monthly SaaS subscriptions ($49/mo, $99/mo, or % cut), billing cycle dates, payment method (Cash In Hand, Stripe, ACH, Venmo), and invoice payment tracking (Paid, Due, Grace Period).
  - **Hardware Fleet Management**: Inventory of deployed $19.88 Walmart onn. Google TV streaming sticks, MAC addresses, device serials, TV location assignments, and live SSE display heartbeat ping monitors.
  - **Local-First & Cloud Portability**: 1-click JSON/CSV venue export, offline IndexedDB isolation (`db.venues`), and webhook sync for billing.
- [ ] [P1] **Scripts for Sales to Other Techies**:
  - Craft technical pitch scripts, architecture-as-a-selling-point documentation, and objection handlers tailored for technical tournament directors, software engineers who play league pool, and venue operators who appreciate local-first offline tech.
  - Highlight key technical differentiators: 100% offline Local-First Dexie IndexedDB resilience (zero cloud server failure points during Wi-Fi drops), sub-second Netlify delta polling sync, Web Audio API procedural synthesis (zero audio asset latency/dependencies), low-spec smart stick hardware pairing ($19.88 Walmart onn. Google TV), and self-hostability.
- [ ] [P1] **UI Cleanup and Consistency**:
  - Conduct systematic design consistency pass across all modal dialogs, drawers, and control toolbars.
  - Standardize button variants (`.btn-primary`, `.btn-secondary`, `.btn-dock`, `.btn-ghost`), typography hierarchy, border-radius tokens, and glassmorphic elevation borders (`rgba(255, 255, 255, 0.08)` vs `rgba(16, 185, 129, 0.3)`).
  - Verify mobile responsive drawer alignment and touch target spacing on smaller tablet/phone viewports.
- [ ] [P1] **Champ's League Addon Package (Approach 3: Dual-Pane Hybrid Matrix & Quick-Score Drawer)**:
  - Implement modular addon package `src/packages/champs-league/` with 3-player, 4-round round-robin auto-rotation.
  - Implement 10-point scoring engine (0-7 for loser, 10 for winner) with handicap difference bonus calculations.
  - Interactive badges: 10-0 Skunk, ERO (Table Run), 8-Ball on Break.
  - Dual-pane layout: Full Matrix view (printable/TV) + Mobile Quick-Score Drawer + Touch Signature Pad.
- [ ] [P1] **Pinned Approach 4: Full-Season League & MVP Automation Engine**:
  - **12-Week Season & Division Scheduler**: Automated round-robin team scheduling, home/away venue allocations, and bye weeks.
  - **Rosters & Rolling Handicaps**: 3-person team rosters + subs, automatic weekly handicap updates based on rolling ball-count averages.
  - **MVP & Top Gun Honors Engine**: Automated leaderboards for Best Shooter, ERO Counts, 8-on-Break titles, and individual win percentages.
  - **League Secretary Automation**: Exportable PDF match archives, 1-click end-of-season playoff brackets, and zero-spreadsheet league administration for the TD's wife.
- [ ] [P1] Complete S1+S2 client integration: Wire `syncChannel.ts` into `syncService.ts`, `bracketStore.ts`, `QrShareModal.vue`, and `PlayerHeader.vue` so viewer links include `?channel=...` and PIN unlock calls `/api/sync/claim`.
- [ ] [P1] Sport Pack Architecture (A1 & A3): Define `SportPack` interface and extract default Billiards engine/vocabulary into `src/sports/billiards/` (Plug-and-Play pattern).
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
- **Decision 7 (Permanent Venue Vanity Slugs & Physical Collateral Alignment)**: Permanent venue vanity slugs locked into ADR-009. Pools halls print durable 4x6 acrylic table tents once; tournament directors can preserve or customize their broadcast channel slug in Step 1 of the Setup Wizard; and player devices feature automatic slug detection with fallback input cards to eliminate orphaned brackets.

## Known Issues
- None. (Zero open regressions; all 206 unit tests pass; `npx vue-tsc -b` passes with 0 errors).

## Hot Files
- [mobile_td_usability_audit.md](file:///Users/thunda/.gemini/antigravity-ide/brain/316b2aa6-129f-49c8-a4c5-9ceb6086721a/mobile_td_usability_audit.md) - Usability and visual audit for Mobile TD Floor Commander
- [docs/vault/03 - Technical Architecture/ADR-009 Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing.md](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-009%20Permanent%20Venue%20Vanity%20Slugs,%20Physical%20Print%20Collateral%20&%20Resilient%20Player%20Pairing.md) - Permanent venue slug and print collateral architecture
- [public/templates/printable-table-tents.html](file:///Users/thunda/Desktop/Development/TableRun/public/templates/printable-table-tents.html) - Physical 4x6 acrylic print collateral template with dynamic channel parameter embedding
- [src/components/setup/TournamentRulesTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentRulesTab.vue) - Step 1 Setup Wizard with Venue Broadcast Channel Slug input & generator
- [src/components/player/PlayerChannelConnectCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerChannelConnectCard.vue) - Fallback connection card for orphaned/unpaired mobile viewers
- [src/components/common/QrShareModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue) - QR share modal with channel slug camera placard and print triggers
- [src/stores/bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts) - Tournament lifecycle with custom channelSlug initialization

## Session Notes
- **Owner Admin & Venue Operations Discovery**: The owner (St0lenThunda) needs a dedicated back-office view (`#owner` / `AdminPortalView.vue` or secure PIN unlock) to track the commercial and operational side of TableRun deployments across pool halls and bars:
  1. **Venue CRM**: Venue profile, primary owner contact, address, Wi-Fi configuration details, table inventory breakdown.
  2. **Billing & Commercial Tracking**: Monthly SaaS tier, active subscriptions, revenue split/commission on tournaments, dues ledger, invoice status (Paid/Due).
  3. **Hardware Deployment**: Deployed streaming sticks (Walmart onn. Google TV), TV Bro kiosk locking status, MAC addresses, permanent venue slugs.
  4. **Data Security**: Stored in a separate isolated Dexie store (`db.venues`, `db.subscriptions`, `db.hardware`) or encrypted local storage with JSON/CSV export, keeping venue administrative and billing data private from tournament spectators.
