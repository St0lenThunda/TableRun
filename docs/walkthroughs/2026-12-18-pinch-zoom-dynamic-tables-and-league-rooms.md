# Bracket Pinch-Zoom, Dynamic Table Controls & Multi-Venue League Rooms

**Date**: 2026-12-18  
**Status**: Completed ✅  

## Summary
Added mobile pinch-zoom and pan controls for large brackets, mid-competition table add/remove with auto-assign coordination for both brackets and leagues, a multi-venue `#league` room channel picker, and a printable 6-page commercial sales packet (`v0.25.0`).

## Changes
- **Bracket Pinch-Zoom & Pan (`ADR-028`)**: Added pointer-based pinch-zoom (`0.4x`–`2.0x`), single-finger pan, floating `BracketZoomControls.vue`, and transform-aware `useBracketConnectors.ts` SVG path scaling.
- **Bracket Mid-Tournament Table Controls (`ADR-029`)**: Updated `tableStore.ts` (`addTable`, `addNextTable`, `removeTable`) and `TableAssignmentDock.vue` (`+ Add Table` and per-table remove buttons) so adding a table auto-assigns queued `READY` matches and removing a table releases/re-assigns displaced `IN_MATCH` games. Fixed `bracketStore.ts` `submitMatchScore` to merge `result.tournamentUpdated` into `activeTournament`.
- **League Night `3`–`8` Table Stepper (`ADR-029`)**: Added `addLeagueTable()` and `removeLeagueTable()` in `useChampsMultiTable.ts`, rebalancing displaced `liveSheets` onto active tables when capacity shrinks, and updated `ChampsMultiTableLiveBar.vue` from `[3, 4, 5]` pills to a `3`–`8` stepper.
- **Multi-Venue League Room Picker (`ADR-030`)**: Added `getLeagueChannelId`, `setLeagueChannelId`, and `ChampsChannelPickerModal.vue` so multiple venues or simultaneous league events at one venue stay isolated from `champs-billiards-8ball`.
- **Printable Commercial Sales Packet**: Built `docs/sales/TableRun_Sales_Packet.html` with 6 high-contrast Letter pages, 2x screenshots, and a `31×31` QR code.

## Files
- `src/composables/usePinchZoom.ts` — Pointer-event pinch/pan viewport controller
- `src/components/bracket/BracketZoomControls.vue` — Poolside zoom `-` / `%` / `+` buttons
- `src/composables/useBracketConnectors.ts` — Scale-normalized SVG bracket connector geometry
- `src/stores/tableStore.ts` — `addNextTable`, `addTable` auto-assign/prompt, `removeTable` match release & re-assign
- `src/stores/bracketStore.ts` — Merge `result.tournamentUpdated` on final match completion
- `src/components/bracket/TableAssignmentDock.vue` — `+ Add Table` and per-table remove controls
- `src/packages/champs-league/composables/useChampsMultiTable.ts` — `addLeagueTable`, `removeLeagueTable`, and displaced sheet rebalancing
- `src/packages/champs-league/components/ChampsMultiTableLiveBar.vue` — `3`–`8` table capacity stepper
- `src/services/syncChannel.ts` — `getLeagueChannelId`, `setLeagueChannelId`, and league room secret resolution
- `src/packages/champs-league/components/ChampsChannelPickerModal.vue` — Multi-venue room switcher & invite link modal
- `tests/e2e/doubleElim14TableExpansion.test.ts` — 14-player Double Elimination `3 -> 4` table expansion & `GF-RESET` e2e test
- `docs/sales/TableRun_Sales_Packet.html` — Printable 6-page sales packet

## Verification
- `npx vue-tsc -b && npx tsc --noEmit`: 0 errors.
- `npm run test:fast -- --reporter=dot`: 116 test files, 1,435 tests passed.
- Recorded live Chrome walkthrough (`recording.mp4` / `recording_2.mp4`) replicating the 14-player 3-to-4 table expansion.
