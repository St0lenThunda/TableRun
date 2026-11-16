# Project: TableRun Autonomous Role-Based Swarm Simulation

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: IN_PROGRESS  
> **Architecture Level**: Project Orchestrator (Top-Level)  
> **Scope Document**: `/Users/thunda/Desktop/Development/TableRun/PROJECT.md`

---

## Architecture Overview

The Autonomous Role-Based Swarm Simulation Engine is a pure TypeScript, discrete-event simulation (DES) subsystem that models multi-venue, multi-format cue-sports tournaments, leagues, and pool hall operations. It runs completely decoupled from the DOM (100% headless in Node.js and Vitest), adheres to TableRun's Pure Engine Architecture (zero component math), and seamlessly bridges to local-first SSOT (IndexedDB via Dexie.js) and reactive Pinia stores.

```
src/engine/swarm/
├── core/                  # M1: Event queue, PRNG with stream forking, simulation context & types
│   ├── prng.ts
│   ├── eventQueue.ts
│   ├── simulationContext.ts
│   └── types.ts
├── agents/                # M2: Autonomous agent role archetypes & state machines
│   ├── baseAgent.ts
│   ├── playerAgent.ts
│   ├── captainAgent.ts
│   ├── directorAgent.ts
│   ├── venueOperatorAgent.ts
│   └── spectatorAgent.ts
├── environment/           # M3: Multi-venue topology, physical tables, travel & table router
│   ├── venueEnvironment.ts
│   ├── tableEntity.ts
│   └── venueRouter.ts
├── adapters/              # M4: League & tournament format adapters
│   ├── leagueAdapter.ts
│   ├── bracketAdapter.ts
│   ├── champsLeagueAdapter.ts
│   ├── rotationPoolAdapter.ts
│   ├── scotchDoublesAdapter.ts
│   └── calcuttaAdapter.ts
├── runners/               # M5: Discrete-event runners (Monte Carlo, Step-by-Step, Real-Time)
│   ├── monteCarloRunner.ts
│   ├── stepRunner.ts
│   └── realtimeRunner.ts
└── index.ts

src/stores/                # M5: Reactive bridge
└── swarmStore.ts

src/components/swarm/      # M6: Touch-first UI visualizer & controls (>=44x44px targets)
├── SwarmControlDeck.vue
├── SwarmFloorVisualizer.vue
└── SwarmStatsInspector.vue

tests/e2e/swarm/           # M7: Comprehensive 5-Tier E2E test suite & adversarial tests
├── tier1_features.test.ts
├── tier2_boundaries.test.ts
├── tier3_interactions.test.ts
├── tier4_workloads.test.ts
└── tier5_adversarial.test.ts
```

---

## Code Layout & Write Boundaries

- **Milestone 1**: `src/engine/swarm/core/` (prng, eventQueue, simulationContext, types) + unit tests in `src/engine/swarm/core/__tests__/`.
- **Milestone 2**: `src/engine/swarm/agents/` (baseAgent, playerAgent, captainAgent, directorAgent, venueOperatorAgent, spectatorAgent) + unit tests in `src/engine/swarm/agents/__tests__/`.
- **Milestone 3**: `src/engine/swarm/environment/` (venueEnvironment, tableEntity, venueRouter) + unit tests in `src/engine/swarm/environment/__tests__/`.
- **Milestone 4**: `src/engine/swarm/adapters/` (leagueAdapter, bracketAdapter, champsLeagueAdapter, rotationPoolAdapter, scotchDoublesAdapter, calcuttaAdapter) + unit tests in `src/engine/swarm/adapters/__tests__/`.
- **Milestone 5**: `src/engine/swarm/runners/` (monteCarloRunner, stepRunner, realtimeRunner), `src/stores/swarmStore.ts`, `src/engine/swarm/index.ts` + tests in `src/engine/swarm/runners/__tests__/`.
- **Milestone 6**: `src/components/swarm/` (`SwarmControlDeck.vue`, `SwarmFloorVisualizer.vue`, `SwarmStatsInspector.vue`), route/nav integration in `src/App.vue` + component tests in `src/components/swarm/__tests__/`.
- **Milestone 7 (E2E Track)**: `tests/e2e/swarm/` (Tiers 1-5 test suites) and root test entry points.

