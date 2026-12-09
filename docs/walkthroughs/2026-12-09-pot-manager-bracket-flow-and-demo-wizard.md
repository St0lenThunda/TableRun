# Pot Manager, Bracket Progression & Demo Wizard Overhaul (`v0.23.0`)

**Date**: 2026-12-09  
**Status**: Completed ✅

## Summary
Streamlined tournament setup, bracket progression, table scheduling, and prize pool management for live pool hall operations.

## Changes
- **Tournament Wizard & Demo Toggle**:
  - Added a `Demo: ON / OFF` toggle button inside Step 2 (`PlayerRosterTab.vue`).
  - Started `playerList` empty when Demo Mode is `OFF` (`TournamentSetupModal.vue`), and gated the `8 / 16 / 30` quick presets behind `sponsorStore.isDemoMode` (highlighting `8 Names (Default)`).
- **Pot Manager (formerly Tournament Financial Ledger)**:
  - Renamed UI references across `PayoutLedgerModal.vue`, `DirectorOverflowMenu.vue`, and `EventHubDropdown.vue` to **Pot Manager**.
  - Added a 2-column Director Admin Fee (`Percent (%)` and `Dollars ($)`) synced with `summary.adminFeeDeductions` in `PayoutSetupTab.vue`.
  - Added `TOP_3` and `TOP_5` payout curves and filtered visible curve options dynamically by `summary.playerCount` in a non-crowded 2-row grid.
  - Enabled `POSITION_WEIGHTED` chop for `2+` surviving players (`62% / 38%` for 2 finalists; `2x` Winners / `1x` Losers weighting for `3+`), excluding eliminated players from `chopEligiblePlayers`.
  - Added a `Payouts` button below `Winners Finals` once the pre-final Winners round begins, populated `ledger-table` with provisional surviving players before finals finish, auto-opened Pot Manager when the final match completes, and marked the tournament `COMPLETED` once all split payments are indicated.
- **Bracket Progression, Table Queue & Readability**:
  - Filtered `ScoreModal` `Edit Players` dropdowns (`getEligibleSlotPlayers`) to surviving players in the active bracket lane without table duplicates.
  - Enabled clicking `PENDING` matches, auto-opening `Edit Players` for missing slots, finalizing `BYE` matches (`recordMatchScore` + `assignMatchParticipantSlot`), and repairing missing downstream slots on load (`syncCompletedFeeders`).
  - Updated `filterReadyQueue` to alternate `LOSERS` and `WINNERS` matches (`LOSERS` first).
  - Raised `.bracket-connectors-overlay` to `z-index: 3` for dual-lane SVG connectors and set `.bracket-lane.is-dimmed` to `opacity: 1` for poolside legibility.

## Implementation Details
- All bracket eligibility, feeder repair, queue interleaving, and provisional payout math live in pure TypeScript engine modules (`src/engine/bracket/progression.ts`, `src/engine/bracket/rounds.ts`, `src/engine/payout/payoutCalculator.ts`).
- Vue components subscribe to Pinia getters and emit user actions without embedding domain math.

## Files
- `src/components/setup/PlayerRosterTab.vue`, `src/components/setup/TournamentSetupModal.vue` — Demo toggle, empty default roster, and gated presets
- `src/engine/bracket/progression.ts`, `src/engine/bracket/rounds.ts` — Slot eligibility, BYE finalization, feeder sync, and alternating queue
- `src/components/bracket/ScoreModal.vue`, `src/components/bracket/MatchCard.vue`, `src/components/bracket/RoundColumn.vue`, `src/components/bracket/BracketConnectors.vue`, `src/components/bracket/DualBracketLanes.vue`, `src/components/bracket/BracketTree.vue` — Bracket UI & connector fixes
- `src/types/payout.ts`, `src/engine/payout/payoutCalculator.ts`, `src/stores/payoutStore.ts`, `src/stores/bracketStore.ts`, `src/components/payout/` — Pot Manager, `TOP_3`/`TOP_5` curves, provisional tiers, and chop completion

## Verification
- `npx vue-tsc -b`: Passed (`0` errors).
- `npm run test:fast`: `111` test files, `1,422` tests passed in `2.31s`.
