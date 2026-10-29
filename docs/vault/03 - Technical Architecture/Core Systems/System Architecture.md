# System Architecture — TableRun

## Tech Stack
- **Frontend**: Vue 3 (Composition API with TypeScript)
- **State**: Pinia Stores (SSOT)
- **Local DB**: Dexie.js wrapping IndexedDB
- **Styling**: Vanilla CSS (High contrast & Glassmorphism)

## Route Architecture
1. `/director` — Tournament control center (seed brackets, assign tables, log scores, start matches).
2. `/display` — Full-screen Bar TV view (Current table matches, on-deck queue, sponsor banner rotation).
3. `/bracket` — Interactive visual bracket tree.
4. `/calcutta` — Live auction ledger and payout calculator.

## Engine & Subsystems
- [[Elimination Bracket Mechanics]] — Immutable Directed Acyclic Graph (DAG) tournament engine, serpentine seeding, and Grand Finals reset mechanics.
- [[Smart Table Allocation]] — Event-driven table liberation, readyQueue batch pairing, and re-entrant auto-scheduling.
- [[Real-Time Cross-Device Synchronization]] — 3-tier hybrid topology (BroadcastChannel, SSE, Netlify serverless delta polling), zero-trust security, and offline Dexie persistence.
- [[Venue Hardware & Software Setup]] — Director console, Bar TV HDMI/wireless topologies, and sub-5-minute venue onboarding.
- [[ADR-004 Auto-Assign Default]] — Table assignment automation policies and re-entrancy protection.