---

## Feature Inventory

Every feature discovered in Phase 0 is cataloged below with its designated milestone assignment:

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Deterministic Seeded PRNG | Mulberry32/PCG32 32-bit PRNG with state save/restore | M1 | Survey |
| 2 | Hierarchical Stream Forking | Independent child PRNGs (`root.fork('venue').fork('table')`) | M1 | Survey |
| 3 | Min-Heap Priority Event Queue | Discrete-event min-heap scheduler sorted by virtual timestamp | M1 | Survey |
| 4 | Swarm Simulation Context | Global world state aggregate (clock, venues, leagues, rosters, tables) | M1 | Survey |
| 5 | Simulation Lifecycle Events | Structured event interfaces (VENUE, MATCH, SHOT, DUES, DISPUTE) | M1 | Survey |
| 6 | Base Agent State Machine | Abstract lifecycle, event handler, transition hooks, message bus | M2 | Survey |
| 7 | Player Agent Archetype | FargoRate (200-850), APA (2-7), shot speed, pot probability equation | M2 | Survey |
| 8 | Player Fatigue & Tilt Drift | Non-linear stamina degradation, tilt accumulation on misses | M2 | Survey |
| 9 | Player Table Call Response | Simulated response to digital table pager with 60s timeout | M2 | Survey |
| 10 | Team Captain Archetype | Lineup optimization, tactical mid-round substitutions, sign-off | M2 | Survey |
| 11 | Captain Dual Signatures | Dual-captain digital approval for sheet completion & proposals | M2 | Survey |
| 12 | Changing of the Guard | Captain handover proposal and authorization protocol | M2 | Survey |
| 13 | Tournament Director Archetype | Bracket seeding, table auto-dispatching, dispute arbitration | M2 | Survey |
| 14 | Shot Clock Officiating | 30s shot, 60s break, 30s extension bank, time fouls | M2 | Survey |
| 15 | Venue Operator Archetype | Table maintenance, cloth speed wear, room capacity & noise | M2 | Survey |
| 16 | Spectator & Calcutta Bot | Calcutta bidding aggression, crowd reactions, cheering EROs | M2 | Survey |
| 17 | Physical Table Entity | Table state machine (AVAILABLE, IN_MATCH, WARMUP, MAINTENANCE) | M3 | Survey |
| 18 | Table Dimensions & Sizing | 7ft Bar Box, 8ft Pro, 9ft Tournament, 10ft Big Foot models | M3 | Survey |
| 19 | Multi-Venue Environment | Venue fleet modeling (tables, capacity, noise, license tier) | M3 | Survey |
| 20 | Multi-Venue Travel Router | Inter-venue fixture routing, home/away scheduling, second-half inversion | M3 | Survey |
| 21 | Dynamic Table Packing | Auto-allocates matches across 2, 3, 4, 5+ table venues | M3 | Survey |
| 22 | BYE Table Invariant | Teams on BYE are strictly assigned `tableNumber: null` | M3 | Survey |
| 23 | Emergency Table Relocation | Mid-match table transfer (e.g. cloth tear) without loss of score | M3 | Survey |
| 24 | Common League Adapter Interface | Standardized `SimulationLeagueAdapter` contract | M4 | Survey |
| 25 | Knockout Single Elimination | Power-of-2 seeding, race thresholds, progression DAG | M4 | Survey |
| 26 | True Double Elimination | Winners/Losers brackets, crossover routing, Grand Finals Reset | M4 | Survey |
| 27 | Grand Finals Reset Triggering | Triggers GF-RESET when Losers champion beats undefeated Winners champ | M4 | Survey |
| 28 | Champ's 8-Ball League Format | 3-player, 4-round, 12-rack match sheet with alternating breaks | M4 | Survey |
| 29 | 10-Point Must Scoring Math | VNEA/BCA 10-point scoring with shutout clamping (0-10) | M4 | Survey |
| 30 | Handicap Differential Engine | Per-round handicap bonus added to lower team's score | M4 | Survey |
| 31 | Achievement Feat Badges | Automated detection of 10-0 shutout, ERO, 8-Ball on Break | M4 | Survey |
| 32 | Rotation Pool Adapter | 9-Ball & 10-Ball rotational potting, 3-foul rule, push-outs | M4 | Survey |
| 33 | Scotch Doubles Adapter | 2-player alternating-shot mechanics with partner chemistry modifiers | M4 | Survey |
| 34 | Calcutta Auction Adapter | Multi-agent open-cry bidding block, gross/net purse calculation | M4 | Survey |
| 35 | Calcutta 50% Player Equity | Irrevocable 50% player buy-back payout split | M4 | Survey |
| 36 | Tournament Payout & Chop Math | Gross purse deductions, bill denomination rounding, late-night chop | M4 | Survey |
| 37 | Cash Envelope Dues Tracking | $20 team envelope, $35 start fee, $10 sub fee, credit ledger | M4 | Survey |
| 38 | Headless Monte Carlo Runner | Sub-second batch execution of full seasons/brackets for balance | M5 | Survey |
| 39 | Step-by-Step Interactive Runner| Single event/rack stepping with state snapshotting & rewind | M5 | Survey |
| 40 | Real-Time Variable Speed Runner| Time-scaled ticker (1x..100x) bridging to Pinia and Dexie SSOT | M5 | Survey |
| 41 | Reactive Swarm Pinia Store | `useSwarmStore` bridging engine state to Vue views and components | M5 | Survey |
| 42 | Swarm Control Deck UI | Glassmorphic floating deck with >=44x44px controls (play, step, speed) | M6 | Survey |
| 43 | Swarm Floorplan Visualizer UI | 2D pool hall overhead floorplan with live table statuses and timers | M6 | Survey |
| 44 | Swarm Agent Inspector UI | Agent drill-down modal (FargoRate, stamina, tilt gauge, shot clock) | M6 | Survey |
| 45 | E2E Testing Suite (Tiers 1-4) | Comprehensive requirement-driven opaque-box test suite (5xN cases) | M7 | Survey |
| 46 | Adversarial Hardening (Tier 5) | White-box stress tests, race conditions, desync & fuzzing tests | M7 | Survey |

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Swarm Core DES Engine & PRNG | Discrete-event queue, Mulberry32 PRNG with stream forking, context & types | none | DONE |
| M2 | Autonomous Agent Archetypes | Player, Captain, Director, Venue Operator, Spectator agents & state machines | M1 | DONE |
| M3 | Multi-Venue Topology & Routing | Multi-table venue environments, table state entities, travel router, BYE invariant | M1, M2 | DONE |
| M4 | Multi-League Adapters | Knockout (Single/Double/Reset), Champ's 8-Ball, Rotation (9/10), Scotch Doubles, Calcutta | M1, M2, M3 | DONE |
| M5 | Simulation Runners & SSOT Bridge | Monte Carlo, Step, Realtime runners, `swarmStore.ts`, Dexie persistence bridge | M1, M2, M3, M4 | DONE |
| M6 | Touch-First Swarm UI & Floorplan | SwarmControlDeck.vue, SwarmFloorVisualizer.vue, SwarmStatsInspector.vue | M5 | DONE |
| M7 | E2E Test Suite & Hardening | Complete 5-tier test suite (Tiers 1-4 opaque-box + Tier 5 adversarial) | M1-M6 | ACTIVE |

