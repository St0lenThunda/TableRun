# ADR-029: Mid-Competition Dynamic Table Addition & Removal with Auto-Assign Coordination

**Date**: 2026-12-18  
**Status**: Accepted  
**Related**: ADR-004, ADR-020, ADR-025  

## Context
Pool halls frequently open extra tables mid-tournament as casual play clears out, or close tables due to cloth/ball issues. Previously, `TableAssignmentDock.vue` lacked live add/remove controls, `addTable` did not trigger `autoAssignReadyMatches()`, `useChampsMultiTable.ts` only exposed fixed `[3, 4, 5]` pills without rebalancing displaced `liveSheets`, and `bracketStore.submitMatchScore` did not merge `result.tournamentUpdated` back into `activeTournament`.

## Decision
1. **Bracket Live Table Pool (`src/stores/tableStore.ts`, `src/components/bracket/TableAssignmentDock.vue`)**:
   - Added `addNextTable(size)` for 1-tap sequential table creation (`+ Add Table`, `>= 44×44px`).
   - Updated `addTable` to run `autoAssignReadyMatches()` when `autoAssignEnabled` is on, or `openPrompt(newTable.id)` when off.
   - Updated `removeTable` to call `unassignTable(tableId)` if occupied, clear Quick View if focused on that table, and re-assign the displaced match to another open table when `autoAssignEnabled` is on.
2. **League Night Venue Stepper & Rebalancing (`src/packages/champs-league/composables/useChampsMultiTable.ts`, `ChampsMultiTableLiveBar.vue`)**:
   - Replaced fixed `[3, 4, 5]` pills with a `3`–`8` `- / count / +` stepper (`>= 44×44px`).
   - Added `addLeagueTable()` and `removeLeagueTable()` exposed via `champsFixtureStore.ts` and `champsLeagueStore.ts`.
   - Updated `setVenueTableCount` to rebalance any `liveSheets` or `activeSheet` on `tableNumber > validCount` onto active tables (`((t - 1) % validCount) + 1`) via `reassignFixtureTable`.
3. **Tournament Completion State Merge (`src/stores/bracketStore.ts`)**:
   - Merged `result.tournamentUpdated` into `activeTournament.value` inside `submitMatchScore` so `status: 'COMPLETED'`, `championId`, and `runnerUpId` update immediately on `GF-1` / `GF-RESET` / Single Elimination finals.

## Rationale
- Coordinating table mutations directly with `autoAssignReadyMatches()` and `reassignFixtureTable()` eliminates orphaned matches when venue capacity changes mid-event.
- Verified end-to-end via `tests/e2e/doubleElim14TableExpansion.test.ts` (14-player Double Elimination starting on 3 tables, expanding to 4 tables midway, and finishing via `GF-RESET`).

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **In-store coordination on add/remove + modulo sheet rebalancing** (Chosen) | Zero extra modal steps; preserves offline SSOT and auto-assign invariants | Displaced matches move automatically when `autoAssignEnabled` is on | Low |
| **Lock table count once competition starts** | Simpler state machine | Unusable in real pool halls where tables open and close all night | High |

## Consequences
- **Positive**: Directors can scale from 3 to 4+ tables mid-tournament or drop broken tables without losing queued or active matches.
- **Negative**: Removing a table in League Night re-keys `fixtureId` (`W10-T4` -> `W10-T1`) for displaced `liveSheets`.

## Impact
- `src/stores/tableStore.ts`
- `src/stores/bracketStore.ts`
- `src/components/bracket/TableAssignmentDock.vue`
- `src/packages/champs-league/composables/useChampsMultiTable.ts`
- `src/packages/champs-league/stores/champsFixtureStore.ts`
- `src/packages/champs-league/stores/champsLeagueStore.ts`
- `src/packages/champs-league/components/ChampsMultiTableLiveBar.vue`
- `src/stores/__tests__/tableStore.test.ts`
- `src/packages/champs-league/stores/__tests__/champsLeagueStore.test.ts`
- `tests/e2e/doubleElim14TableExpansion.test.ts`
