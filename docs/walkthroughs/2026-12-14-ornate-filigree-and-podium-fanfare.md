# End-of-Tournament Podium, Victory Card & Filigree Theme (`v0.24.0`–`v0.24.1`)

**Date**: 2026-12-14
**Status**: Completed ✅

## Summary
Upgraded the end-of-tournament celebration visuals with a 2 · 1 · 3 cylindrical metallic winners podium, a centered `1080×1080` square Victory Card PNG poster, and a reusable flowery gold filigree border (`OrnateFiligreeFrame.vue`) with `ornate` and `subtle` variants.

## Changes
- **2 · 1 · 3 Cylindrical Podium**: Updated `TvChampionSpotlight.vue` (`#display`) and `victorySummary.ts` (`renderVictoryCardPng`) to render glossy black cylinders with gold (`1` + laurel wreath), silver (`2`), and bronze (`3`) top discs.
- **Centered `1080×1080` Square Poster**: Updated `renderVictoryCardPng` to `1080×1080` with a vector 8/9/10-ball emblem, scoreline/purse pills, and a minimal double-hairline inner border.
- **Flowery Filigree Theme (`OrnateFiligreeFrame.vue`)**:
  - `ornate` variant: Full five-petal floral corner blooms, curling vines, and top/bottom floral vine crests on `TvChampionSpotlight.vue` and `VictoryCardPreviewModal.vue`.
  - `subtle` variant: Smaller, translucent corner florals and thin gold/cyan hairline borders applied to `PayoutLedgerModal.vue` (Pot Manager) and `ChampsLeagueModal.vue` (Champ's 8-Ball League).
- **Clean Framing**: Removed underlying rounded borders and divider lines in `VictoryCardPreviewModal.vue`, `PayoutLedgerModal.vue`, and `ChampsLeagueModal.vue` so only the filigree frame shows with safe padding.

## Files
- `src/components/common/OrnateFiligreeFrame.vue` - Reusable `ornate` and `subtle` floral gold filigree border overlay.
- `src/components/display/TvChampionSpotlight.vue` & `tvChampionSpotlight.css` - Bar TV podium spotlight with `ornate` filigree frame.
- `src/components/payout/VictoryCardPreviewModal.vue` - Centered `1080×1080` poster preview modal with `ornate` frame.
- `src/engine/payout/victorySummary.ts` - `1080×1080` PNG Canvas renderer with 2 · 1 · 3 cylindrical podium and minimal inner hairline border.
- `src/components/payout/PayoutLedgerModal.vue` - Pot Manager with `subtle` filigree theme.
- `src/packages/champs-league/components/ChampsLeagueModal.vue` & `champsLeagueModal.css` - Champ's League Modal with `subtle` filigree theme.

## Verification
- `npx vue-tsc -b && npx tsc --noEmit`: Passed with 0 errors.
- `npm run test:fast`: Passed `113` test files (`1,426` tests) in `2.75s`.
