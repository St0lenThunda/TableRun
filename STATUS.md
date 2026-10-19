# Project Status — TableRun

**Current Phase**: Inception & Core Scaffolding  
**Current Version**: `v0.1.0-genesis`  
**Last Updated**: 2026-10-19  

---

## 🎯 Active Objectives

1. **Scaffold Core Engine Abstractions** (`src/engine/bracket/` and `src/engine/tables/`).
2. **Define Dexie.js Schema** (`src/db/` for Tournaments, Tables, Players, and Matches).
3. **Build the Tournament Director View** (Fast seeding, match starts, score logging).
4. **Build the Bar TV Signage View** (Full-screen table rotation with sponsor banner).

---

## 🧱 Architectural Decisions

- **ADR-001: Local-First with Dexie.js**: All state persists to IndexedDB locally. Export/Import via raw JSON or encrypted backups.
- **ADR-002: Dual-Mode Routing**: Dedicated `/director` deck for operators and `/display` route for venue projectors/TVs.
- **ADR-003: Spectral Suite Code Standards**: Adhere strictly to the 500-line anti-god-component rule, centralized logging, and strict TypeScript types.
