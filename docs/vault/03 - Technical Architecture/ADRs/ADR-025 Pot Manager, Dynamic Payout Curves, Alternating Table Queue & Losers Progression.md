# ADR-025: Pot Manager, Dynamic Payout Curves, Alternating Table Queue & Losers Progression

**Date**: 2026-12-10  
**Status**: Accepted  
**Related**: ADR-004, ADR-010, ADR-018  

## Context
Poolside directors reported four operational friction points in tournament play:
1. Financial terminology ("Tournament Financial Ledger") felt overly formal, admin fees were not shown in dollars alongside percentages, and position-weighted payout curves needed player-count-aware presets (Top 2 / Top 3 / Top 5) plus automatic end-of-tournament or chop completion.
2. The Tournament Wizard defaulted to demo presets instead of starting clean with an explicit Demo Mode toggle.
3. Assigning tables strictly in Winners-first order starved the Losers bracket, which plays more rounds and takes longer.
4. Double-elimination brackets needed smoother BYE finalization, feeder sync, non-dimmed bracket lanes, and visible dual-lane connecting lines.

## Decision
1. **Pot Manager & Payout Automation**: Rename the financial UI to **Pot Manager**, show the director admin fee in dollars beside the percentage in a two-column field group, adapt payout curve options (`Top 2`, `Top 3`, `Top 5`) to player count, pre-fill competitor rows from active bracket players, and auto-open/complete on final match finish or confirmed pot chop.
2. **Explicit Demo Mode in Wizard**: Start the Tournament Wizard player list empty by default and gate 8/16/30 quick presets behind a Demo Mode toggle.
3. **Alternating Table Queue**: Alternate automatic table assignment between Losers and Winners bracket matches so Losers matches do not fall behind.
4. **Bracket Progression & Visual Clarity**: Fix BYE finalization and feeder propagation so Losers winners advance cleanly to meet the Winners bracket competitor, render dual-lane SVG connectors, and remove lane dimming during highlight mode.

## Rationale
- Alternating table assignment prevents late-night Losers bracket bottlenecks.
- Hiding demo presets unless Demo Mode is enabled avoids accidental test rosters in live bar tournaments.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Alternating queue + Pot Manager + Demo toggle** (Chosen) | Balances bracket pace; clean live UX; clear payouts | Slightly more complex queue sorting in `tableStore` | Low |
| **Winners-first strict queue** | Simpler sorting | Causes 1+ hour delays waiting for Losers finals | Low |

## Consequences
- **Positive**: Faster tournament completion, clearer payout visibility, and fewer accidental demo starts.
- **Negative**: Directors expecting strict Winners-first table priority will see Losers matches interleaved.

## Impact
- `src/engine/progression.ts`
- `src/stores/tableStore.ts`
- `src/components/bracket/`
- `src/components/ledger/` (Pot Manager components)
- `src/components/tournament/TournamentWizard.vue`
