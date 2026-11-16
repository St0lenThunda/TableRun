# ADR-014: Discrete-Event Swarm Simulation Subsystem for Multi-Venue Cue-Sports Leagues and Tournaments

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: Accepted  
> **Date**: 2026-11-06  
> **Deciders**: TableRun Architecture Team, Stolen Thunda Core  
> **Technical Scope**: `src/engine/swarm/`, `tests/e2e/swarm/`  

---

## 1. Context

TableRun provides digital tournament and league management for cue sports (8-ball, 9-ball, 10-ball, Scotch Doubles, Champs League, and Calcutta auctions). While the platform successfully manages active match governance poolside, operators, franchise managers, and tournament directors (TDs) routinely face systemic planning and operational challenges:

1. **Unpredictable Tournament Duration & Late-Night Chops**:
   - Multi-bracket double-elimination tournaments frequently run over schedule by 2 to 4 hours due to table bottlenecks, long safety battles, and unpredicted Losers bracket resets.
   - At 2:00 AM, exhausted players and staff frequently abandon the bracket and demand informal prize pool "chops," creating disputes over fair math and house cuts.
2. **Multi-Venue Traveling League Logistics**:
   - Traveling leagues require coordinating schedules across multiple taverns and pool halls with differing table inventories (e.g. 2-table bars vs. 8-table halls).
   - Inadvertent scheduling collisions lead to severe player overcrowding or empty, unprofitable tables.
   - BYE rounds in odd-team divisions are often misallocated to physical tables, wasting scarce table capacity.
3. **Handicap Volatility & Financial Leakage**:
   - Establishing fair handicap differentials across new divisions requires weeks of manual trial-and-error.
   - Cash dues envelopes, sub player registration fees, and Calcutta auction 50% player buy-backs are vulnerable to clerical error or uncollected dues.
4. **The Need for Headless Verification**:
   - Developing and testing tournament formats, tie-breaker logic, and dispute workflows directly in browser UI components is slow, error-prone, and violates TableRun's **Pure Engine Architecture**.

A mechanism was required to simulate entire seasons and tournaments in sub-second time, modeling autonomous human behaviors, physical room constraints, and rule variations before live play begins.

---

## 2. Decision

We enacted the **Autonomous Role-Based Discrete-Event Swarm Simulation (DES) Subsystem** (`src/engine/swarm/`).

### Core Architectural Components

#### 1. Variable-Step Discrete-Event Timeline
Rather than polling or advancing in fixed time-slices (e.g. 16.6ms frame ticks), time advances in discrete jumps from one scheduled event to the next.
- Events are scheduled at specific virtual timestamps in milliseconds ($T$).
- An in-memory **Binary Min-Heap Priority Queue** (`MinHeapEventQueue`) schedules events in $O(\log N)$ time.
- **Monotonic Sequence Tie-Breaking**: Events with identical virtual timestamps are sorted by a monotonic 32-bit sequence counter ($seq$), strictly guaranteeing deterministic First-In, First-Out (FIFO) resolution across all JavaScript runtimes.

#### 2. Deterministic Mulberry32 PRNG with Hierarchical Stream Forking
All stochastic outcomes (shot potting, FargoRate variance, tilt drift, fatigue) derive from a deterministic 32-bit Mulberry32 PRNG.
- Stream states are isolated via **Hierarchical Stream Forking** (`root.fork('venue-1').fork('table-3')`) using MurmurHash3 derivation.
- Invariant: Forking a child stream does **NOT** advance or mutate the parent stream's state. A match on Table 1 will never disrupt the random sequence of Table 2.

#### 3. Autonomous Role-Based Agent Archetypes
Agents are implemented as finite state machines (FSM) implementing `BaseAgent`:
- **PlayerAgent**: Encapsulates FargoRate (200–850), APA skill level (2–7), shot speed variance, stamina degradation curves, and psychological tilt accumulation on misses.
- **CaptainAgent**: Lineup drafting, tactical mid-round substitutions, handicap calculations, and digital dual-signature attestation.
- **DirectorAgent**: Bracket seeding, digital table paging (60s response timeout), shot-clock officiating (30s shot / 60s break / 30s extension), and dispute arbitration.
- **VenueOperatorAgent**: Physical table maintenance, cloth wear coefficient tracking, and room capacity/noise shifts.
- **SpectatorAgent**: Crowd noise modulation, cheering on Earned Run Outs (EROs), and open-cry Calcutta auction bidding aggression.

#### 4. Environmental Topology & Venue Routing
- **TableEntity**: Models physical tables (7ft Bar Box, 8ft Pro, 9ft Tournament, 10ft Big Foot) with states (`AVAILABLE`, `IN_MATCH`, `WARMUP`, `MAINTENANCE`) and cumulative rack counters.
- **VenueRouter**: Dispatches round fixtures across multi-venue fleets, dynamically packing tables across varying venue capacities.
- **Strict BYE Invariant**: Teams or players assigned a BYE are strictly designated `tableNumber: null` and `tableId: null`, preventing phantom table lockups.

