# Real-Time Cross-Device Synchronization Architecture

This document provides a comprehensive technical breakdown of the multi-tiered, local-first **Real-Time Cross-Device Synchronization** subsystem in **TableRun**, detailing its network topology, security model, delta polling engine, and retrospective architectural trade-offs.

---

## 1. Executive Summary & Operational Goals

In tournament cue sports, state changes (rack score increments, table re-assignments, bracket progressions) must propagate instantly across multiple physical displays:
1. **Director Console**: The laptop or tablet managing brackets and scoring.
2. **Bar TV Display Kiosks ([`#display`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue))**: Overhead venue screens cycling active matches, on-deck queues, and sponsors.
3. **Mobile Player Portals ([`#player`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue))**: Read-only web views opened by competitors on their smartphones via venue QR codes.

TableRun achieves synchronization across these devices without requiring costly dedicated socket server infrastructure:
- **3-Tier Hybrid Topology**: Combines native browser `BroadcastChannel` (0ms same-device), local LAN Server-Sent Events (SSE), and cloud Serverless Delta Polling (`@netlify/blobs`).
- **Local-First Resilience (Dexie.js / IndexedDB)**: Viewers cache incoming snapshots directly to local storage. If a player reloads their browser or walks into a cellular dead zone, tournament data remains instantly available.
- **Zero-Trust Security**: Multi-channel isolation (128-bit random tokens), trust-on-first-use write authorization (256-bit Bearer tokens), constant-time credential comparison, and brute-force lockout protections.
- **Automatic Credential Stripping**: Private administrative tokens (`creatorPin`, `creatorToken`) are severed before broadcasting public state to spectator devices.

---

