# TableRun Autonomous Swarm Simulation: System Overview & Executive Narrative

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: AUTHORITATIVE SPECIFICATION & EXECUTIVE BRIEF  
> **Target Audience**: Pool Hall Owners, League Operators, Tournament Directors, Software Engineers  
> **Subsystem**: Discrete-Event Role-Based Swarm Simulation (`src/engine/swarm/`)  

---

## 1. Executive Summary: The Flight Simulator for Cue Sports

Operating cue-sports leagues and tournaments across multiple venues is notoriously complex. Tournament directors (TDs), pool hall operators, and league franchise managers routinely battle a predictable cascade of friction:
- **Table Bottlenecks & Drifting Schedules**: Tournaments scheduled to finish at 11:00 PM drag on past 2:30 AM due to unanticipated table deadlocks or slow rotation matches.
- **Handicap Volatility & Mismatches**: Unbalanced division rosters trigger player frustration, disputes, and seasonal attrition.
- **Financial Leakage & Dues Accounting Chaos**: Envelopes of cash dues go unrecorded, substitute player fees are overlooked, and Calcutta auction buy-backs spark late-night arguments.
- **Multi-Venue Coordination Nightmares**: Traveling leagues with uneven table allocations (e.g., a 2-table tavern playing a 6-table pool hall) face severe room overcrowding or empty tables.

**TableRun Swarm Simulation** solves this by providing a **high-fidelity, discrete-event digital twin (flight simulator) for cue sports**. 

Before launching a 14-week traveling league or a 64-player double-elimination Calcutta tournament, operators can simulate the entire event in **under 200 milliseconds**. The engine populates virtual pool halls with autonomous agents—each with simulated FargoRates, fatigue degradation, psychological tilt, and rule adherence—allowing organizers to stress-test table packing, financial payouts, schedule feasibility, and dispute workflows before opening their doors.

```
+-------------------------------------------------------------------------------+
|                       TABLERUN SWARM SIMULATION SUITE                         |
+-------------------------------------------------------------------------------+
|                                                                               |
|   +-----------------------+     +-------------------+     +---------------+   |
|   | 1. Autonomous Agents  |     | 2. Multi-Venue    |     | 3. Competition|   |
|   |   - Players (Fargo)   |     |    Topology       |     |    Adapters   |   |
|   |   - Captains (Lineup) | <-> |   - 7ft/8ft/9ft   | <-> |   - Knockout  |   |
|   |   - Directors (Clock) |     |   - Cloth Wear    |     |   - Champs    |   |
|   |   - Venue Operators   |     |   - Table Packing |     |   - Rotation  |   |
|   |   - Calcutta Bidders  |     |   - Inter-Travel  |     |   - Calcutta  |   |
|   +-----------------------+     +-------------------+     +---------------+   |
|                               |                                               |
|                               v                                               |
|       +---------------------------------------------------------------+       |
|       |         Deterministic Discrete-Event Engine (DES)             |       |
|       |     - Mulberry32 PRNG with Hierarchical Stream Forking        |       |
|       |     - Binary Min-Heap Priority Queue (Monotonic FIFO)         |       |
|       |     - Deep Time-Travel Snapshots & State Rollback             |       |
|       +---------------------------------------------------------------+       |
|                               |                                               |
|         +---------------------+---------------------+                         |
|         v                                           v                         |
|   +---------------------------+       +---------------------------+           |
|   | Headless Monte Carlo Mode |       | Real-Time Visualizer Deck |           |
|   | Sub-second season audit   |       | 44x44px poolside tablet   |           |
|   +---------------------------+       +---------------------------+           |
+-------------------------------------------------------------------------------+
```

---

## 2. Core Value Propositions

### For Pool Hall Owners & Venue Operators
- **Maximize Table Yield ($/sq ft/hr)**: Eliminates dead table time between matches by modeling optimal queue dispatching. A 12-table room saving 15 minutes of idle time per table recovers 3 table-hours per league night—generating **$45–$90 in additional table revenue plus increased food & beverage dwell sales**.
- **Cloth Wear & Preventive Maintenance Telemetry**: Tracks cumulative racks played per table and simulates cloth wear coefficients, giving operators predictive alerts before cloth degradation hurts play quality.
- **Capacity & Room Atmosphere Planning**: Models crowd noise shifts, spectator surges during Calcutta auctions, and peak occupancy so bar managers can staff accordingly.

