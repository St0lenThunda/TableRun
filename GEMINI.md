# TableRun Domain & Architecture Guidelines

## Project Overview
TableRun is an offline-first, real-time Tournament and League Management PWA for cue sports (8-ball, 9-ball, 10-ball, Scotch Doubles, Champs League, and Calcutta auctions). It is designed to be operated poolside in pool halls and sports bars, often under poor network conditions and with mobile devices held in one hand while holding a cue stick with the other.

---

## 1. Offline-First & Data Persistence Invariants
- **Local SSOT (IndexedDB via Dexie.js)**: Local client state stored in Dexie (`src/db.ts`) is always the Single Source of Truth. The application must remain 100% functional without an internet connection.
- **Remote Synchronization**: The real-time sync service (`src/services/syncService.ts`) uses Netlify Blobs to replicate room state. When remote updates arrive, merge them defensively into Dexie without overwriting unsynced local mutations.
- **Pinia Stores as Reactive Bridge**: Pinia stores wrap Dexie queries and provide reactive computed state to Vue components. Components must never make raw database calls directly.

---

## 2. Poolside Touch Ergonomics (Mobile-First)
- **Minimum Hit Target**: All buttons, stepper controls, rack tally buttons, and modal dismiss triggers MUST have a minimum touch target size of **44 × 44px**.
- **One-Handed Usability**: Critical match actions (rack completion, ball potting tally, shot clock pause/extension) must be accessible within thumb reach.
- **High-Contrast Dark Aesthetic**: Pool halls often have dim ambient lighting with glaring table overhead lamps. High-contrast tokens, vivid accents (`var(--accent)`), and crisp borders are mandatory. Never use subtle low-contrast gray text on dark backgrounds.
- **No Native Dialogs**: Always use custom glassmorphic modals (`ConfirmModal.vue`, action sheets) for confirmations to prevent breaking fullscreen mobile PWA mode.

---

## 3. Cue-Sports Domain Engine Invariants
- **Pure Engine Architecture**: Scoring logic, handicap adjustments (BCA, APA races, 10-point must), lineup validations, and Calcutta calculations MUST reside in pure TypeScript engine functions (e.g. `src/packages/champs-league/engine/`, `src/engine/`).
- **Zero Component Math**: Vue components are purely presentational; they subscribe to computed store getters and emit user actions. Never write handicap calculation or tie-breaker math directly inside `.vue` files.
- **Strict Game Rules**:
  - 8-Ball: Ball-in-hand fouls, break-and-run tracking, defense counts.
  - 9-Ball / 10-Ball: Push-outs, 3-foul rule, call shot verification.
  - Champs League: Captain assignments, lineup substitutions, multi-table round scheduling.

---

## 4. Code Standards & Structural Integrity
- **Anti-God Component Rule**: Keep `.vue` files strictly under **500 lines**. Extract composables and sub-components early when reaching ~400 lines.
- **Educational JSDoc**: Document every exported function, interface, and composable with JSDoc detailing the "what", "why", parameters, and return types.
- **Type Safety**: Zero TypeScript errors allowed. Run `npx tsc --noEmit` before concluding any feature or refactor.
- **Fast Testing**: Use `npm run test:fast` for sub-second Vitest execution, and `npm run test:changed` during iterative loops.

