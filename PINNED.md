# 📌 Pinned Context

> Last pinned: 2026-10-21T00:50:00-04:00  
> Session: Implemented Real-Time Cross-Device Sync (SSE + BroadcastChannel) and Page Refresh Persistence (Dexie DB restore). 52/52 tests pass. All files strictly < 500 lines.

## What Was Done
- **Page Refresh Persistence & Storage Restore**:
  - Implemented `loadActiveTournament()` in [bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts): on boot or page refresh, checks Dexie IndexedDB for an existing tournament and restores the active tournament model, round matches, player roster, and creator device token without wiping or resetting state.
  - Updated [App.vue](file:///Users/thunda/Desktop/Development/TableRun/src/App.vue) mount lifecycle: first attempts local Dexie restore, then checks network sync state, and only falls back to initializing a default demo tournament if zero tournaments exist.
- **Real-Time Cross-Device & Cross-Tab Synchronization**:
  - Built unified [syncService.ts](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts) (294 lines):
    - Uses native `BroadcastChannel('tablerun_sync')` for instantaneous 0ms cross-tab and cross-window sync on the director device.
    - Uses native `EventSource` (Server-Sent Events) to stream updates live to mobile phone viewers, tablets, and Bar TVs connected over Wi-Fi / local network.
    - Subscribes cleanly to Pinia stores (`bracketStore` and `tableStore`) with a 60ms debounce to automatically broadcast any director edits (scores, table assignments, reset).
    - Caches remote updates directly into viewer Dexie storage so mobile viewers also survive page reloads.
  - Added lightweight `tableRunSyncPlugin()` in [vite.config.ts](file:///Users/thunda/Desktop/Development/TableRun/vite.config.ts) handling `/api/sync/stream` (SSE), `/api/sync/state` (initial fetch), and `/api/sync/publish` (relay).
- **Rounds Segmentation Extraction**:
  - Extracted round categorization logic into [rounds.ts](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/rounds.ts) (94 lines), reducing `bracketStore.ts` to **491 lines** (< 500 lines).
- **Mobile Viewer Read-Only Mode & Race Status**:
  - Guarded mobile viewer mode ([PlayerHeader.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerHeader.vue) and [PlayerPortalView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue)): mobile players/spectators view real-time tournament standings, prominent `Race to X` badges, live rack scores, leading player indicators, table calls, and on-deck queues with **zero** score edit, table drag, or reset ability.
  - Replaced the unrestricted Director switch in the mobile header with a locked `Viewer Mode` pill and a glassmorphic PIN unlock modal requiring the 4-digit Creator PIN (`8888`) to elevate permissions.
  - Bracket cards ([MatchCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MatchCard.vue)), table docks ([TableAssignmentDock.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableAssignmentDock.vue)), and quick-view trays ([TableQuickView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue)) strictly guard drag handles, match-click scorekeepers, and inline rack steppers behind `bracketStore.canEditMatches`.
- **Creator-Only Reset Capabilities & Cross-Device Security**:
  - Enhanced [Tournament](file:///Users/thunda/Desktop/Development/TableRun/src/types/bracket.ts) model with unique `creatorToken` and `creatorPin` (default: `'8888'`).
  - Store security gates in [bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts): `isCurrentDeviceCreator` verifies the device's local creator token against the active tournament; `claimCreatorWithPin(pin)` allows elevated claim; and `resetTournament(pinOrToken?)` strictly blocks reset attempts if the device is not the creator or lacks the matching PIN.
  - Created glassmorphic [ResetTournamentModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ResetTournamentModal.vue) (367 lines): displays verified creator status shield and destructive reset button for the tournament director, while rendering an authentication lock prompt requiring the Creator PIN for unauthorized devices.
  - Integrated with [TournamentControls.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) and [DirectorOverflowMenu.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue).
- **Real-Time Live Scoring & Rack Autosave**:
  - Implemented `updateMatchLiveScore(allMatches, matchId, score1, score2)` in [progression.ts](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/progression.ts), persisting rack increments live to Dexie IndexedDB and transitioning matches from `READY` to `IN_PROGRESS` without prematurely advancing or concluding.
  - Added `updateLiveScore` action in [bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts) acting as the single source of truth across Bracket tree, Bar TV signage, and mobile player portals.
  - Enhanced [ScoreModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ScoreModal.vue) with a pulsing green `Live Rack Autosaved` indicator, separate `Keep In Progress & Close` action, and safe `Finalize Match & Advance` validation preventing ties.
  - Added 1-tap mini inline rack steppers (`+` / `-`) directly inside [TableQuickView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue) so tournament directors can increment live scores with 1 tap from the table allocation dock.
- **Shot Clock & Match Elapsed Timer (BCA/WPA Specs)**:
  - Created [useShotClock.ts](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useShotClock.ts) composable with 30s shot clock, 60s break reset, +30s extensions bank, active shooter toggling, and match elapsed stopwatch.
  - Implemented Web Audio API sound synthesizer ([audioSynthesizer.ts](file:///Users/thunda/Desktop/Development/TableRun/src/utils/audioSynthesizer.ts)) for 10s/5s warning beeps, sports horn buzzers, extension chimes, and tactile clicks without external audio files.
  - Built broadcast circular SVG widget ([ShotClockWidget.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockWidget.vue)) with hotkeys (`Space`, `R`, `B`, `E`), glowing progress ring, and modal wrapper ([ShotClockModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockModal.vue)) at `z-index: 10000`.
- **Bar TV Signage & Fullscreen Kiosk View (`#display`)**:
  - Created [displayStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/displayStore.ts) with Fullscreen API support and automatic `#display` hash routing.
  - Built [BarTvDisplay.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue) broadcast overhead view with real-time digital clock, tournament meta header, and champion celebration banner.
  - Designed [TvTableCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvTableCard.vue) high-contrast table cards readable from 30ft away with glowing table badges, live rack scores, Fargo/APA ratings, and match status.
- **Player Phone QR Code & Mobile Portal (#player)**:
  - Created high-contrast QR code generator modal ([QrShareModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue) & [QrCodeFrame.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrCodeFrame.vue)) powered by `qrcode`.
  - Added 1-click **Copy Link**, **Download Placard Image**, and Wi-Fi IP configuration helper for local bar network connections.
- **Quality Gates & Standards**:
  - **52 / 52 Unit Tests Passing** (`npm test` via Vitest across 8 test suites, including dedicated tests for sync service and storage restore).
  - **Type Safety**: `npx vue-tsc -b` passes with **0 errors**.
  - **Zero God Components**: All source files strictly **< 500 lines** (max: `bracketStore.ts` 491 lines, `TournamentControls.vue` 472 lines, `PlayerPortalView.vue` 463 lines, `MatchCard.vue` 449 lines).

## What's Next
- [ ] [P3] Calcutta Auction Ledger: Player bidding ledger, house deduction %, live prize pool calculation, and winning bidder payout tracking.
- [ ] [P3] Printable Bracket & Clipboards: High-contrast 1-page print stylesheet / SVG export for physical paper clipboards.
- [ ] [P3] Audio Ambiance & Sound FX: Pool cue strikes, ball pocketing clicks, and tournament champion fanfare via Web Audio.

## Known Issues
- None. (Zero open regressions; all unit tests pass).

## Hot Files
- [pwaStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/pwaStore.ts) - Single source of truth for network connectivity and PWA lifecycle
- [PwaStatusBanner.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/PwaStatusBanner.vue) - Real-time floating offline indicator & update notification
- [DirectorOverflowMenu.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue) - Overflow director actions with offline simulator & install action
- [TournamentControls.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) - 52px Master Director Bar
- [TableAssignmentDock.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableAssignmentDock.vue) - Floating table shelf and drop zone container
- [tableStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts) - Venue table state, quick view, and table relocation actions