#### 5. Plug-and-Play League & Tournament Adapters
Decouples tournament formats from agent physics via `SimulationLeagueAdapter`:
- **Knockout**: Single and Double Elimination with Losers crossover and sudden-death `GRAND_FINALS_RESET`.
- **Champ's 8-Ball**: 3-player, 4-round, 12-rack match sheet with 10-point must scoring, handicap differentials, and feat detection (10-0 shutout, ERO, 8OB).
- **Rotation Pool**: 9-Ball & 10-Ball call-shot, 3-foul rule, and break push-outs.
- **Scotch Doubles**: 2-player alternating-shot mechanics with partner chemistry modifiers.
- **Calcutta Auction**: Gross/net purse calculations, house fee deductions, 50% player buy-back equity, and late-night chop rounding to bill denominations ($5 or $10).

#### 6. Three Execution Modalities
1. **Headless Monte Carlo**: Sub-second execution of 1,000+ brackets or seasons for statistical balance audits and finish-time projections.
2. **Step-by-Step Interactive**: Single event and single rack stepping with deep time-travel state snapshotting and rollback.
3. **Real-Time Variable Speed**: Time-scaled ticker (1x to 100x) bridging to Pinia (`useSwarmStore`) and Dexie.js for poolside tablet floorplan visualizers (`SwarmControlDeck.vue`, `SwarmFloorVisualizer.vue`).

---

## 3. Architectural Invariants

Every implementation within `src/engine/swarm/` must uphold these invariants:

1. **Zero Component Math**: Vue components are purely presentational. All handicap math, probability curves, payout splits, and bracket DAGs must reside in pure TypeScript engine functions.
2. **Offline-First Local SSOT**: The simulation operates 100% in-memory with zero network dependencies, bridging to Dexie.js (IndexedDB) for local persistence.
3. **Bit-Exact Determinism**: Given the same initial numeric seed, two simulation runs will produce the exact same sequence of events, scores, and payouts down to the millisecond.
4. **Poolside Touch Ergonomics**: All interactive simulation UI controls must meet or exceed **44 × 44px** hit targets for one-handed poolside tablet operation.
5. **ASTP Provenance Mandate**: All artifacts, UI decks, and documentation carry the official brand attribution: `⚡ ASTP • Another Stolen Thunda Product`.

---

## 4. Consequences

### Positive
- **Predictive Operational Intelligence**: Venues and TDs can forecast tournament end times, staffing requirements, and table revenue with 95% statistical confidence.
- **Instant Rule Balancing**: Eliminates months of trial-and-error by simulating thousands of handicap matchups in seconds.
- **Financial Auditability**: Models cash envelope dues ($20/team), player start fees, sub fees, and Calcutta payouts with zero cash discrepancies.
- **High Testability & Fast CI/CD**: 163 E2E test cases execute headlessly in Node.js via Vitest in under 200 milliseconds.
- **Disaster Recovery**: Validates emergency scenarios (e.g. table cloth tear requiring mid-match relocation) without losing match state.

### Negative
- **State Complexity**: Deep time-travel snapshotting requires serializable state snapshots across all agents, tables, and formats.
- **Event Taxonomy Governance**: Requires strict maintenance of event types in `types.ts` to prevent domain fragmentation.

---

## 5. Alternatives Considered

| Alternative | Rationale for Rejection |
|---|---|
| **Fixed-Timestep / Delta-Time Loop (60 FPS / setInterval)** | Wasteful CPU consumption. In cue sports, long deliberation intervals (e.g. 30–60s) would require thousands of empty frame ticks. Fixed-timestep also introduces non-determinism across different browser execution speeds. |
| **Actor Framework (Akka / Erlang / Comlink Web Workers)** | Overkill for in-memory simulation. Multi-threaded worker message passing introduces asynchronous non-determinism, serialization overhead, and prevents sub-second synchronous unit tests in Vitest. |
| **Spreadsheet / Static Macro Modeling** | Static math cannot capture emergent multi-agent dynamics: fatigue degradation, tilt accumulation, table queuing bottlenecks, referee interventions, or Calcutta bidding wars. |
| **DOM-Coupled Simulation in Vue Components** | Violates TableRun's **Pure Engine Architecture** and **Anti-God Component Rule**. Prevents running simulations headlessly in CLI or CI/CD pipelines. |

---

## 6. References & Prior Art
- **TableRun Project Specification**: `/PROJECT.md`
- **E2E Test Infrastructure**: `/TEST_INFRA.md` & `/TEST_READY.md`
- **LeagueRuleKit Architecture**: `docs/vault/03 - Technical Architecture/ADRs/ADR-013 Plug-and-Play LeagueRuleKit Architecture & White-Label Commercial Kits.md`
- **Champ's League Governance**: `docs/vault/03 - Technical Architecture/ADRs/ADR-011 Dual-Captain Match Governance, First-to-Login Captaincy & Real-Time Player Layout.md`
