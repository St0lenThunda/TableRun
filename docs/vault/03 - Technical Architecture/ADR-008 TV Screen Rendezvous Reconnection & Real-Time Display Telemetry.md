# ADR-008: TV Screen Rendezvous Reconnection & Real-Time Display Telemetry

**Status**: Accepted · **Date**: 2026-10-25

## Context
When running cue-sports tournaments in bar and pool hall environments, Tournament Directors rely on 6-digit TV screen rendezvous pairing (introduced in ADR-006) to link large-format overhead monitors to their mobile devices without typing credentials or long URLs on Smart TV remotes.

During field testing with Samsung Galaxy S25 Ultra devices and overhead Smart TVs, two architectural limitations were identified:
1. **Receiver-Side Disconnect in TV Pairing**:
   When the director submitted a 6-digit pairing code on mobile (`POST /api/sync/pair-claim`), the claim was recorded by the relay server. However, the television screen remained frozen on the pairing code display because:
   - The TV's Server-Sent Events (SSE) and HTTP polling streams remained subscribed to the TV's ephemeral local channel instead of reconnecting to the director's active broadcast channel.
   - The TV never initiated state snapshot hydration via `fetchRemoteTournamentState()`.
   - Pairing state was managed in component-local refs rather than a singleton, preventing `BarTvDisplay.vue` from observing pairing resolution.
   - The mobile director device did not immediately dispatch an outbound `broadcastStateUpdate()` upon a successful claim.
2. **Opaque Kiosk Telemetry & Troubleshooting**:
   Venue technicians and directors had zero visibility into real-time display health on secondary monitors—such as active channel slugs, connection protocol (persistent SSE push vs 1.5s delta polling), host LAN IP address, or local IndexedDB cache counts.
3. **High-Resolution Mobile Landscape Cramping**:
   Directors operating modern large-screen smartphones (such as the Galaxy S25 Ultra at 960 × 412 viewport px) experienced cramped bracket tree navigation, toolbar overflow truncation, and difficulty jumping between distant rounds in large double-elimination brackets.

---

## Decision

We enacted a four-part architectural solution:

1. **Two-Sided Rendezvous Architecture (`reconnectSyncChannel`, `useTvPairing.ts`)**:
   - Added and exported `reconnectSyncChannel(newChannel: string)` in `syncService.ts`. This closes legacy SSE connections, updates `tablerun_channel_id` in persistent storage and URL parameters, resets internal listeners, restarts SSE/polling on the new channel, and triggers `fetchRemoteTournamentState()`.
   - Lifted `pairingCode`, `pairedChannel`, and `pairStatus` to module-level singleton reactive refs in `useTvPairing.ts` (Single Source of Truth).
   - In `claimPairCode`: immediately dispatches `broadcastStateUpdate()` upon successful claim, eliminating transmission latency.
   - In `startPolling`: when the TV detects `status === 'PAIRED'`, it sets `pairedChannel` before `pairStatus` (guaranteeing watcher SSOT integrity) and triggers `reconnectSyncChannel(data.channel)`.
   - Added high-contrast emerald confirmation in `TvPairingScreen.vue` and an `@paired` emit event that transitions seamlessly into the live 4K scoreboard.
   - **Adaptive Snapshot Polling & Cold-Reload Guarantee (`handleScreenPaired`)**: On serverless deployments (Netlify Functions with `@netlify/blobs`), director state upload takes 200–600ms to propagate. `handleScreenPaired` performs up to 3 quick state fetch attempts spaced 700ms apart to catch the director's write in-flight. If the state is still unpopulated, it executes `window.location.replace()` / `window.location.reload()`, forcing TV Bro / Android WebView to execute a true document reload, overcoming the browser's same-URL assignment no-op.

2. **Real-Time Display Telemetry & Diagnostics Modal (`useTvDiagnostics.ts`, `TvDiagnosticModal.vue`, `tvDiagnostics.css`)**:
   - Created a dedicated composable `useTvDiagnostics.ts` gathering live channel slugs, slug origin (`URL_QUERY` vs `LOCAL_STORAGE`), sync connection protocol (SSE vs Polling), host LAN IP, bracket statistics (match counts, progress percent, roster), table allocations, viewport dimensions, and local Dexie record counts.
   - Built a cyberpunk dark-mode glassmorphic telemetry modal (`TvDiagnosticModal.vue`) with full keyboard accessibility (press **`D`** or click header `[ Diag ]` button, **`Esc`** to dismiss).
   - Provided one-click `Force Re-Sync`, `Copy Full JSON Report`, and `Unlink / Re-Pair TV` actions for venue technicians.

3. **Mobile Landscape Round Navigation (`MobileRoundNavigator.vue`)**:
   - Extracted a floating round navigation pill dock (`MobileRoundNavigator.vue`) providing instant one-tap scrolling to any bracket round (R1, R2, W Finals, Losers rounds) on mobile viewports.
   - Responsive touch target enhancements and typography scaling across `MatchCard.vue` and `DirectorOverflowMenu.vue` to ensure zero horizontal truncation on 960px landscape screens.

4. **Strict Anti-God Component Adherence**:
   - All modified components strictly maintained line counts under the 500-line ceiling (`syncService.ts`: 493 lines, `BarTvDisplay.vue`: 484 lines, `TvPairingScreen.vue`: 492 lines, `TvDiagnosticModal.vue`: 318 lines, `useTvDiagnostics.ts`: 269 lines).

---

## Consequences

- **Positive**: Complete end-to-end rendezvous pairing: televisions automatically transition from 6-digit codes to live 4K scoreboards within 1.2 seconds of mobile claim.
- **Positive**: Venue technicians have instant diagnostic visibility via the `D` key shortcut or header button, displaying network IP, SSE status, and complete bracket health.
- **Positive**: Seamless mobile operations on Galaxy S25 Ultra and all mobile devices in both portrait and landscape orientations.
- **Positive**: Strict 100% type safety (`vue-tsc -b`) and comprehensive unit test coverage (187/187 tests passing).

---

## Related Documentation
- [[ADR-006 Random Cue-Sports Channel Slugs & 6-Digit TV Pairing]]
- [[ADR-007 Public Snapshot Kiosk Security & Remote Spectator Authorization Isolation]]
- [[Real-Time Cross-Device Synchronization]]
- [[Onn Google TV Hardware Setup & Display Kiosk Guide]]
