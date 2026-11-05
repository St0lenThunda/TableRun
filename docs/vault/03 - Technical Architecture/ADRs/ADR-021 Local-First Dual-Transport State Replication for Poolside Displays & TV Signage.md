# ADR-021: Local-First Dual-Transport State Replication for Poolside Displays & TV Signage 🎱⚡

> **Status**: Accepted  
> **Date**: 2026-11-05  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Designing and verifying real-time, zero-socket-cost state replication for poolside mobile scoring devices, bar TV signage kiosks, and spectator portals under fluctuating pool hall network conditions, along with an ephemeral development testing and zero-trace purge protocol.

---

## 1. Context & Operational Constraints

TableRun operates in physical environments (pool halls, sports bars, basement pool rooms) characterized by:
1. **Flaky Network Connectivity**: Pool rooms frequently suffer from spotty Wi-Fi coverage, RF interference from neon beer signs, and congested cellular modems.
2. **Zero Dedicated Socket Infrastructure**: To keep venue operational costs at \$0 and prevent fragile persistent socket server maintenance, TableRun runs entirely as a static PWA hosted on serverless edge CDNs (Netlify).
3. **Multi-Screen Poolside Topology**:
   - **Director / Captain Devices**: Handheld smartphones or tablets recording rack scores, line-up changes, and dues in real time.
   - **Overhead TV Signage Kiosks ([`#display`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue))**: 4K TV screens mounted above bars and arena tables displaying dynamic live scores, upcoming matchups, and sponsor loops.
   - **Mobile Player Portals ([`#player`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue))**: Read-only web views opened by competitors on their phones via QR codes.
4. **Developer & QA Velocity**: Testing multi-device synchronization during development must not require spinning up expensive cloud clusters or manually editing browser databases. Developers need a way to test multi-screen sync side-by-side on one machine and wipe all test state cleanly with zero residual development clutter.

---

## 2. Decision & Architecture: The Dual-Transport Model

TableRun adopts a **Local-First Dual-Transport State Replication Engine**:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│              ADR-021: LOCAL-FIRST DUAL-TRANSPORT REPLICATION                │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│ 1. 0ms LOCAL TAB     │ 2. EDGE DELTA RELAY  │ 3. ZERO-TRACE PURGE PROTOCOL  │
│    REPLICATION       │    (HTTP/Blobs + SSE)│    (devPurge & In-App Reset)  │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ • BroadcastChannel   │ • @netlify/blobs     │ • Surgical & total reset      │
│ • Same-machine sync  │ • Adaptive polling   │ • IndexedDB + LocalStorage    │
│ • No network traffic │ • 128-bit channel ID │ • Glassmorphic ConfirmModal   │
│ • Sub-millisecond    │ • Bearer auth tokens │ • window.__tablerun_purge()   │
└──────────────────────┴──────────────────────┴───────────────────────────────┘
```

### 2.1. Transport Tier 1: Local `BroadcastChannel` (0ms Same-Device Replication)
When multiple browser windows or tabs share the same origin on the same machine (e.g. Captain Window at `/#league` side-by-side with Bar TV Display at `/#display`):
- Transmissions use the browser native `BroadcastChannel('tablerun_sync_<channelId>')`.
- **Latency**: Sub-millisecond (0ms).
- **Network Overhead**: 0 bytes sent over Wi-Fi or cellular networks.
- Enables lightning-fast local testing without internet connectivity or dev server proxy dependencies.

