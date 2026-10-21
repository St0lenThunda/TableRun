# Auto-Assign Default, 30-Player Demo & Help/Support

**Date**: 2026-10-21
**Status**: Completed ✅

## Summary
Directors no longer have to press "Auto" to keep tables busy. Tables fill when a tournament starts and refill the instant a match ends. Also added a 30-player demo and a Help/Support modal that emails diagnostics.

## Changes
- Auto-assign ON by default (persisted toggle in the ⋮ menu).
- Freed tables immediately receive the next READY match (Winners and Losers).
- 30-player Double Elim preset; 32-player demo roster; 8/16/30 quick-load chips.
- Help & Support modal → `antonio.moses79+tablerunsupport@gmail.com` with auto-attached tournament telemetry.

## Implementation Details
- `tableStore.ts` already had a watcher that releases tables when a match is COMPLETED/BYE. It now sets a `releasedAny` flag and calls `autoAssignReadyMatches()` afterwards.
- A second watcher on `activeTournament.id` fills tables when a new/restored tournament appears.
- Guards: `autoAssignEnabled`, `bracketStore.canEditMatches` (viewers never mutate), and an `isAutoAssigning` re-entrancy flag (assignments mutate matches and re-trigger the watcher).
- Manually unassigning a match does **not** re-trigger auto-assign (only releases from finished matches do).
- `readyQueue` is in bracket order (Winners → Losers → Finals), so both brackets are served.

## Files
- `src/stores/tableStore.ts` - auto-assign setting + watchers
- `src/components/bracket/DirectorOverflowMenu.vue` - ON/OFF toggle, 30-player preset
- `src/engine/bracket/demoPlayers.ts` - 32-player roster, `DEFAULT_30_DEMO_PLAYERS`
- `src/components/setup/PlayerRosterTab.vue` - 8/16/30 name chips
- `src/stores/helpStore.ts`, `src/components/common/HelpSupportModal.vue`, `TournamentDiagnosticsCard.vue` - support flow

## Verification
- 62 Vitest tests pass (incl. new: default-ON, winners+losers refill, 30-player bracket with 2 BYEs).
- `vue-tsc -b` clean; `npm run build` OK.
