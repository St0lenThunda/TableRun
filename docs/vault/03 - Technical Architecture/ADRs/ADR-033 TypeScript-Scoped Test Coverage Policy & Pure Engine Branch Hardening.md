# ADR-033: TypeScript-Scoped Test Coverage Policy & Pure Engine Branch Hardening

- **Date**: 2026-12-25
- **Status**: Accepted
- **Deciders**: TableRun Engineering

## Context
TableRun runs Vitest in a Node environment with `fake-indexeddb/auto` (`tests/setup.ts`) and does not install `jsdom` or `@vue/test-utils`. Including `src/**/*.vue` in `vitest.config.ts` coverage reported ~5,200 uncovered template lines across 140+ Vue SFCs, masking actual TypeScript engine, store, composable, and server test coverage at ~52%.

At the same time, chasing 100% line/branch coverage across all TypeScript files has diminishing returns because:
1. Offline-first Dexie `try/catch` blocks, `typeof window !== 'undefined'` SSR guards, and TypeScript-prevented `?.` optional chains generate branches that are unreachable or require fragile failure mocks.
2. Browser-only APIs (Canvas 2D, `AudioContext`, `BroadcastChannel`, `EventSource`) already require mocked adapters in Node.

## Decision
1. **Scope Coverage to TypeScript Logic**: Set `coverage.include` in `vitest.config.ts` to `['src/**/*.ts', 'server/**/*.ts']` (excluding `__tests__`, `*.test.ts`, and `src/main.ts`).
2. **Enforce High Practical Thresholds**: Enforce `lines: 90`, `functions: 90`, `statements: 88`, and `branches: 76` in `vitest.config.ts`.
3. **Prioritize Pure Engines & Security Surfaces**: Focus ongoing branch-hardening tests on pure TypeScript engines (`src/engine/bracket/progression.ts`, `src/engine/payout/`), sync/channel isolation (`src/services/`), and server auth/merge handlers (`server/syncCore.ts`, `server/pairCore.ts`, `server/stickCore.ts`).

## Consequences
- **Positive**: Coverage metrics accurately reflect business logic, state management, and security coverage without requiring 140+ artificial Vue SFC mount tests or `/* v8 ignore */` clutter.
- **Negative**: `.vue` template bindings remain verified via `npx vue-tsc -b` typechecking, ESLint (`eslint-plugin-vue`), and browser E2E walkthroughs rather than Vitest line coverage.
