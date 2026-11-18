# Champ's 8-Ball League v0.19.0 — Field Sync, Roster/Date Setup & 1-Sided Scorebook

**Date**: 2026-11-16  
**Status**: Completed ✅

## Summary
Hardened the Champ's 8-Ball League (`#league`) workflow for real-world multi-phone pool hall match nights, resolving in-person testing gaps around team/date selection, roster/sub classification, dual-captain mobile synchronization, and historical/cross-team scorebook editing.

## Changes
- **Multi-Phone Co-Captain Sync**: Unified league clients onto the shared `champs-billiards-8ball` channel with active 1.5s HTTP delta polling alongside SSE, synchronous revision bumping, and side-aware Home/Away CRDT merges so separate phones never overwrite each other's lineups or captaincy claims.
- **Opponent Captain Login Alerts**: Added a high-priority global toast (`z-index: 10000`) and live `🛡️ Captain` status badges on Home/Away pills when the opposing captain logs in.
- **Match Date / Week Picker & Dynamic 14-Week Anchor**: Added Step 1B Match Date selection after choosing a team in `ChampsTeamGrid.vue`, and anchored `ChampsSeasonScheduleTab.vue` to the closest match date or prior week via `getInitialScheduleStartDate()`.
- **Team Name Normalization & `Roster | Bench | Sub` Toggles**: Normalized team spellings (`"Newby's"`, `"Triple Ds"`, `"Giants Legends"`), prioritized core starters (`totalGamesPlayed > 4`), defaulted setup views to the `Roster` tab, and added `≥ 44×44px` 3-way `Roster | Bench | Sub` toggle pills.
- **1-Sided Scorebook Editor & Historical Propagation**: Added automatic opponent rack inference (`< 10 → 10`, `10 → 0`), batch `Auto-Fill Opp`, an `Edit Sheet` unlock toggle for past/other-team scoresheets, and Dexie `liveSheets` hydration.

## Implementation Details
- **Side-Aware Merge**: `homeSideUpdatedAt` and `awaySideUpdatedAt` allow `mergeLeagueSnapshotOnServer()` and `mergeTwoSheetsBySide()` to preserve independent Home and Away edits concurrently.
- **Canonical Cache Guard**: `upsertCanonicalHistoricalSheet()` updates only existing Week 1–9 canonical keys so live Week 10–14 fixtures are never misclassified as read-only archives during `switchActiveFixture()`.

## Files
- `server/syncCore.ts` — Server-side league snapshot merge (`mergeLeagueSnapshotOnServer`)
- `src/services/syncChannel.ts` & `src/services/syncService.ts` — Shared `#league` channel and 1.5s delta polling
- `src/packages/champs-league/engine/champsRosterPopulationEngine.ts` — Team key normalization, core starter selection, and Roster/Bench/Sub status helpers
- `src/packages/champs-league/engine/champsScheduleCalendarEngine.ts` — `getInitialScheduleStartDate()`
- `src/packages/champs-league/engine/champsLeagueEngine.ts` — `inferOpponentRackScore()` and `autoCompleteOpponentScores()`
- `src/packages/champs-league/engine/champsHistoricalSheetsEngine.ts` — `upsertCanonicalHistoricalSheet()`
- `src/packages/champs-league/composables/useChampsMultiTable.ts` & `useChampsSession.ts` — Side-aware merges, login alerts, and date-aware population
- `src/packages/champs-league/components/ChampsTeamGrid.vue`, `ChampsLineupBuilder.vue`, `ChampsViewModeBanner.vue`, `ChampsQuickScoreDrawer.vue` — UI controls and unlocked editing

## Verification
- `npx vue-tsc -b`: PASS (0 errors)
- `npm run test:fast --silent -- --reporter=dot --silent`: PASS (`111` test files, `1394` tests passed in `2.64s`)
