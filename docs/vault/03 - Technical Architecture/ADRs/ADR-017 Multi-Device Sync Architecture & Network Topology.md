# ADR-017: Multi-Device Sync Architecture & Network Topology

**Date**: 2026-12-24  
**Status**: Accepted (`PINNED.md` `[P0]`)  
**Related**: ADR-006, ADR-008, ADR-015, ADR-021, ADR-022, ADR-030  

## Context
TableRun operates across heterogeneous venue environments: modern sports bars with fiber Wi-Fi, basement dive bars with zero cellular signal, and multi-phone league nights where two captains score simultaneously. A single cloud-only WebSocket architecture fails whenever Wi-Fi drops, while a strictly local architecture cannot synchronize co-captain phones or untethered Bar TV sticks.

## Decision
Adopt a **3-Layer Offline-First Sync Topology** anchored by local Dexie.js IndexedDB as the Single Source of Truth (SSOT):

1. **Layer 1 — Cloud Relay (`Netlify Blobs` + SSE / HTTP Polling)**:
   - `src/services/syncService.ts` and `netlify/functions/sync.ts` replicate room state keyed by channel slug (`channel` query param or `tablerun_channel_id` / `tablerun_league_channel_id`).
   - Uses Server-Sent Events (`/api/sync/stream`) for low-latency push plus periodic HTTP polling (`/api/sync/state`) with exponential backoff on disconnect.
   - Enforces per-channel bearer write secrets (`getChannelSecret`) and trust-on-first-use (TOFU) registration (`storage.update()`).
2. **Layer 2 — In-Browser / Local Tab Bus (`BroadcastChannel('tablerun_sync')`)**:
   - Instant zero-network synchronization across multiple browser tabs/windows on the same device (e.g., `#bracket` in tab 1 and `#display` on an extended HDMI TV in tab 2).
3. **Layer 3 — Direct Physical HDMI / Autonomous Local LAN (`TableRun-Local`)**:
   - When venue internet fails completely, directors keep scoring 100% offline in Dexie IndexedDB and mirror or extend `#display` directly over HDMI (or `TableRun-Local` travel router).

### Failover & Convergence Heuristics
- **Never Overwrite Unsynced Local Mutations**: Incoming remote snapshots (`applyRemoteState`, `syncRemoteSheet`) merge defensively using per-side timestamps (`homeUpdatedAt` / `awayUpdatedAt`, `ADR-022`) and stale-check guards (`isRemoteSheetStale`).
- **Automatic Reconnect**: When connectivity returns, `syncService.ts` flushes local state to the active channel without requiring a page reload.

## Rationale
- Guarantees zero tournament downtime regardless of bar Wi-Fi stability.
- Eliminates dedicated WebSocket/Redis infrastructure costs by running statelessly on Netlify Functions + strongly consistent Netlify Blobs.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **3-Layer Local SSOT + Netlify Blobs SSE/HTTP + HDMI** (Chosen) | 100% offline-resilient; zero server ops; works across tabs and phones | Slight polling/SSE reconnect delay after extended Wi-Fi drops | Low |
| **Dedicated WebSocket Server (Socket.io / Redis)** | Sub-50ms bidirectional push | Requires always-on server; breaks offline-first if cloud drops | High |
| **WebRTC Peer-to-Peer Mesh** | Direct phone-to-TV without cloud | Blocked by bar Wi-Fi client isolation and strict NATs | Medium |

## Consequences
- **Positive**: Tournaments and leagues never freeze when venue internet drops, and reconnected devices converge cleanly.
- **Negative**: Separate devices in completely air-gapped zero-Wi-Fi basements require Direct HDMI or an Ethernet-bridged `TableRun-Local` router to share live TV updates.

## Impact
- `src/services/syncService.ts`
- `src/services/syncChannel.ts`
- `src/services/syncCore.ts`
- `netlify/functions/sync.ts`
- `src/db.ts`
