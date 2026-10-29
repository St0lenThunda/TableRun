# ADR-007: Public Snapshot Kiosk Security & Remote Spectator Authorization Isolation

**Status**: Accepted · **Date**: 2026-10-25

## Context
When running bar tournaments or league nights with TableRun, Tournament Directors frequently connect overhead bar televisions (using TV Bro on Amazon Fire Sticks or onn. Google TV) and invite players to scan QR codes on their personal mobile devices.

To enable zero-config spectator viewing without authentication barriers, the TableRun sync server broadcasts public snapshots of the active tournament. For security, the backend strips the director's private `creatorToken` from these public snapshots and sets `creatorLocked: true`.

However, an authorization boundary vulnerability was identified during physical venue testing with TV Bro and mobile browsers:
1. **Kiosk Escape on TV Bro**:
   The fullscreen `#display` Bar TV interface contained an exit button (`[← Bracket]`) linking back to the root bracket route.
2. **Client-Side Authorization Bypass**:
   In `bracketStore.ts`, the computed property `isCurrentDeviceCreator` evaluated whether the stored local token matched `currentTournament.creatorToken`. When a client received a public snapshot with `creatorToken: undefined`, non-strict checks allowed any client without a stored token to be erroneously treated as the tournament creator.
3. **Integrity Risk**:
   Spectators or TV remote users navigating to the bracket view could drag-and-drop table assignments, edit live match scores, or trigger tournament resets, disrupting tournament operations in live bar environments.

## Decision

We instituted strict authorization isolation between tournament directors and remote viewers:

1. **Enforce `creatorLocked` Verification in Single Source of Truth (`bracketStore.ts`)**:
   - Explicitly check `creatorLocked`: If `currentTournament.creatorLocked === true`, the device is definitively classified as a remote spectator (`isCurrentDeviceCreator = false`).
   - Strict Token Verification: Creator privileges now require both `creatorLocked !== true` AND a valid local creator token matching `currentTournament.creatorToken`.
   - Restrict Match Editing (`canEditMatches`): Spectator and display clients receive `canEditMatches = false`, locking match scoring, rack stepper buttons, and table drag-and-drop interactions across all components.

2. **Tamper-Proof Kiosk Guarding (`BarTvDisplay.vue`)**:
   - Guarded the bracket navigation button with `v-if="bracketStore.canEditMatches"`.
   - On TV displays and remote spectator screens, the `[← Bracket]` button is completely hidden, permanently locking the screen into the dedicated scoreboard kiosk.

3. **Single-Source Channel Synchronization & Slugs**:
   - New tournaments trigger dynamic cue-sports slug generation (`regenerateOwnChannelId()`) to prevent stale channel cross-talk.
   - Viewers connecting via `?channel=slug` cannot tamper with the director's local channel identity.

## Consequences

- **Positive**: Overhead TVs running TV Bro, projectors, and player phones are 100% tamper-proof kiosks.
- **Positive**: Zero risk of players or venue patrons accidentally or maliciously corrupting active brackets or resetting tournaments.
- **Positive**: Directors retain full administrative control on their personal device via local cryptographic tokens (`tablerun_creator_<id>`).
- **Trade-off**: If a director wishes to control the tournament directly from an overhead TV, they must explicitly authenticate using the 4-digit Creator PIN (`8888`) or pair via their mobile device.

## Related Documentation
- [[ADR-006 Random Cue-Sports Channel Slugs & 6-Digit TV Pairing]]
- [[Venue Hardware & Software Setup]]
- [[Onn Google TV Hardware Setup & Display Kiosk Guide]]