### For Tournament Directors & League Coordinators
- **Predictive Schedule Accuracy**: Run 1,000 Monte Carlo iterations of a 32-player double-elimination tournament to determine the exact 95th-percentile finish time. Never get surprised by a 3:00 AM championship reset.
- **Automated Shot Clock & Dispute Mitigation**: Officiate matches with automated 30s/60s shot clocks and extension banks. The simulation models referee interventions and director dispute resolution protocols.
- **Air-Tight Financial & Calcutta Integrity**: Calculate gross purses, 10%–15% house cuts, 50% player equity buy-backs, and late-night chop proposals down to the exact dollar with zero rounding ambiguities.

### For Team Captains & Players
- **Transparent Dual-Signature Match Governance**: Simulates digital captain approval for round lineups, tactical mid-match substitutions, and score attestation.
- **Fair Play & Handicap Balance**: Accurately simulates BCA/APA race thresholds, 10-point must scoring, and handicap differentials to verify competitive parity across all divisions.
- **Psychological & Physical Realism**: Players aren't static numbers; their potting probabilities adjust dynamically according to FargoRate, accumulated physical fatigue over 5-hour tournaments, and tilt accumulation following missed shots.

---

## 3. The 15-Feature Capability Matrix

The TableRun Swarm Simulation implements 15 core capabilities cataloged during domain research:

| # | Feature | Architectural Description | Operational Value |
|---|---|---|---|
| **1** | **Deterministic Seeded PRNG** | 32-bit Mulberry32 PRNG generating uniform floats, integers, and Box-Muller Gaussian distributions. | Bit-exact reproducibility. Any simulation run can be replayed identically by providing the same numeric seed. |
| **2** | **Hierarchical Stream Forking** | Parent streams spawn child PRNGs (`root.fork('venue').fork('table')`) without advancing parent state. | Eliminates cross-stream interference; actions on Table 1 never disrupt the random sequence of Table 2. |
| **3** | **Min-Heap Priority Event Queue** | O(log N) binary min-heap sorted by virtual timestamp with monotonic FIFO tie-breaking. | Sub-millisecond event scheduling capable of processing >50,000 events/sec in memory. |
| **4** | **Authoritative World State** | Central `SimulationContext` aggregate holding virtual clock, registries, and rolling history buffers. | Unified Single Source of Truth (SSOT) adhering to TableRun's offline-first architecture. |
| **5** | **Structured Event Taxonomy** | Standardized events across `VENUE`, `MATCH`, `SHOT`, `DUES`, `DISPUTE`, and `CALCUTTA`. | Extensible, type-safe event bus with wildcard and entity-filtered subscriptions. |
| **6** | **Player Agent Archetype** | Models FargoRate (200–850), APA skill levels (2–7), shot speed variance, stamina, and tilt. | Authentic player behavior reflecting real-world skill differentials, mental fatigue, and choke factors. |
| **7** | **Team Captain Archetype** | Lineup drafting, tactical substitutions, handicap calculations, and digital dual-signatures. | Models league governance, preventing unauthorized roster manipulation and phantom player entries. |
| **8** | **Tournament Director Archetype** | Bracket seeding, table paging, shot-clock monitoring, and dispute arbitration. | Validates automated tournament desk operations and guarantees dispute resolution paths. |
| **9** | **Venue Operator & Physical Tables** | Physical table models (7ft, 8ft, 9ft, 10ft) with operational state machines and cloth wear tracking. | Simulates physical hall constraints and preventive maintenance cycles. |
| **10** | **Multi-Venue Travel Router** | Inter-venue fixture scheduling with home/away balancing and dynamic table packing across fleet. | Manages traveling leagues where matches are spread across taverns and commercial pool halls. |
| **11** | **Strict BYE Invariant** | Automatic detection of BYE fixtures ensuring `tableNumber: null` without allocating physical tables. | Eliminates ghost table allocations and schedule stalling when odd numbers of teams compete. |
| **12** | **Full Elimination Formats** | Single Elimination, True Double Elimination with Losers crossover and Grand Finals Reset. | Flawless tournament brackets including the rare but critical Grand Finals Reset match. |
| **13** | **Multi-League Rule Adapters** | Champ's 8-Ball (10-Point Must & differentials), Rotation Pool (9/10-ball), and Scotch Doubles. | Plug-and-play support for any cue-sports rule set without rewriting core engine logic. |
| **14** | **Calcutta Auction & Chop Engine** | Open-cry multi-agent bidding, 50% player equity buy-backs, and late-night chop splits. | Models high-stakes auction dynamics and guarantees mathematically sound purse disbursements. |
| **15** | **Touch-First Control & Floorplan** | Mobile-first visualizer deck and 2D floorplan with >=44x44px controls and zero component math. | Poolside tablet operation designed for one-handed use in low-light pool hall environments. |

