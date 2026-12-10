# ADR-022: League Night Two-Phone Side-Timestamp Sync & Lineup Convergence

**Date**: 2026-12-10  
**Status**: Accepted  
**Related**: ADR-011, ADR-020, ADR-021  

## Context
During League Night (`#league`), two captains often use separate phones at the same table. Both phones must edit their own team's captaincy and starting lineup at the same time without overwriting the opponent's changes. Pool halls often have weak Wi-Fi, and Netlify Functions are stateless without persistent WebSocket rooms.

Previously, two gaps broke lineup propagation between phones:
1. Approved lineup proposals (`approveLineup`, `approveRoundChange`) updated player slots without updating `homeSideUpdatedAt` or `awaySideUpdatedAt`, causing remote phones with equal or higher `revision` to drop the update.
2. Side timestamps used raw `Date.now()`, so a phone with a slower system clock could not advance past a timestamp set by a faster-clocked phone.

## Decision
1. **Shared League Channel Convergence**: Opening `#league` automatically connects both phones to `champs-billiards-8ball` over SSE plus 1.5s HTTP delta polling (`ensureLeagueSyncConnected`).
2. **Independent Per-Side Merge**: Both `mergeServerLeagueSheet` (server) and `mergeTwoSheetsBySide` (client) merge Home (`homeCaptain`, `homeTeam`, `homeCaptainSignature`, `homeSideUpdatedAt`) and Away (`awayCaptain`, `awayTeam`, `awayCaptainSignature`, `awaySideUpdatedAt`) independently.
3. **Monotonic Side & Sheet Timestamps**: All captaincy and lineup mutations (including dual-captain approvals) stamp side timestamps using `Math.max(Date.now(), (currentTs || 0) + 1)` via `nextSideTimestamp` and `stampSideTimestamp`.

## Rationale
- Comparing per-side timestamps lets Home and Away captains work in parallel without locking each other out.
- Monotonic timestamps eliminate clock-skew regressions when two phones have drifted system clocks.
- Using stateless HTTP delta polling and SSE works on Netlify Functions and local Vite relay without stateful WebSocket servers.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Per-side monotonic timestamp merge + HTTP/SSE** (Chosen) | Zero pairing steps; works on serverless; tolerates clock skew | Last-writer-wins within the same team side; 1.5s poll delay if SSE drops | Low |
| **WebSocket CRDT (e.g. Yjs)** | Conflict-free concurrent edits even on the same side | Requires persistent WebSocket server; incompatible with stateless Netlify Functions | High |
| **Single-writer lock** | Zero merge conflicts | Blocks second captain from claiming or setting lineup | Low |

## Consequences
- **Positive**: Both captains can claim seats, set starters, and approve mid-match swaps across two phones reliably, even with drifted clocks.
- **Negative**: Two phones editing the exact same team side simultaneously follow last-writer-wins by monotonic side timestamp.

## Impact
- `src/packages/champs-league/engine/champsSyncEngine.ts`
- `src/packages/champs-league/composables/useChampsLineupProposals.ts`
- `src/packages/champs-league/composables/useChampsRoundLineups.ts`
- `src/packages/champs-league/stores/champsScoresheetStore.ts`
- `src/packages/champs-league/engine/champsCaptainsEngine.ts`
- `src/packages/champs-league/components/ChampsLineupBuilder.vue`
- `src/packages/champs-league/composables/useChampsSession.ts`
- `server/syncCore.ts`
