# ADR-006: Random Cue-Sports Channel Slugs & 6-Digit TV Rendezvous Pairing

**Status**: Accepted · **Date**: 2026-10-24

## Context
When deploying TableRun in commercial pool halls and sports bars, Tournament Directors frequently connect overhead bar televisions, venue projectors, and streaming sticks (such as Amazon Fire Sticks or Walmart onn. Google TV devices) to the live `#display` scoreboard route.

Historically, tournament feeds were identified by 128-bit cryptographic Base64 strings (e.g. `UoifdZWoNuayf2VFfb4Xug`). While secure for machine-to-machine exchange, this introduced severe physical usability bottlenecks in pool halls:
1. **Remote Control Fatigue**: Typing a 22-character case-sensitive Base64 string on a Smart TV remote via an on-screen alphabet grid requires constant shifting between uppercase, lowercase, numbers, and symbols. Directors found this slow, frustrating, and prone to mistyping.
2. **Memorability**: Cryptographic hashes cannot be shouted across a noisy bar room or easily dictated to venue bartenders.
3. **Multi-Screen Configuration**: In venues with 3 to 6 overhead TVs, manually navigating each TV to a lengthy custom URL creates significant setup overhead before tournament kickoff.

## Decision

We designed and implemented a dual-solution rendezvous architecture that simplifies TV discovery to under 10 seconds:

1. **Randomized Cue-Sports Passphrase Slugs (`channelSlug.ts`)**:
   - Replaced default cryptographic Base64 hashes with human-readable, 100% lowercase, hyphen-delimited pool hall terms:
     `[cue-adjective]-[cue-noun]-[cue-action]-[number 10-99]`
     *Examples: `gold-vector-snap-51`, `chalk-break-run-42`, `crisp-cushion-bank-77`*
   - Built with crypto-secure pseudo-random number generation (`globalThis.crypto.getRandomValues`).
   - 37 adjectives $\times$ 36 nouns $\times$ 36 actions $\times$ 90 numbers yields over **4.3 million unique combinations**, virtually eliminating collision risks across concurrent tournaments while remaining effortless to type on TV remotes without switching keyboard layers.
   - Strict pattern compliance `/^[A-Za-z0-9_-]{8,64}$/` ensures full backward compatibility with existing server persistence layers.

2. **6-Digit Ephemeral TV Rendezvous Pairing (`server/syncCore.ts`, `useTvPairing.ts`)**:
   - Unpaired TVs and Fire Sticks opening `#display` present a 4K pairing kiosk screen (`TvPairingScreen.vue`) featuring an ultra-legible 6-digit code (e.g., `779 - 227`) and a camera QR code.
   - The TV requests an ephemeral code from `POST /api/sync/pair-request` with a 10-minute time-to-live (TTL).
   - The Director opens **Pair Bar TV** from their phone (`TvPairingModal.vue`), types the 6 digits, and claims the screen via `POST /api/sync/pair-claim`.
   - The TV discovers the pairing status via adaptive polling (`GET /api/sync/pair-status`), persists the channel to `localStorage`, updates the browser URL, and transitions into the live scoreboard within 3 seconds.

3. **Anti-God Component Decomposition**:
   - Extracted [`QrWifiHelper.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrWifiHelper.vue) (258 lines) out of `QrShareModal.vue`, keeping all components strictly under the 500-line threshold.

## Consequences

- **Positive**: Setup time for an overhead bar TV reduced from minutes of frustrating remote typing to under 10 seconds.
- **Positive**: Zero app installations or authentication requirements on the streaming device.
- **Positive**: Slugs are human-memorable and can be verbally relayed to venue staff or players across a room.
- **Positive**: Ephemeral codes expire after 10 minutes, preventing code exhaustion or stale state.
- **Trade-off**: Requires lightweight polling on the TV kiosk during the initial 10-minute pairing window (mitigated by terminating polling immediately upon successful claim or expiry).

## Related Documentation
- [[Venue Hardware & Software Setup]]
- [[Onn Google TV Hardware Setup & Display Kiosk Guide]]
- [[Real-Time Cross-Device Synchronization]]