### 2.2. Transport Tier 2: Serverless Edge Delta Relay (`@netlify/blobs` & SSE)
For physical cross-device communication across different hardware devices (Director phone → Bar TV stick):
1. **Publisher**: Upon scoring or bracket mutation, Pinia stores notify [`syncService.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts), which debounces mutations (60ms) and executes an authenticated `POST /api/sync/publish` with a 256-bit Bearer token.
2. **Persistence**: The serverless edge stores the tournament snapshot in Netlify Blobs indexed by channel ID.
3. **Subscriber**:
   - In local development / LAN environments: A lightweight Server-Sent Events (SSE) push stream broadcasts deltas immediately.
   - In serverless cloud production: Display kiosks and spectator phones poll `GET /api/sync/state?channel=<id>&since=<ts>` using battery-aware adaptive intervals (1.5s when active, tapering to 5s during idle periods).

### 2.3. Fixture-Scoped Channel Isolation (ADR-020 Synergy)
To prevent simultaneous table matchups from stomping on each other in Champ's 8-Ball League:
- Payloads carry `fixtureId` and `tableNumber`.
- Listening kiosks and captain devices filter incoming messages to update only the corresponding active table or matrix row, preserving simultaneous 3-table independence.

### 2.4. Echo-Loop Prevention & Re-Entrancy Guards
To avoid infinite broadcast loops:
- Every client generates a cryptographically random `senderId` (`client_${timestamp}_${hex}`).
- Clients immediately drop any payload where `payload.senderId === this.clientId`.
- A re-entrancy mutex (`isApplyingRemoteUpdate = true`) suppresses reactive store subscribers during inbound snapshot ingestion.

---

## 3. Developer Testing & Zero-Trace Purge Protocol

To test multi-display synchronization during development without cloud deployment and without leaving dirty state:

### 3.1. Local Multi-Window Split Testing
Developers launch two browser windows side-by-side:
- **Director Window**: `http://localhost:5173/?channel=dev-test-1#league`
- **Signage Window**: `http://localhost:5173/?channel=dev-test-1&feed=league#display`

Because both windows share the `dev-test-1` channel parameter, scoring a rack or updating a lineup in the Director window updates the TV signage scoreboard in real time via `BroadcastChannel`.

### 3.2. Ephemeral Isolation (Incognito / Guest Profile)
Running the test session in a Private/Incognito window ensures all IndexedDB databases and localStorage keys are automatically incinerated when the browser window closes, leaving zero disk artifacts.

### 3.3. In-App 1-Click Dev Data Purge (`src/utils/devPurge.ts`)
For persistent development windows where test data has accumulated:
1. **UI Button**: Tapping `[🗑️ Purge Dev Data]` in the TV Diagnostics modal (`TvDiagnosticModal.vue`) or Owner Security suite (`OwnerSecurityTab.vue`) triggers a custom glassmorphic [`ConfirmModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/ConfirmModal.vue).
2. **Clean Wipe**: The engine clears all 8 Dexie.js IndexedDB tables (`tournaments`, `matches`, `players`, `billiardTables`, `venues`, `hardwareDevices`, `ownerFinancials`, `leagueMatchSheets`), cleans `localStorage` and `sessionStorage`, and reboots the application to factory zero-state.
3. **Console 1-Liner**: Developers can also run `window.__tablerun_purge()` directly in the DevTools console.

---

## 4. Consequences & Trade-offs

### Positive
- **100% Offline Resilience**: Displays and scorecards continue working seamlessly even if venue Wi-Fi completely dies.
- **\$0 Infrastructure Cost**: Eliminates WebSocket server maintenance, stateful containers, and socket connection connection dropouts.
- **Fast Developer Iteration**: Zero-latency local testing via `BroadcastChannel` with 1-click test fixture purge.

### Negative / Trade-offs
- **Edge Latency in Cloud Production**: Cloud polling at 1.5s intervals is marginally slower than persistent WebSockets (~50ms), but completely imperceptible for poolside billiards where rack scores change once every 3–8 minutes.
- **Bandwidth Consumption**: Periodic polling requires lightweight HTTP headers, mitigated by conditional 304 / `{ modified: false }` responses when tournament state has not changed.

---

## 5. Architectural Invariants
1. **Local SSOT**: IndexedDB via Dexie is always the source of truth; remote sync merges defensively.
2. **No Native Dialogs**: All purge and reset actions must use custom glassmorphic modals (`ConfirmModal.vue`), strictly avoiding `window.confirm()`.
3. **Touch Ergonomics**: All purge buttons must adhere to the 44 × 44px minimum touch target size.
