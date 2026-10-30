# System Architecture — TableRun

## Tech Stack
- **Frontend**: Vue 3 (Composition API with TypeScript)
- **State**: Pinia Stores (SSOT)
- **Local DB**: Dexie.js wrapping IndexedDB
- **Styling**: Vanilla CSS (High contrast & Glassmorphism)

## Route Architecture
1. `/director` (`#bracket`) — Tournament control center (seed brackets, assign tables, log scores, start matches).
2. `/display` (`#display`) — Full-screen Bar TV view (Current table matches, on-deck queue, sponsor banner rotation, self-aware stick HUD/claim/lock overlays).
3. `/player` (`#player`) — Read-only mobile player portal with live match search and continuous pocket haptic alerts.
4. `/league` (`#league`) — Champ's 8-Ball League dual-captain matrix, lineup builder, and all-cash dues ledger.
5. `/owner` (`#owner` / `#admin`) — Master PIN-guarded internal operator console (multi-venue CRM, warehouse stock & deployed stick fleet, batch minting, remote suspend & offline kill/unlock/renewal codes, offline financial ledger).

## Engine & Subsystems
- [[Elimination Bracket Mechanics]] — Immutable Directed Acyclic Graph (DAG) tournament engine, serpentine seeding, and Grand Finals reset mechanics.
- [[Smart Table Allocation]] — Event-driven table liberation, readyQueue batch pairing, and re-entrant auto-scheduling.
- [[Real-Time Cross-Device Synchronization]] — 3-tier hybrid topology (BroadcastChannel, SSE, Netlify serverless delta polling), zero-trust security, and offline Dexie persistence.
- [[Venue Hardware & Software Setup]] — Director console, Bar TV HDMI/wireless topologies, and sub-5-minute venue onboarding.
- [[Owner Admin Suite Operational Guide]] — Internal operator guide for multi-venue CRM, warehouse stock, batch minting, self-aware sticks, 35-day leases, offline kill codes, and tap-to-claim provisioning.
- [[ADR-004 Auto-Assign Default]] — Table assignment automation policies and re-entrancy protection.
- [[ADR-014 Multi-Venue CRM, Hardware Fleet Management & Offline Commercial Ledger (Owner Admin Suite)]] — Isolated Dexie v2 back-office suite and zero-spectator-leakage architecture.
- [[ADR-015 Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning]] — Cryptographic 35-day lease, HMAC-SHA256 service codes, telemetry heartbeat, and QR tap-to-claim.
- [[ADR-016 Progressive Disclosure Landing Page, Hero Playground & Venue League Entitlement Gate]] — Interactive hero playground, `<details>` progressive disclosure, resumable bracket guard, and venue League Suite entitlement with Champ's North sanctuary exemption.