---

## Interface Contracts

### 1. Core DES & PRNG (`src/engine/swarm/core/`)
```typescript
export interface PRNG {
  next(): number;              // [0, 1) float
  nextInt(min: number, max: number): number;
  fork(streamId: string): PRNG;
  getState(): number;
  setState(state: number): void;
}

export interface SimulationEvent {
  id: string;
  timestamp: number;           // Virtual milliseconds
  type: SimulationEventType;
  targetId: string;
  payload: Record<string, unknown>;
}

export interface EventQueue {
  push(event: SimulationEvent): void;
  pushAll(events: SimulationEvent[]): void;
  pop(): SimulationEvent | undefined;
  peek(): SimulationEvent | undefined;
  size(): number;
  isEmpty(): boolean;
  clear(): void;
}
```

### 2. Agents (`src/engine/swarm/agents/`)
```typescript
export interface BaseAgent {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  getStateSnapshot(): AgentStateSnapshot;
}
```

### 3. Environment & Venue Router (`src/engine/swarm/environment/`)
```typescript
export interface VenueEnvironment {
  readonly id: string;
  readonly name: string;
  tables: TableEntity[];
  getAvailableTables(): TableEntity[];
  occupyTable(tableId: string, matchId: string): void;
  liberateTable(tableId: string): void;
}

export interface VenueRouter {
  dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[];
}
```

