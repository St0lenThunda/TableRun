# ADR-009: Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing

**Status**: Accepted · **Date**: 2026-10-27

## Context
In pool halls, bars, and tournament venues, Tournament Directors (TDs) utilize two primary communication media for spectator and player engagement:
1. **Digital Overhead Displays (#display)**: 4K scoreboards and smart television screens paired via 6-digit codes (ADR-006, ADR-008).
2. **Physical Print Collateral (#player)**: Physical 4"x6" acrylic table tents, foldable tabletop standees, laminated beer coasters, and wall posters printed for venue tables.

During field testing of physical print collateral, a critical disconnect occurred:
- A player scanned a physical QR code printed from the table tent station (`printable-table-tents.html`), which directed the phone's browser to `http://10.0.0.192:5173/#player` without a `?channel=` query parameter.
- Because `getActiveChannelId()` received no URL parameter, the phone fell back to `getOwnChannelId()`.
- On first visit, the phone's browser generated its own independent, randomized channel slug (e.g. `neon-pocket-bank-19`) in its private `localStorage`.
- The phone connected via Server-Sent Events (SSE) to `/api/sync/stream?channel=neon-pocket-bank-19`, while the TD's laptop was broadcasting to `/api/sync/broadcast?channel=crisp-ferrule-strike-42`.
- The phone remained stranded in an **"Orphaned Tournament"** state—displaying 0 matches, 0 tables, and blank tabs.

Furthermore, physical printing involves real-world capital and operational friction:
- Re-printing 16 acrylic inserts and 50 beer coasters before every weekly tournament because of an ephemeral, randomized slug is cost-prohibitive and impractical for pool hall staff.
- Venues require a permanent **Venue Vanity Slug** (e.g. `champs-8ball` or `sharkeys-arena`) that can be laser-engraved or permanently placed in acrylic stands once, with weekly tournaments binding to that exact slug.

---

## Decision

We enacted a three-part architectural solution:

1. **Pre-Printed Venue Vanity Slug Binding (`bracketStore.ts`, `TournamentRulesTab.vue`)**:
   - Updated `bracketStore.createNewTournament` to accept an optional `channelSlug?: string`. If provided, the store executes `setOwnChannelId(params.channelSlug.trim())`, allowing the TD to bind the live tournament directly to the venue's permanent pre-printed slug.
   - If omitted or left empty, the store continues to invoke `regenerateOwnChannelId()` to generate a collision-free randomized cue-sports slug.
   - In `TournamentRulesTab.vue`, introduced a dedicated "Venue Broadcast Channel Slug" input with a random regeneration button, providing clear transparency into the slug encoded on venue collateral.

2. **Synchronized Physical Print Collateral (`printable-table-tents.html`, `QrShareModal.vue`)**:
   - Updated `printable-table-tents.html` to accept `?channel=` URL parameters and inspect `localStorage.getItem('tablerun_channel_id')`.
   - Injected the broadcast channel slug into all printed QR codes: `http://<ip>:5173/?channel=<slug>#player`.
   - Updated `handleOpenTableTents()` in `QrShareModal.vue` to pass the active slug automatically (`/templates/printable-table-tents.html?channel=${slug}`).
   - Printed table tents now render the broadcast channel slug in monospace computer font directly below the QR matrix for physical verification.

3. **Resilient Player Channel Pairing (`PlayerChannelConnectCard.vue`, `PlayerPortalView.vue`)**:
   - Replaced the blank, orphaned tournament view with `PlayerChannelConnectCard.vue`.
   - If a player scans a generic QR code or visits `/#player` without an active tournament, the view renders a welcoming connection card prompting them to:
     - Enter the 3-word venue slug displayed on the TV scoreboard (e.g. `crisp-ferrule-strike-42`), or
     - Enter a 6-digit screen code.
   - Utilizes `reconnectSyncChannel(slug)` in `syncService.ts` to cleanly switch channels, restart SSE streams, and hydrate state seamlessly.

---

## Consequences

- **Positive**: Zero-tap player onboarding for pre-printed materials: scanning durable acrylic tents connects directly to the venue's live tournament.
- **Positive**: Zero wasted paper: venues can print or engrave durable tabletop media once and reuse the same venue slug indefinitely.
- **Positive**: Complete elimination of silent orphaned tournament states: players missing a channel parameter are guided by an intuitive connection prompt.
- **Positive**: Maintains strict Anti-God Component compliance (< 500 lines) and 100% type safety.

---

## Related Documentation
- [[ADR-006 Random Cue-Sports Channel Slugs & 6-Digit TV Pairing]]
- [[ADR-008 TV Screen Rendezvous Reconnection & Real-Time Display Telemetry]]
- [[Real-Time Cross-Device Synchronization]]
