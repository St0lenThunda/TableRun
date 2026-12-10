# League Night Two-Phone Sync & Season Data Update (`v0.23.1`)

**Date**: 2026-12-10
**Status**: Completed ✅

## Summary
Updated League Night schedule and seven-team season statistics, and fixed two-phone lineup synchronization on `champs-billiards-8ball`.

## Changes
- **League Schedule**: Updated Week 10 (`W10-T2`) and Week 13 (`W13-T1`) matchups in `champsScheduleEngine.ts` and `champsLeagueSuite.e2e.test.ts`.
- **Season Stats**: Updated all seven team rosters, player stats, top shooters, and league awards in `champsSeasonEngine.ts` and unit tests.
- **Monotonic Side Timestamps**: Added `nextSideTimestamp` and `stampSideTimestamp` in `champsSyncEngine.ts` so `homeSideUpdatedAt` and `awaySideUpdatedAt` advance past remote timestamps even with phone clock skew.
- **Dual-Captain Approval Timestamps**: Updated `approveLineup` (`useChampsLineupProposals.ts`) and `approveRoundChange` (`useChampsRoundLineups.ts`) to stamp side timestamps when approved changes take effect.
- **Regression Coverage**: Added a two-phone lineup sync test in `useChampsSession.test.ts` covering clock skew and approved lineup proposals.

## Implementation Details
1. Phones in `#league` converge onto `champs-billiards-8ball` via `ensureLeagueSyncConnected`.
2. Local lineup edits stamp `homeSideUpdatedAt` or `awaySideUpdatedAt` monotonically using `Math.max(Date.now(), (currentTs || 0) + 1)`.
3. `mergeServerLeagueSheet` on the server and `mergeTwoSheetsBySide` on the client merge Home and Away sides independently by timestamp so neither captain overwrites the other.
4. `isApplyingRemoteUpdate` prevents echo broadcasts while applying incoming snapshots.

## Files
- `src/packages/champs-league/engine/champsSyncEngine.ts` - Monotonic side timestamp helpers (`nextSideTimestamp`, `stampSideTimestamp`).
- `src/packages/champs-league/composables/useChampsLineupProposals.ts` - Stamp side timestamp on approved lineup proposals.
- `src/packages/champs-league/composables/useChampsRoundLineups.ts` - Stamp side timestamps on approved round lineup adjustments.
- `src/packages/champs-league/stores/champsScoresheetStore.ts` - Use monotonic `updatedAt` and side timestamps.
- `src/packages/champs-league/engine/champsCaptainsEngine.ts` - Use `nextSideTimestamp` for captain claims and handovers.
- `src/packages/champs-league/components/ChampsLineupBuilder.vue` - Use `stampSideTimestamp` on slot swaps and status toggles.
- `src/packages/champs-league/composables/useChampsSession.ts` - Use `stampSideTimestamp` when releasing captaincy.
- `src/packages/champs-league/engine/champsScheduleEngine.ts` - Updated Week 10 and Week 13 fixtures.
- `src/packages/champs-league/engine/champsSeasonEngine.ts` - Updated seven-team season statistics.
- `src/packages/champs-league/composables/__tests__/useChampsSession.test.ts` - Two-phone lineup sync regression test.

## Verification
- `npx vue-tsc -b`: Passed with 0 errors.
- `npm run test:fast`: Passed `111` test files (`1,423` tests) in `2.47s`.
