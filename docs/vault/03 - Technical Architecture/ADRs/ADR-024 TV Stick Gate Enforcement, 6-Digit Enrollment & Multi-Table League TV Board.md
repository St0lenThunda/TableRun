# ADR-024: TV Stick Gate Enforcement, 6-Digit Enrollment & Multi-Table League TV Board

**Date**: 2026-12-10  
**Status**: Accepted  
**Related**: ADR-008, ADR-012, ADR-015, ADR-020  

## Context
Venue TV sticks (`#tv`) need strict entitlement gating so unauthorized browsers cannot impersonate provisioned hardware, while legitimate bar TVs must pair smoothly using a remote control or 6-digit pairing code. Additionally, during League Night with 3–5 active tables, overhead TVs must show all live table scoreboards simultaneously rather than only one fixture.

## Decision
1. **TV Stick Gate & 6-Digit Enrollment**: Enforce stick entitlement verification before displaying live venue feeds, supporting 6-digit pairing enrollment (`pair-request` / `pair-claim` / `pair-status`) and persistent backoff on invalid stick codes.
2. **Multi-Table League TV Board**: Extend `TvLeagueScoreboard.vue` and `BarTvDisplay.vue` to subscribe to `liveChampsSheets` and render multi-table league progress automatically when `tvDisplayFeed` is `AUTO` or `LEAGUE`.

## Rationale
- 6-digit enrollment works on TV browsers (such as TV Bro) with only a D-pad remote.
- Rendering `liveChampsSheets` on the TV gives players across all 3–5 league tables instant visibility of standings and rack progress.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **6-digit pairing + `liveChampsSheets` TV board** (Chosen) | D-pad friendly; zero-config multi-table display | Requires periodic polling/SSE for live sheet updates | Low |
| **Single-table TV lock** | Simpler layout | Forces venues to buy one stick per table or miss other matches | Medium |

## Consequences
- **Positive**: Protects venue stick licensing while delivering a unified multi-table League Night scoreboard.
- **Negative**: Increases TV layout density when 5 tables run concurrently.

## Impact
- `src/components/display/TvLeagueScoreboard.vue`
- `src/components/display/BarTvDisplay.vue`
- `src/composables/useTvPairing.ts`
- `server/stickCore.ts`
