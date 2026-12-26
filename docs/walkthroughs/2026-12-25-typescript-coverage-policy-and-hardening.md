# TypeScript Coverage Policy & Engine Branch Hardening

**Date**: 2026-12-25  
**Status**: Completed ✅

## Summary
Scoped Vitest `v8` coverage to TypeScript logic (`src/**/*.ts`, `server/**/*.ts`) in `vitest.config.ts`, raised automated thresholds (`lines: 90`, `functions: 90`, `statements: 88`, `branches: 76`), and added targeted unit/branch test suites across engines, stores, composables, services, utilities, and server sync handlers.

## Changes
- **Coverage Policy (`vitest.config.ts` + `ADR-033`)**: Scoped coverage to `src/**/*.ts` and `server/**/*.ts` and enforced `90%` line/function thresholds.
- **Engine & Server Branch Hardening**: Added branch tests for `victorySummary.ts` (Canvas 2D PNG + Web Share), `progression.ts` (BYE resolution, slot swap/assign guards, `recordMatchScore` errors), `venueEnvironment.ts`, `simulationRegistry.ts`, and `server/syncCore.ts` (non-atomic fallback storage, malformed payload/claim/rollback guards).
- **Stores, Composables, Services & Utils**: Added unit coverage for `shotClockStore.ts`, `displayStore.ts`, `calcuttaStore.ts`, `sponsorStore.ts`, `bracketStore.ts`, `ownerStore.ts`, `tableStore.ts`, `stickService.ts`, `syncChannel.ts`, `syncService.ts`, `audioSynthesizer.ts`, `errorReporter.ts`, `fullBackup.ts`, `useStickyStuckObserver.ts`, `useOwnerStickSync.ts`, `useBracketConnectors.ts`, `usePinchZoom.ts`, `useTvPairing.ts`, `useQrTargetUrl.ts`, `useTvDiagnostics.ts`, `useShotClock.ts`, `useChampsRoundLineups.ts`, `useChampsCaptains.ts`, and `champsLeagueStore.ts`.

## Files
- `vitest.config.ts` - Scoped `coverage.include` to TypeScript modules and enforced `90%` line/function thresholds
- `docs/vault/03 - Technical Architecture/ADRs/ADR-033 TypeScript-Scoped Test Coverage Policy & Pure Engine Branch Hardening.md` - Architectural decision record for the coverage policy
- `server/__tests__/syncCoreBranches.test.ts` - Server sync input validation and non-atomic fallback branch tests
- `src/engine/bracket/__tests__/progressionExtra.test.ts` - Bracket progression BYE and guard branch tests

## Verification
- `npm run lint -- --quiet`: 0 errors
- `npx vue-tsc -b` & `npx tsc --noEmit`: 0 errors
- `npm run test:coverage -- --reporter=dot`: 141 test files / 1,497 tests passing above all thresholds
