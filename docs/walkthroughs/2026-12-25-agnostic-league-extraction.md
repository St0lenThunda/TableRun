# Agnostic League Extraction & Multi-Venue Isolation (`v0.28.0`)

**Date**: 2026-12-25  
**Status**: Completed ✅

## Summary
Extracted hardcoded Champ's 8-Ball league assumptions into a plug-and-play `LeagueRuleKit` registry, a generic `useLeagueStore` coordinator, channel-namespaced Dexie storage, generalized server co-captain sync rooms, and a 3-step zero-friction **New League Wizard** (`#league-setup`). Multiple venues can now run different league formats concurrently with zero data cross-talk.

## Changes
- **Phase 1 (`src/leagues/`)**: Added `LeagueRuleKit`, `GenericLeagueConfig`, and `LeaguePresetBundle` contracts, 4 built-in rule kits (`champs-8ball-10pt`, `bca-8ball-standard`, `apa-8ball-points`, `custom-league`), `LeagueRegistry`, and `CHAMPS_NORTH_PRESET`.
- **Phase 2 (`src/stores/leagueStore.ts`)**: Created the generic `useLeagueStore` Pinia coordinator and inverted core imports (`App.vue`, `BarTvDisplay.vue`, `TvLeagueScoreboard.vue`, `EventHubDropdown.vue`, `DirectorOverflowMenu.vue`, `MobileNavDrawer.vue`, `LandingHero.vue`, `LandingPageView.vue`, `useTvPairing.ts`, `useTvShowcase.ts`, `useLiveVenueSwarm.ts`, `syncService.ts`) while keeping `useChampsLeagueStore` as a backward-compatible facade.
- **Phase 3 (Channel Isolation)**: Added `getNamespacedSheetKey` and `sheetBelongsToChannel` (`src/leagues/storageKey.ts`), namespaced `db.leagueMatchSheets` reads/writes by `${channelId}:${fixtureId}`, and generalized `server/syncCore.ts` (`ChannelAuth.isLeagueRoom`) so any custom league room slug supports co-captain merges and 20-revision audit history while blocking tournament hijacks.
- **Phase 4 (`#league-setup` Wizard)**: Built `LeagueSetupModal.vue` (< 400 lines, `>= 44×44px` hit targets), wired `#league-setup` in `App.vue` and `EventHubDropdown.vue`, and added cross-kit E2E isolation tests.

## Implementation Details
- **Backward Compatibility**: Legacy un-prefixed `leagueMatchSheets` rows without `channelId` are treated as belonging to `champs-billiards-8ball` via `sheetBelongsToChannel`, preserving existing local season history.
- **Security Invariant**: Custom league rooms opt into co-captain merging only when initialized with `leagueKitId` / `isLeagueRoom: true` (or updated by the channel secret holder), preventing attackers from hijacking tournament channels by injecting `champsSheet`.

## Files
- `src/leagues/types.ts` - Platform-agnostic `LeagueRuleKit`, `LeaguePresetBundle`, and `GenericLeagueConfig` contracts
- `src/leagues/kits/builtInKits.ts` - Built-in rule kits (`champs-8ball-10pt`, `bca-8ball-standard`, `apa-8ball-points`, `custom-league`)
- `src/leagues/registry.ts` - Dynamic `registerLeagueKit`, `getLeagueKit`, `hasLeagueKit`, and `listLeagueKits` registry
- `src/leagues/presets/champsNorth.ts` - Extracted Champ's North 7-team, 14-week preset bundle
- `src/leagues/storageKey.ts` - Channel-namespaced Dexie key and ownership helpers
- `src/stores/leagueStore.ts` - Generic Pinia coordinator bridging active `LeagueRuleKit` config with runtime scoresheet/fixture state
- `src/components/league/LeagueSetupModal.vue` - 3-step zero-friction New League Wizard (`#league-setup`)
- `server/syncCore.ts` - Generalized `ChannelAuth.isLeagueRoom` co-captain merge & audit support for custom league rooms
- `tests/e2e/multiKitLeagueIsolation.test.ts` - Cross-kit E2E isolation test for concurrent `W1-T1` rooms

## Verification
- `npm run lint -- --quiet`: 0 errors
- `npx vue-tsc -b` & `npx tsc --noEmit`: 0 errors
- `npm run test:coverage -- --reporter=dot`: 121 test files / 1,454 tests passed (Statements 52.05%, Branches 45.83%, Functions 50.28%, Lines 52.89%)
- Deployed `v0.28.0` (`375470f`) to Netlify production (`https://tablerun.netlify.app`)
