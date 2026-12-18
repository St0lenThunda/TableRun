# ADR-030: Multi-Venue League Room Channel Picker & Simultaneous Event Isolation

**Date**: 2026-12-18  
**Status**: Accepted  
**Related**: ADR-006, ADR-021, ADR-022  

## Context
Tournament mode generates a unique random cue-sports channel slug per browser (`~4.2` million combinations), isolating separate bars automatically. However, `#league` mode previously defaulted every venue without a `?channel=` query parameter to `CHAMPS_LEAGUE_DEFAULT_CHANNEL` (`champs-billiards-8ball`) using a single shared write secret, causing multiple bars or simultaneous league events to overwrite the same Netlify Blob.

## Decision
1. **Saved Venue League Room (`src/services/syncChannel.ts`)**: Added `getLeagueChannelId()` and `setLeagueChannelId(rawChannelId)` backed by `tablerun_league_channel_id` in `localStorage` and synchronized with the `?channel=` URL query parameter.
2. **Co-Captain Write Access on Custom Rooms (`getChannelSecret`)**: Granted `CHAMPS_LEAGUE_SHARED_SECRET` for `CHAMPS_LEAGUE_DEFAULT_CHANNEL`, the saved league room ID, and any active `#league` session channel so co-captains on separate phones can write to their venue's custom room without manual PIN exchange.
3. **Poolside Room Picker UI (`ChampsChannelPickerModal.vue`, `ChampsLeagueModal.vue`)**: Added a `Room` button and modal allowing directors or captains to enter a custom slug (`8–64` chars), generate a random room slug (`generateRandomChannelSlug()`), reset to the shared default, or copy a `?channel=<slug>#league` invite link, immediately calling `reconnectSyncChannel()`.

## Rationale
- Preserves zero-config co-captain convergence for single-venue nights while enabling unlimited isolated rooms for multiple venues or simultaneous league divisions at one venue.
- Note: Because a single browser's local Dexie `leagueMatchSheets` store indexes sheets by fixture ID (`W10-T1`), simultaneous league events at the same venue should be run on separate devices or browser profiles.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Per-venue room channel picker + `?channel=` URL** (Chosen) | Zero login; co-captains share one invite link; isolates Netlify Blobs | Simultaneous events on one PC need separate browser profiles | Low |
| **Server-side multi-tenant league accounts** | Full DB namespace per account | Adds auth friction and breaks offline-first zero-signup setup | High |

## Consequences
- **Positive**: Any number of pool halls—or two simultaneous divisions in one hall—can run `#league` concurrently without colliding on `champs-billiards-8ball`.
- **Negative**: Captains joining a custom room must open the shared `?channel=<slug>#league` link or select the matching slug in the `Room` picker.

## Impact
- `src/services/syncChannel.ts`
- `src/services/__tests__/syncChannel.test.ts`
- `src/packages/champs-league/components/ChampsChannelPickerModal.vue`
- `src/packages/champs-league/components/ChampsLeagueModal.vue`
- `tests/e2e/m3ChallengerLineCountsAndContracts.test.ts`