---

## 4. Execution Modalities

TableRun Swarm Simulation supports three execution modalities tailored for different use cases:

```
+-----------------------------------------------------------------------------------+
|                            THREE EXECUTION MODALITIES                             |
+--------------------------+------------------------------+-------------------------+
|   1. Headless Monte Carlo|    2. Step-by-Step Interactive|   3. Real-Time Variable |
|                          |                              |      Speed Visualizer   |
+--------------------------+------------------------------+-------------------------+
| - Headless Node / Vitest | - Developer & TD debugging   | - Reactive Pinia store  |
| - 100x+ real-time speed  | - Single event / rack step   | - 1x to 100x speed dial |
| - Sub-second seasons     | - Time-travel rewind         | - 2D overhead floorplan |
| - Batch balance analysis | - State diffing & inspection | - Poolside touch UI     |
+--------------------------+------------------------------+-------------------------+
```

1. **Headless Monte Carlo Mode**:
   - Executes full 14-week seasons or 64-player brackets in hundreds of milliseconds.
   - Used in automated CI/CD pipelines, balance testing, and schedule optimization.
   - Operates 100% decoupled from the browser DOM.

2. **Step-by-Step Interactive Mode**:
   - Enables tournament directors and engineers to step forward or backward one event or rack at a time.
   - Inspects internal agent states (e.g., Fargo probability, accumulated tilt, stamina drain).
   - Instant rollback via deep immutable state snapshots (`createSnapshot` and `restoreSnapshot`).

3. **Real-Time Variable Speed Mode**:
   - Runs a clock ticker scaling from real-time (1x) up to 100x accelerated speed.
   - Bridges simulation events to the reactive `useSwarmStore` Pinia bridge and Dexie.js local database.
   - Drives poolside tablet displays (`SwarmControlDeck`, `SwarmFloorVisualizer`, `SwarmStatsInspector`) with high-contrast, dark-mode ergonomics.

---

## 5. Architectural & Domain Invariants

TableRun Swarm Simulation is engineered to satisfy the rigorous technical constraints defined in `PROJECT.md` and `GEMINI.md`:

- **Pure Engine Architecture (Zero Component Math)**: UI components are strictly presentational. All handicap math, ball potting probabilities, tournament progression, and purse calculations reside inside pure TypeScript engine functions.
- **Offline-First Local SSOT**: The simulation operates seamlessly in airplane mode or basements with zero internet connectivity. State is persisted locally via Dexie.js IndexedDB.
- **Bit-Exact Determinism**: Two simulations run with the identical master seed produce the exact same sequence of shots, scores, fouls, and payouts—guaranteed.
- **Poolside Touch Ergonomics**: All interactive UI elements have hit targets of at least **44 × 44px**, allowing referees and players to control the simulation with one hand while holding a cue stick.
- **ASTP Provenance Mandate**: Proudly developed under the Stolen Thunda umbrella, bearing the official ASTP brand badge.

---

## 6. Document Suite Navigation

For in-depth exploration of the swarm simulation subsystem, refer to the companion documents:

- **[ARCHITECTURE.md](./ARCHITECTURE.md)**: System topology, layer decomposition, data flow, and Mermaid flowcharts.
- **[ENGINE_WALKTHROUGH.md](./ENGINE_WALKTHROUGH.md)**: Line-by-line breakdown of `src/engine/swarm/core/*` and the 5-tier test harness.
- **[ADR-014: Discrete-Event Swarm Simulation](./ADR-014-discrete-event-swarm-simulation.md)**: Architectural Decision Record detailing rationale, trade-offs, and rejected alternatives.
- **[API_REFERENCE.md](./API_REFERENCE.md)**: Comprehensive contracts, classes, methods, and event taxonomies.
- **[DEVELOPER_AND_DEMO_GUIDE.md](./DEVELOPER_AND_DEMO_GUIDE.md)**: Practical developer onboarding, custom adapter tutorial, and stakeholder demo scripts.
- **[MARKETING_AND_FAQ.md](./MARKETING_AND_FAQ.md)**: Competitive battle cards, commercial ROI calculations, and common questions.
