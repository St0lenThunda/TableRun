# Bar TV `#display` League Night Mode

**Date**: 2026-12-10
**Status**: Completed ✅

## Summary
Documented how `#display` renders and synchronizes the multi-table League Night scoreboard on provisioned overhead Bar TV sticks.

## Changes
- Documented `#display` route, `?feed=league` query/hash overrides, and `effectiveTvFeed` resolution.
- Documented automatic feed switching from `syncService.ts` and TV pairing fallback in `BarTvDisplay.vue`.
- Documented multi-table card resolution (`activeSheet`, `liveSheets`, and scheduled roster fallback) in `TvLeagueScoreboard.vue`.
- Documented TV remote keyboard/D-pad controls (`D`, `A`, `L`, `P`, `T`, `Space`).

## Implementation Details
1. `initDisplayRoute` in `src/stores/displayStore.ts` activates `isTvMode` on `#display` and parses `?feed=league`.
2. `handleIncomingMessage` in `src/services/syncService.ts` switches `tvDisplayFeed` from `AUTO` to `LEAGUE` when `champsSheet` arrives without an active tournament.
3. `BarTvDisplay.vue` gates unprovisioned browsers via `StickGuardOverlay.vue`, displays `TvPairingScreen` until paired or synced, and mounts `TvLeagueScoreboard.vue` when `effectiveTvFeed === 'LEAGUE'`.
4. `TvLeagueScoreboard.vue` resolves the active week, builds one card per scheduled non-BYE fixture from `activeSheet` / `liveSheets` / `autoPopulateMatchSheet`, and highlights the active rack plus on-deck matchups.

## Files
- `src/stores/displayStore.ts` - `#display` hash routing, `?feed=league` parsing, and `effectiveTvFeed` state.
- `src/components/display/BarTvDisplay.vue` - TV signage shell, pairing flow, D-pad shortcuts, and `LEAGUE` feed switch.
- `src/components/display/TvLeagueScoreboard.vue` - Multi-table League Night scoreboard cards and active rack resolution.
- `src/services/syncService.ts` - Automatic `LEAGUE` feed switching on incoming `champsSheet` snapshots.

## Verification
- Verified against `displayStore.ts`, `BarTvDisplay.vue`, `TvLeagueScoreboard.vue`, and `syncService.ts` at commit `1a900e3`.
