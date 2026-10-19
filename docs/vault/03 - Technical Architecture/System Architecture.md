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
