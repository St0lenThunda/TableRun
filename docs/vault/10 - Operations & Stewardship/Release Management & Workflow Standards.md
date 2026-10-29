# Release Management & Workflow Standards

## 1. Zero-Friction Ship Pipeline (`/ship`)
TableRun employs an atomic release pipeline configured in `.agent/workflows/ship.md`:
1. **Automated Pre-Flight**: Sub-second Vitest execution (`npm run test:fast` in $<500\text{ms}$) and TypeScript strict compilation (`npx tsc --noEmit`).
2. **Context Guard**: Purges `.tmp/screenshots/` and ensures working trees remain 100% clean.
3. **Single Decision Package**: Presents pre-flight status, SemVer bump level, and drafted Conventional Commit message for single-word approval (`go`).

## 2. Investigative Systems Explanation (`/explain`)
Deep technical inquiries operate strictly read-only:
- Traces data flow from UI trigger through Pinia store, pure engine math, Dexie schema, and DOM reactivity.
- Conducts retrospective brainstorm trade-offs comparing alternatives against the chosen architecture.
- Grounds all findings with clickable file links and generates Architecture Decision Records (ADRs).

## 3. The Triple-Threat Principle
Every new module is evaluated against:
1. **Single Source of Truth (SSOT)**: Local client state in Dexie.js (`db.ts`) with Pinia reactive wrappers.
2. **Modularity**: Plug-and-play components strictly under 500 lines.
3. **Efficiency**: Sub-second execution and reactive updates without polling loops.

