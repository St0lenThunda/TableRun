# 📌 Pinned Context

> Last pinned: 2026-10-24T17:15:00-04:00  
> Session: Shipped v0.6.0. Implemented Random Cue-Sports Channel Slugs (`channelSlug.ts`) and 6-Digit TV Rendezvous Pairing (`TvPairingScreen.vue`, `TvPairingModal.vue`, `server/syncCore.ts`). Added turnkey Walmart onn. Full HD Streaming Device & TV Bro browser setup guide (`Onn Google TV Hardware Setup & Display Kiosk Guide.md`). Authored ADR-006. 168/168 tests passing across 25 test suites. Clean production build in 664ms. All files strictly under 500 lines threshold.

- **Dedicated Commercial Sales Package & Monetization Playbooks (`docs/vault/05 - Sales & Outreach/`)**:
  - Authored comprehensive multi-audience pitch guide: [`TableRun Dedicated Sales Package & Commercial Playbook.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/TableRun%20Dedicated%20Sales%20Package%20&%20Commercial%20Playbook.md).
  - Outlined tailored value propositions, feature highlights, pricing models, word-for-word scripts, and objection handlers for all 4 target buyers:
    1. **Tavern & Dive Bar GMs**: Slow-night dwell time, draft sales lift, turnkey TDaaS.
    2. **Commercial Pool Hall Operators**: Table turnover, live Calcutta player auctions, financial chop ledgers, staff overtime prevention.
    3. **Independent Tournament Directors & League Secretaries**: Zero-paper cash dues ledgers, 14-week schedule matrices, awards cabinet, rail-side shot clocks.
    4. **Local Sponsors & Advertisers**: Captive blue-collar demographics, 4K Bar TV signage rotation, mobile player portal banner impressions.
  - Published high-impact companion collateral:
    - [`Bar Owner Tournament ROI & Dwell Time Calculator.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/Bar%20Owner%20Tournament%20ROI%20&%20Dwell%20Time%20Calculator.md) ($1,066/night gross bar lift breakdown).
    - [`Local Sponsor Media Kit & Rate Card.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/Local%20Sponsor%20Media%20Kit%20&%20Rate%20Card.md) ($150 title sponsor, $250/mo division packages).
- **Sleek & Intuitive Bracket Toolbar Redesign (`src/components/bracket/`)**:
  - **Eliminated Toolbar Congestion**: Consolidated 13 scattered standalone buttons down to 6 intuitive, balanced control stations.
  - **Glassmorphic Event & Financial Suites Hub (`EventHubDropdown.vue`, 298 lines)**:
    - Grouped secondary event tools into an elegant flyout menu: Financials & Payouts, Calcutta Player Auction, Champ's League Suite, and Venue Ads & Sponsors.
    - Added inline Demo Preset Sponsors toggle switch directly in the menu footer.
    - Click-outside and Escape key dismissal.
  - **Unified Broadcasting Group**: Paired `[ 📺 TV | 📱 QR ]` into a connected button group.
  - **Conditional Draw Randomizer**: `[ 🎲 Shuffle ]` automatically hides once tournament matches commence, keeping the bar clean during active match play.
  - **Strict Anti-God Component Compliance**: `TournamentControls.vue` dropped from 475 lines to 392 lines (< 400 lines threshold); `EventHubDropdown.vue` is 298 lines (< 300 lines). Complete test suite: **143 tests passing across 22 test files (100% green)**.
- **Tournament Shot Clock & Referee Operations Documentation**:
  - Documented complete WPA/BCA 30s/60s rules, +30s extension banking, procedural Web Audio API synthesis (zero MP3 dependencies), and tactile referee hotkeys (`[Space]`, `[R]`, `[B]`, `[E]`).
  - Created Obsidian Vault knowledge base note: [`Tournament Shot Clock Rules & Referee Operations.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/04%20-%20Billiards%20&%20Pool%20League%20Operations/Tournament%20Shot%20Clock%20Rules%20&%20Referee%20Operations.md).
  - Created visual feature walkthrough: [`2026-10-23-tournament-shot-clock-referee-operations.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/2026-10-23-tournament-shot-clock-referee-operations.md) with production screenshot [`39_tournament_shot_clock_referee_modal.png`](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/39_tournament_shot_clock_referee_modal.png).
- **Official League Fee Schedule & Cash Operating Ledger (`src/packages/champs-league/`)**:
  - **Official Fee Schedule Implementation**:
    - **Regular Player League Start Fee**: $35.00 one-time fee per regular player (21 starters across 7 teams = **$735.00**).
    - **Substitute First-Play Fee**: $10.00 one-time fee first time a sub shoots (not $35) (9 subs across Weeks 1–7 = **$90.00**).
    - **Total Registration Fees**: **$825.00** ($735 regulars + $90 subs).
    - **Weekly Player Match Fee**: $5.00 / player / match night ($15.00 / 3-player team).
    - **Weekly Team Table Fee**: $5.00 / team / match night ($35.00 / week across division).
    - **Weekly Team Match Envelope**: **$20.00 total** ($15 player dues + $5 team table fee).
    - **Weekly Match Dues Total (Weeks 1–7)**: 7 teams x $140.00 = **$980.00** ($735 player dues + $245 venue table fees).
    - **Total Cash on Hand (Weeks 1–7)**: **$1,805.00** ($825 start fees + $980 match envelopes).
    - **Net Division Prize Pot**: **$1,560.00** ($1,805 total - $245 venue table fees retained).
    - **Week 7 Balance Owed**: **$0.00** across all 7 teams (faithfully matches physical document Image 2).
    - **Week 8 (Tonight) Dues**: Each team owes **$20.00** ($140.00 total) to be collected tonight in cash envelopes.
  - **Dual Entry Modes with Quick Presets**:
    - **By Team**: Quick cash envelope presets (`$20 Match Envelope`, `$35 Player Start`, `$10 Sub 1st Play`, custom amount), week selector, and cash note shortcuts (`$20 Bill (Exact)`, `Two $10 Bills`, `Behind Bar Box`, `Handed to TD`).
    - **By Individual Player**: Team selector, roster member dropdown (including substitutes), fee category selection (`$5 Night Fee`, `$35 Start Fee`, `$10 Sub Fee`, `$20 Team`), and cash note shortcuts.
  - **Strict Cash Handling**: Channels for `💵 Cash in Hand` (handed to TD/Secretary) and `✉️ Cash Envelope` (lockbox/bar drop).
  - **Division Accounts Ledger & Audit Trail**: Real-time balance calculations, one-click `+ Pay` shortcuts, and permanent chronological audit log with voiding protection.
  - **Anti-God Component Decomposition**: All files strictly under 500 lines (`types.ts`: 356 lines, `champsDuesStore.ts`: 375 lines, `ChampsDuesManagerTab.vue`: 391 lines, `ChampsDuesEntryForm.vue`: 440 lines, `ChampsDuesHistoryTable.vue`: 225 lines).
  - Added unit test suite `champsDuesStore.test.ts` (5/5 tests passing). Complete test suite: **143 tests passing across 22 test files (100% green)**.
- **Tournament Financial & Payout Ledger**:
  - Engineered prize purse distribution curves (Top 2, Top 4, Top 8, Top 16) with bill rounding ($1, $5, $10) and exact breakage resolution.
  - Implemented late-night chop agreements: 50/50 Equal and Position-Weighted Double Elimination Chops.
  - Built 3-tab modal (`PayoutLedgerModal.vue`, `PayoutOverviewTab.vue`, `PayoutSetupTab.vue`, `PayoutChopTab.vue`).
- **Calcutta Player Auctioneer Block & Ledger**:
  - Live interactive auction block (`CalcuttaAuctionModal.vue`, `BiddingArena.vue`) with bid steppers (+$5 to +$100).
  - Implemented standard cue-sports 50% player buy-back equity rule and automatic buyer payout splits.
- **Venue Advertising & Hyper-Local Sponsorship Suite**:
  - Built Master Demo Features Toggle in header (`[ ✨ Demo ON ]` / `[ Ads ]`) and overflow menu.
  - Built Sponsor & Ad Asset Manager (`SponsorManagerModal.vue`) with offline Base64 logo uploads and preset icons.
  - Integrated 4K Bar TV signage displays (`TvSponsorCard.vue`, `TvSponsorTicker.vue`) and mobile player promo cards (`PlayerSponsorBanner.vue`).
- **Champ's 8-Ball League Addon Package & Season Suite (`src/packages/champs-league/`)**:
  - Engineered 3-player, 4-round round-robin matrix scoring engine with handicap difference calculation, 10-point scale, and badges (ERO, 8OB, 10-0 Skunk).
  - Built seasonal standings, dues tracker ($140/team standard, $980 division pot), and team win rates for all 7 real-world division teams.
  - Implemented 10 seasonal superlatives & awards cabinet: Shooter of the Week, Top Gun MVP, The Sniper (PPG), The Feat King, Golden Break (8-on-Break), Skunk Hunter Club, Super-Sub of the Year, Pure Iron Trio, Heavy Lifter, Loyal Grinder, and Iron Man Club.
  - **14-Week Schedule & Adjustable Table Matrix**:
    - Dynamic venue table capacity steppers (**3 Tables**, **4 Tables**, **5 Tables** with auto-rebalancing).
    - **Strict BYE Rule**: Teams on BYE do NOT get assigned a table (`tableNumber: null`).
    - Inline interactive table picker on every match card with conflict auditing (`⚠️ Conflict on Table X`).
  - Strict compliance with Anti-God Component Rule (< 500 lines threshold across all 6 sub-components).
- **Commercial & Outreach Documentation**:
  - Created `Fast-Cash Monetization Playbook.md` (TDaaS, Turnkey Kits, 7-Day Fast-Cash Sprint).
  - Created `Venue Advertising & Local Sponsorship Architecture.md` (Pricing, 50/50 venue splits, offline storage).
  - Created `Incumbent Tournament Director Outreach & Partnership Playbook.md` (6 scripts including 6-10 player dive bars).
  - Added visual walkthroughs with 11 production screenshots.
  - Test suite grew from 65 to **120 tests across 17 test files (100% green)**.

## What's Next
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

## Known Issues
- None. (Zero open regressions; all 120 unit tests pass; `npx tsc --noEmit` passes with 0 errors).

## Hot Files
- [src/components/sponsor/SponsorManagerModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/sponsor/SponsorManagerModal.vue) - Sponsor asset input interface and demo toggle
- [src/stores/sponsorStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/sponsorStore.ts) - Sponsor state and rotation engine
- [src/components/display/BarTvDisplay.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue) - 4K overhead Bar TV kiosk
- [src/components/player/PlayerPortalView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue) - Mobile player portal
- [src/stores/payoutStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/payoutStore.ts) - Financial payout ledger SSOT
- [src/stores/calcuttaStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/calcuttaStore.ts) - Calcutta auction block store
- [docs/vault/05 - Sales & Outreach/Incumbent Tournament Director Outreach & Partnership Playbook.md](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/Incumbent%20Tournament%20Director%20Outreach%20&%20Partnership%20Playbook.md) - Outreach scripts and partnership models
