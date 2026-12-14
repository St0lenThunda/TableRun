# ADR-027: End-of-Tournament Champion Spotlight, Shareable Victory Card & Chop Sync

**Date**: 2026-12-12  
**Status**: Accepted  
**Related**: ADR-012, ADR-021, ADR-024, ADR-025  

## Context
When a tournament ends—either by playing `GF-1` or through a Late-Night Pot Chop in Pot Manager—players and spectators expect a clear celebratory finish on overhead Bar TVs (`#display`) and a shareable result on mobile (`#player`, `#bracket`). Previously, `SyncPayload.data` did not replicate `chopAgreement` or `netPrizePurse` to viewer devices, and completed brackets remained visually indistinguishable from in-progress tables.

## Decision
1. **Pure Victory Summary & 1080×1080 Square PNG Engine (`src/engine/payout/victorySummary.ts`)**: Compute a unified `TournamentVictorySummary` for both outright winners (`1st / 2nd / 3rd`) and chop co-champions (`CO-CHAMPIONS • POT SPLIT`), and render a centered `1080×1080` square poster PNG on HTML5 Canvas featuring a vector 8/9/10-ball emblem, a 2 · 1 · 3 glossy black and metallic cylindrical podium, and a minimal double-hairline inner border.
2. **Touch-Aware Share vs Desktop Download**: Trigger `navigator.share` only on touch/mobile devices so desktop browsers immediately download the PNG without hanging on native share sheets.
3. **Cross-Device Chop Replication (`syncService.ts`, `payoutStore.ts`)**: Include `chopAgreement` and `netPrizePurse` in `SyncPayload.data` and apply incoming chop state via `applyRemoteChopAgreement`.
4. **Bar TV Champion Spotlight & Flowery Filigree Theme (`TvChampionSpotlight.vue`, `OrnateFiligreeFrame.vue`)**: Automatically display a full-screen celebration takeover with the 2 · 1 · 3 cylindrical podium on `#display` when `effectiveTvFeed === 'TOURNAMENT'` and `victorySummary.isCompleted`, framed by `OrnateFiligreeFrame` (`variant="ornate"` on Victory Spotlight and `VictoryCardPreviewModal.vue`; `variant="subtle"` on `PayoutLedgerModal.vue` and `ChampsLeagueModal.vue`).

## Rationale
- Celebratory endings leverage the Peak-End Rule and turn every bar tournament win or chop into shareable local marketing.
- Syncing `chopAgreement` guarantees `#display` and `#player` show exact split amounts (`Mic $125 • Bud $75`) without manual refreshes.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Client-side Canvas PNG + TV Spotlight + `chopAgreement` sync** (Chosen) | Works 100% offline; zero server rendering cost; supports chops and finals | Visual polish depends on browser Canvas font rendering | Low |
| **Server-side OG image / Puppeteer service** | Pixel-identical server fonts | Breaks offline-first PWA invariant; adds serverless compute/cold starts | High |

## Consequences
- **Positive**: Immediate visual payoff on `#display`, one-tap social sharing on mobile, and clean PNG downloads on desktop.
- **Negative**: Visual styling of the spotlight and Canvas card is maintained in two places (`tvChampionSpotlight.css` and `victorySummary.ts`).

## Impact
- `src/engine/payout/victorySummary.ts`
- `src/components/common/OrnateFiligreeFrame.vue`
- `src/stores/payoutStore.ts`
- `src/services/syncService.ts`
- `src/components/display/TvChampionSpotlight.vue`
- `src/components/display/BarTvDisplay.vue`
- `src/components/payout/VictoryCardButton.vue`
- `src/components/payout/VictoryCardPreviewModal.vue`
- `src/components/payout/PayoutLedgerModal.vue`
- `src/packages/champs-league/components/ChampsLeagueModal.vue`
- `src/components/player/PlayerPortalView.vue`