### 4. League Adapters (`src/engine/swarm/adapters/`)
```typescript
export interface SimulationLeagueAdapter {
  readonly format: string;
  initialize(config: LeagueConfig, context: SimulationContext): void;
  simulateRack(matchId: string, context: SimulationContext): RackResult;
  isMatchComplete(matchId: string, context: SimulationContext): boolean;
  onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];
}
```

---

## Verification & Acceptance Gate

- `npm run test:fast` must pass 100% of existing (616 tests) and all new tests.
- `npx tsc --noEmit` must pass with 0 errors.
- All controls adhere to `>= 44x44px` touch target size.
- 100% pure engine logic with zero component math.
- Deterministic simulation replay with identical seed produces bit-exact identical event log and match outcomes.

---

## Documentation Suite (`docs/swarm/`)

The TableRun Autonomous Role-Based Swarm Simulation feature is exhaustively documented in the authoritative `docs/swarm/` technical suite:

| Document | Purpose & Target Audience | Path |
|---|---|---|
| **System Overview & Executive Narrative** | High-level system design, problem statement, business value, 15-feature matrix, and sales narrative. | [`docs/swarm/OVERVIEW.md`](./docs/swarm/OVERVIEW.md) |
| **Technical Architecture** | Layered topology, agent FSM hierarchies, priority min-heap lifecycle, multi-venue packing, and Mermaid flowcharts. | [`docs/swarm/ARCHITECTURE.md`](./docs/swarm/ARCHITECTURE.md) |
| **Engine & Test Harness Walkthrough** | Deep code tour of `src/engine/swarm/core/*` (PRNG, min-heap, context) and 4-tier E2E test harness (`tests/e2e/swarm/*`). | [`docs/swarm/ENGINE_WALKTHROUGH.md`](./docs/swarm/ENGINE_WALKTHROUGH.md) |
| **ADR-014: Discrete-Event Swarm Simulation** | Formal Architecture Decision Record: rationale, invariants, consequences, and evaluated alternatives. | [`docs/swarm/ADR-014-discrete-event-swarm-simulation.md`](./docs/swarm/ADR-014-discrete-event-swarm-simulation.md) |
| **Complete API Reference** | Authoritative public contracts, classes, method signatures, event taxonomies, and TypeScript examples. | [`docs/swarm/API_REFERENCE.md`](./docs/swarm/API_REFERENCE.md) |
| **Developer & Demo Guide** | Onboarding, custom adapter & agent tutorial, touch ergonomics, and 3 scripted stakeholder demo walkthroughs. | [`docs/swarm/DEVELOPER_AND_DEMO_GUIDE.md`](./docs/swarm/DEVELOPER_AND_DEMO_GUIDE.md) |
| **Marketing Playbook, Battle Cards & FAQ** | Executive pitch, competitive battle cards vs legacy tools/spreadsheets, commercial ROI model, and 8-point FAQ. | [`docs/swarm/MARKETING_AND_FAQ.md`](./docs/swarm/MARKETING_AND_FAQ.md) |