## 2. End-to-End Pipeline & Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Director as Tournament Director
    participant DStore as Pinia Stores (Director)
    participant SyncSvc as syncService.ts
    participant BC as BroadcastChannel (Same Machine)
    participant Backend as Netlify /api/sync/* (@netlify/blobs)
    participant Viewer as Player Phone / Bar TV (#display)
    participant VStore as Pinia Stores (Viewer)
    participant VDb as Viewer IndexedDB (Dexie)

    Director->>DStore: Record match score / assign table
    DStore->>SyncSvc: $subscribe triggers debounced broadcast (60ms)
    
    par Same-Machine Tabs (Director + Pop-out Bar TV)
        SyncSvc->>BC: postMessage(payload) [0ms latency]
        BC->>VStore: handleIncomingMessage() -> Instant DOM Reactivity
    and Network / Cloud Broadcast
        SyncSvc->>Backend: POST /api/sync/publish (Authorization: Bearer <secret>)
        Note over Backend: Validate Bearer token & write to Netlify Blob
        
        alt SSE Active (Local LAN)
            Backend-->>Viewer: Push SSE stream event
        else Serverless Mode (Cloud Production)
            Viewer->>Backend: GET /api/sync/state?channel=<id>&since=<ts> (1.5s interval)
            Backend-->>Viewer: Return 200 { modified: true, snapshot: {...} }
        end
        
        Viewer->>SyncSvc: handleIncomingMessage(snapshot)
        SyncSvc->>VStore: applyRemoteSnapshot() & applyRemoteTables()
        SyncSvc->>VDb: Atomic cache write (matches, tables, players)
        VStore-->>Viewer: Reactive DOM updates table badges & bracket tree
    end
```

---

## 3. Core Subsystems & Underlying Code

### 3.1. Unified Sync Payload Model (`syncService.ts`)
Source: [`syncService.ts:L26-L43`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L26-L43)

All synchronization transports share a single, strongly-typed envelope:

```typescript
export interface SyncPayload {
  type: 'STATE_UPDATE' | 'RESET_TOURNAMENT' | 'PING';
  senderId: string;           // Unique client ID (e.g. "client_1729633000_a8f9d2")
  timestamp: string;          // ISO-8601 UTC timestamp
  channel?: string;           // Target venue channel ID
  tournamentId?: string;      // Active tournament identifier
  data?: {
    tournament: Tournament | null;
    matches: Match[];
    players: Player[];
    tables: BilliardTable[];
  };
  auth?: {
    creatorPin?: string;
    creatorToken?: string;
  };
}
```

### 3.2. Echo Loop Prevention & Cascade Guards
Source: [`syncService.ts:L45-L55, L166-L170`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L166-L170)

Because Pinia store mutations automatically trigger broadcasts via subscribers, unmanaged receivers would echo received updates back onto the network in an infinite loop. TableRun prevents this using two synchronized guards:

1. **Sender ID Verification**: Every browser tab generates a random `clientId`. Incoming messages where `payload.senderId === clientId` are immediately dropped.
2. **Re-entrancy Mutex (`isApplyingRemoteUpdate`)**: When a remote snapshot is being applied to local Pinia stores, the `isApplyingRemoteUpdate = true` flag mutes subscription triggers until Dexie writes and store mutations complete.

### 3.3. Battery-Aware Adaptive Delta Polling (`syncService.ts`)
Source: [`syncService.ts:L354-L422`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L354-L422)

To accommodate serverless hosts (like Netlify) where persistent socket connections terminate after short execution limits, TableRun implements **Adaptive Delta Polling**:
- **Foreground Polling (1500ms)**: When the user is actively viewing bracket or TV displays, it polls `/api/sync/state?since=<lastKnownTimestamp>`. If no changes occurred, the server returns `{ modified: false }` (a lightweight 30-byte JSON response).
- **Background Throttling (6000ms)**: Monitored via the Page Visibility API (`document.addEventListener('visibilitychange')`). When players lock their phones or switch apps, polling drops to 6-second intervals to preserve battery and mobile data.

### 3.4. Cryptographic Channel Identity & Zero-Trust Auth (`syncChannel.ts` & `syncCore.ts`)
Source: [`syncChannel.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts), [`syncCore.ts`](file:///Users/thunda/Desktop/Development/TableRun/server/syncCore.ts)

- **Channel Separation**: Each tournament director generates a 128-bit base64url random channel ID (`randomUrlSafe(16)`). Knowing the channel ID grants **read-only** viewer rights.
- **Trust-on-First-Use Write Secrets**: The first publish to a channel registers a 256-bit bearer secret (`randomUrlSafe(32)`). All subsequent writes (`POST /api/sync/publish`) must present this secret in the `Authorization: Bearer <secret>` header.
- **PIN Verification & Lockout**: Secondary devices claim write authorization via `POST /api/sync/claim`. The backend checks the PIN using salted SHA-256 and constant-time string equality (`timingSafeEqual`). After 5 consecutive failed attempts, the channel enters a 15-minute lockout window (`CLAIM_LOCKOUT_MS`), neutralizing brute-force dictionary attacks.
- **Public Model Sanitization**: [`toPublicTournament()`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts#L136) strips `creatorPin` and `creatorToken` from tournament snapshots and sets `creatorLocked: true` before transmitting data to viewers.

---

## 4. Retrospective Architectural "Why" & Alternatives Analysis

Why was synchronization architected as a **3-tier hybrid (BroadcastChannel + SSE + Adaptive Serverless Delta Polling)** rather than traditional real-time patterns? We evaluate the alternatives using the `/brainstorm` trade-off framework:

### Option 1: Persistent Dedicated WebSocket Server (Node / Socket.io / Pusher)
* **Concept**: Maintain a persistent stateful WebSocket daemon server on AWS/Heroku or pay for a managed third-party WebSocket service like Pusher or Ably.
* **Pros**: Sub-50ms push updates, bi-directional communication.
* **Cons**:
  * **High Operational & Hosting Cost**: Requires paying $15–$50/month for dedicated 24/7 server instances or per-message billing, violating TableRun's zero-overhead, static-deploy distribution model.
  * **Venue Network Hostility**: Corporate firewalls, guest Wi-Fi captive portals, and cellular carriers frequently terminate idle WebSocket connections.
  * **Complex Reconnection Logic**: Handling mobile sleep/wake cycles with WebSockets requires elaborate ping/pong heartbeats and backoff reconnect logic.
* **System Cost**: **High** (Expensive operational cost, stateful infrastructure, complex DevOps).

### Option 2: Pure Local-Only Peer-to-Peer WebRTC
* **Concept**: Connect the Director device directly to player phones over browser-to-browser WebRTC data channels via local QR code signaling.
* **Pros**: Zero backend server required; completely free to operate.
* **Cons**:
  * **Brittle Signaling**: Establishing WebRTC connections requires a complex SDP handshake and STUN/TURN traversal.
  * **Director Device Overload**: If 60 tournament players open their phones, the Director's phone or tablet must maintain 60 concurrent encrypted mesh connections, draining battery and crashing mobile Safari.
  * **NAT Isolation**: Many bar Wi-Fi networks enable "Client Isolation", strictly prohibiting devices on the same Wi-Fi from talking directly to each other.
* **System Cost**: **High** (High battery consumption, massive client connection limits, fails on isolated Wi-Fi).

### Option 3: 3-Tier Local-First Hybrid with Serverless Blobs (CHOSEN OPTION)
* **Concept**: Use zero-cost browser primitives where available (`BroadcastChannel` for same-device tabs), transparent Server-Sent Events (SSE) for local LAN development, and serverless delta polling (`@netlify/blobs` via Netlify Functions) for internet broadcasts.
* **Pros**:
  * **Zero Infrastructure Cost**: Deploys cleanly to Netlify's free tier with zero persistent servers to maintain.
  * **Universal Compatibility**: Standard HTTPS GET/POST requests pass through 100% of hotel/bar captive portals and mobile networks.
  * **Zero Latency on Same Machine**: Directors running multiple screens (e.g. Director console on Screen 1, Bar TV display on Screen 2) get immediate 0ms updates via `BroadcastChannel` with zero network overhead.
  * **Graceful Degradation**: If cloud access goes down, the entire application continues running locally in offline PWA mode.
* **Cons**:
  * Cross-device updates have a 1.5-second polling latency in serverless mode (imperceptible for tournament pool where games take minutes).
* **System Cost**: **Very Low** (Zero server maintenance, zero monthly hosting bill, minimal client battery impact).

### Why Option 3 Won
Option 3 was chosen because it aligns directly with TableRun's core philosophy: **zero-configuration, offline-resilient, commercial-grade software without recurring server bills**. By pairing native browser `BroadcastChannel` with Netlify's serverless blob persistence and IndexedDB caching, TableRun delivers enterprise-grade multi-screen synchronization that runs anywhere—from a remote dive bar without internet to a major pro tournament.

---

## 5. Edge Cases & Resilience Mechanisms

| Scenario | System Handling | Implementation Reference |
| :--- | :--- | :--- |
| **Complete Internet Loss (Offline PWA)** | `fetch('/api/sync/publish')` fails gracefully without throwing unhandled exceptions. All tournament operations continue running seamlessly against local IndexedDB (`Dexie.js`). | [`syncService.ts:L302-L305`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L302-L305) |
| **Viewer Page Reload** | Viewers persist received snapshots to their own local Dexie database. Upon browser refresh, the UI boots instantly from local cache while a background delta poll checks for newer scores. | [`syncService.ts:L211-L224`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L211-L224) |
| **Multi-Venue Channel Collisions** | Each director owns a random 128-bit base64url channel ID ([`syncChannel.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts#L29)). State is partitioned under `ch/<id>/snapshot`, completely preventing cross-venue data bleed. | [`syncCore.ts:L96`](file:///Users/thunda/Desktop/Development/TableRun/server/syncCore.ts#L96) |
| **Multi-Table Fixture Sync Collisions** | In Champ's League with 3 simultaneous table matchups (ADR-020), payloads carry `fixtureId` and `tableNumber`. Inbound updates update only that fixture's active sheet, preventing cross-table score overwrites. | [`champsLeagueStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts) |
| **PIN Brute-Force Protection** | The server checks claims using timing-safe string comparisons (`timingSafeEqual`) against a salted SHA-256 hash. If 5 incorrect guesses occur, the channel is locked for 15 minutes. | [`syncCore.ts:L78-L81, L134-L140`](file:///Users/thunda/Desktop/Development/TableRun/server/syncCore.ts#L78-L81) |
| **Rapid Score Entry Storms** | Local store subscriptions are debounced with a 60ms timer (`triggerDebouncedBroadcast`), coalescing rapid rack score adjustments into a single cohesive network dispatch. | [`syncService.ts:L153-L159`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts#L153-L159) |

---

## 6. Developer Testing & Zero-Trace Purge Protocol (ADR-021)

To safely test cross-device synchronization locally without leaving dirty records or polluting future tests:

1. **Multi-Window Side-by-Side Simulation**:
   - Window 1 (Captain / Director): `http://localhost:5173/?channel=dev-test-1#league`
   - Window 2 (Overhead 4K Signage): `http://localhost:5173/?channel=dev-test-1&feed=league#display`
   - Updates propagate via sub-millisecond `BroadcastChannel('tablerun_sync_dev-test-1')`.
2. **Zero-Trace Incognito Isolation**:
   - Testing inside a private/incognito window ensures all IndexedDB databases and localStorage keys are automatically deleted when the window closes.
3. **In-App "Purge Dev Data" Action**:
   - Available in the TV Diagnostics modal (`TvDiagnosticModal.vue`) under Local Storage Health and the Owner Security tab (`OwnerSecurityTab.vue`).
   - Executes [`purgeAllDevData()`](file:///Users/thunda/Desktop/Development/TableRun/src/utils/devPurge.ts) with custom glassmorphic confirmation, wiping all 8 Dexie.js tables, localStorage, and sessionStorage.
   - Also callable directly via browser console: `window.__tablerun_purge()`.

