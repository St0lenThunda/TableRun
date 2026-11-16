# TableRun Autonomous Swarm Simulation: Technical Architecture

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: AUTHORITATIVE SYSTEM ARCHITECTURE  
> **Package**: `src/engine/swarm/`  
> **Interface Standard**: `tests/e2e/swarm/contracts.ts` & `src/engine/swarm/core/types.ts`  

---

## 1. Architectural Philosophy & Layered Decomposition

The TableRun Swarm Simulation subsystem is architected as an **offline-first, headless Discrete-Event Simulation (DES)** engine written in 100% pure TypeScript. It strictly adheres to TableRun's core architectural tenets:
1. **Pure Engine Architecture (Zero Component Math)**: No domain math, handicap adjustments, bracket progressions, or probability evaluations may occur inside Vue components or UI templates. All physics and business logic reside in pure, side-effect-free engine modules.
2. **Deterministic Event Scheduling**: The simulation does not poll or rely on `setInterval` for its core physics. Time advances in discrete jumps between scheduled events via a binary min-heap priority queue.
3. **Hierarchical Random Stream Isolation**: Random state is partitioned into deterministic sub-streams (`root/venue/table/player`) using MurmurHash3 avalanche derivation, ensuring that activities in one match cannot perturb another match's random sequence.
4. **Local Single Source of Truth (SSOT)**: The `SimulationContext` serves as the in-memory aggregate root, with seamless bridges to Dexie.js (IndexedDB) and reactive Pinia stores (`useSwarmStore`).

```
+---------------------------------------------------------------------------------------+
|                                    LAYERED TOPOLOGY                                   |
+---------------------------------------------------------------------------------------+
|  Layer 6: UI & Presentation (Vue 3 + Tailwind CSS + Glassmorphism)                    |
|    - SwarmControlDeck.vue (>=44x44px controls, speed dial 1x-100x)                    |
|    - SwarmFloorVisualizer.vue (2D overhead pool hall floorplan)                       |
|    - SwarmStatsInspector.vue (Agent FargoRate, tilt gauge, stamina meters)           |
+---------------------------------------------------------------------------------------+
|  Layer 5: Reactive Bridge & Execution Runners                                          |
|    - useSwarmStore (Pinia store bridging engine state to Vue components)             |
|    - MonteCarloRunner (sub-second headless batch runner for balance audits)           |
|    - StepRunner (interactive single-event / single-rack debugger with rollback)       |
|    - RealtimeRunner (variable-speed virtual clock ticker)                             |
+---------------------------------------------------------------------------------------+
|  Layer 4: League & Tournament Format Adapters                                         |
|    - KnockoutAdapter (Single Elim, True Double Elim with Grand Finals Reset)          |
|    - ChampsLeagueAdapter (3-player, 4-round, 12-rack, 10-point must + differential)   |
|    - RotationPoolAdapter (9-Ball & 10-Ball call-shot, 3-foul rule, push-outs)         |
|    - ScotchDoublesAdapter (2-player alternating-shot with partner chemistry)          |
|    - CalcuttaAdapter (open-cry auction, 50% player buy-back equity, purse chops)      |
+---------------------------------------------------------------------------------------+
|  Layer 3: Environmental Topology & Venue Routing                                      |
|    - VenueEnvironment (table fleet, room capacity, ambient noise, license tiers)     |
|    - TableEntity (7ft Bar Box, 8ft Pro, 9ft Tournament, 10ft Big Foot, cloth wear)    |
|    - VenueRouter (inter-venue fixture routing, dynamic table packing, BYE invariant)  |
+---------------------------------------------------------------------------------------+
|  Layer 2: Autonomous Agent Swarm                                                      |
|    - BaseAgent (lifecycle, finite state machine, handleEvent, snapshot/restore)       |
|    - PlayerAgent (FargoRate 200-850, APA 2-7, shot speed variance, stamina, tilt)    |
|    - CaptainAgent (lineup submission, tactical mid-round subs, dual signatures)       |
|    - DirectorAgent (bracket seeding, automated table pager, shot clock arbitration)   |
|    - VenueOperatorAgent (table maintenance, cloth wear tracking, noise shifts)        |
|    - SpectatorAgent (crowd noise, cheering EROs, Calcutta auction bidding)            |
+---------------------------------------------------------------------------------------+
|  Layer 1: Core Discrete-Event Engine (DES)                                            |
|    - MinHeapEventQueue (O(log N) min-heap, monotonic sequence tie-breaking)          |
|    - Mulberry32PRNG (32-bit integer arithmetic, MurmurHash3 stream forking)           |
|    - SwarmSimulationContext (authoritative world state aggregate & time-travel)       |
|    - Standard Event Taxonomy (structured event types across all domain activities)     |
+---------------------------------------------------------------------------------------+
```

---

## 2. Agent Role Hierarchy & Behavior Taxonomy

Autonomous agents in the TableRun swarm are modeled as event-driven finite state machines (FSM). All agents implement the `BaseAgent` contract:

```typescript
export interface BaseAgent {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  getStateSnapshot(): AgentStateSnapshot;
  restoreStateSnapshot?(snapshot: AgentStateSnapshot): void;
}
```

### Agent Role Relationship Diagram

```mermaid
classDiagram
    class BaseAgent {
        <<interface>>
        +string id
        +AgentRole role
        +string name
        +handleEvent(event, context) SimulationEvent[]
        +getStateSnapshot() AgentStateSnapshot
        +restoreStateSnapshot(snapshot) void
    }

    class PlayerAgent {
        +number fargoRate
        +number apaLevel
        +number shotSpeedSec
        +number stamina
        +number tilt
        +calculatePotProbability(targetBall) number
        +handleTablePagerAlert() SimulationEvent[]
        +executeShot() SimulationEvent[]
    }

    class CaptainAgent {
        +string teamId
        +draftLineup(roster, opponentRoster) Lineup
        +proposeSubstitution(outPlayerId, inPlayerId) SimulationEvent[]
        +signMatchSheet(matchId, digitalAttestation) SimulationEvent[]
        +proposeChangingOfTheGuard(newCaptainId) SimulationEvent[]
    }

    class DirectorAgent {
        +seedBracket(teams, format) Bracket
        +dispatchTablePager(matchId, tableId) SimulationEvent[]
        +enforceShotClock(matchId) SimulationEvent[]
        +arbitrateDispute(disputeEvent) SimulationEvent[]
    }

    class VenueOperatorAgent {
        +string venueId
        +monitorClothWear(tableId) number
        +triggerMaintenance(tableId) SimulationEvent[]
        +adjustAmbientNoise(occupancy) void
    }

    class SpectatorAgent {
        +number biddingAggression
        +number maxBudget
        +placeCalcuttaBid(lotId, currentBid) SimulationEvent[]
        +reactToShot(isERO, isFoul) SimulationEvent[]
    }

    BaseAgent <|-- PlayerAgent
    BaseAgent <|-- CaptainAgent
    BaseAgent <|-- DirectorAgent
    BaseAgent <|-- VenueOperatorAgent
    BaseAgent <|-- SpectatorAgent
```

### Agent State Transition Lifecycles

1. **Player Agent**:
   - `IDLE` -> receives `PLAYER_CALLED_TO_TABLE` -> transitions to `WAITING` (60s digital pager countdown).
   - Responds with `PLAYER_CONFIRMED_ARRIVAL` within 60s -> transitions to `ACTIVE` on assigned table.
   - During match: Executes shots. Successful balls maintain stamina; consecutive misses or scratch fouls elevate `tilt` (0.0 to 1.0), which degrades subsequent potting probability.
   - Long matches (>2 hours) degrade `stamina` according to non-linear curve:
     $$\text{Stamina}(t) = \text{Stamina}_0 \cdot e^{-0.05 \cdot t_{\text{hours}}}$$

2. **Captain Agent**:
   - Analyzes opponent roster and optimizes round lineup.
   - Emits `LINEUP_SUBMITTED` and requires counterpart captain signature via `CAPTAIN_DUAL_SIGNATURE`.
   - Authorizes tactical substitutions and executes "Changing of the Guard" if stepping down during long tournaments.

3. **Tournament Director Agent**:
   - Monitors match elapsed times and enforces automated 30-second shot clocks (with 60-second break clocks and one 30-second extension bank per rack).
   - In the event of a rule dispute (`DISPUTE_RAISED`), intervenes to issue binding rulings (`DISPUTE_RESOLVED`).

---

## 3. Discrete-Event Scheduling & Priority Event Queue

Unlike games or physics simulations that advance in fixed delta-time slices (e.g. 60 FPS / 16.6ms ticks), TableRun uses a **Variable-Step Discrete-Event Simulation (DES)** model. 

If two players take 35 seconds to deliberate between shots, the engine does not execute 2,100 empty frames. It jumps the virtual clock directly from timestamp $T_1$ to $T_1 + 35,000\text{ms}$.

### Binary Min-Heap Mechanics & Monotonic Tie-Breaking
The `MinHeapEventQueue` is structured as a binary min-heap backed by a contiguous TypeScript array:
- **Parent-Child Invariant**: For any index $i$, $\text{timestamp}(\text{parent}) \le \text{timestamp}(\text{child})$.
- **Monotonic Sequence Tie-Breaking**: When two events have the identical virtual timestamp (e.g. two tables completing racks at $T = 180,000\text{ms}$), ties are resolved using a 32-bit monotonically increasing sequence number ($seq$). This strictly preserves FIFO order and guarantees bit-exact determinism regardless of JavaScript engine implementation.

$$\text{Compare}(A, B) = \begin{cases} -1 & \text{if } A.timestamp < B.timestamp \\ 1 & \text{if } A.timestamp > B.timestamp \\ -1 & \text{if } A.timestamp = B.timestamp \land A.seq < B.seq \\ 1 & \text{if } A.timestamp = B.timestamp \land A.seq > B.seq \\ 0 & \text{otherwise} \end{cases}$$

### Event Dispatch Lifecycle Diagram

```mermaid
sequenceDiagram
    autonumber
    participant App as Runner / Store
    participant Context as SimulationContext
    participant Heap as MinHeapEventQueue
    participant Agent as BaseAgent (Player/Captain)
    participant Adapter as LeagueAdapter

    App->>Context: step()
    Context->>Heap: pop()
    Heap-->>Context: earliestEvent (Timestamp T)
    Note over Context: Update Virtual Clock: currentTimestamp = T
    
    Context->>Context: Notify Event Bus Observers
    
    alt Target is Agent
        Context->>Agent: handleEvent(event, context)
        Agent-->>Context: newlySpawnedEvents[]
    else Target is Format Adapter
        Context->>Adapter: handleEvent(event, context)
        Adapter-->>Context: newlySpawnedEvents[]
    end

    loop For each spawned event
        Context->>Heap: push(spawnedEvent)
        Note over Heap: Sift-up in O(log N) with seq++
    end

    Context-->>App: StepResult (event, currentTimestamp, queueSize)
```

---

## 4. Multi-Venue Topology, Travel Routing & Table Packing

TableRun supports multi-venue traveling leagues where matches take place across a network of venues differing in table count, table size, and room capacity.

### Environmental Entities
- **VenueEnvironment**: Represents a physical pool hall or sports bar with ambient noise levels, bar capacity, and an inventory of tables.
- **TableEntity**: Models an individual table:
  - Sizes: `7ft` (Bar Box), `8ft` (Pro-8), `9ft` (Tournament Regulation), `10ft` (Big Foot).
  - States: `AVAILABLE`, `IN_MATCH`, `WARMUP`, `RESERVED`, `MAINTENANCE`.
  - Telemetry: Tracks `clothWear` and `racksPlayedCount`.
- **VenueRouter**: Dispatches fixtures across physical venue tables while satisfying home/away balance and the strict **BYE Table Invariant**.

### The BYE Table Invariant
In round-robin or Swiss tournaments with an odd number of teams, one team or player receives a BYE each round.
- **Strict Rule**: A BYE fixture MUST NOT allocate physical table resources.
- **Data Invariant**: Any fixture marked `isBye: true` or possessing a null opponent is assigned `tableNumber: null` and `tableId: null`. The physical table remains in the `AVAILABLE` pool for other matches.

### Multi-Venue Table Dispatch & Relocation Flow

```mermaid
flowchart TD
    Start([Round Fixtures Generated]) --> CheckBye{Is Fixture a BYE?}
    
    CheckBye -- Yes --> AssignBye[Assign tableNumber: null<br/>Mark Fixture Completed]
    AssignBye --> Done([Next Fixture])
    
    CheckBye -- No --> ResolveVenue[Identify Home Venue ID]
    ResolveVenue --> QueryTables[Query Venue.getAvailableTables]
    
    QueryTables --> HasTable{Available Table Exists?}
    HasTable -- Yes --> OccupyTable[Set Table State: IN_MATCH<br/>Assign tableNumber to Fixture]
    OccupyTable --> DispatchPager[Emit PLAYER_CALLED_TO_TABLE<br/>Start 60s Digital Pager]
    DispatchPager --> PlayMatch[Simulate Match Racks]
    
    HasTable -- No --> QueueFixture[Enqueue Fixture in Pending Queue<br/>Wait for TABLE_LIBERATED]
    QueueFixture --> QueryTables
    
    PlayMatch --> TearCheck{Cloth Tear or Defect?}
    TearCheck -- Yes --> Relocate[Trigger TABLE_RELOCATED<br/>Transfer match to backup table<br/>Preserve match score & rack state]
    Relocate --> PlayMatch
    
    TearCheck -- No --> MatchDone[Match Completed]
    MatchDone --> Liberate[Table liberated -> Set State: AVAILABLE]
    Liberate --> TriggerPending[Dispatch Next Pending Fixture]
    TriggerPending --> Done
```

---

## 5. League & Tournament Format Adapters

The engine decouples tournament rules from agent behaviors via the `SimulationLeagueAdapter` interface.

```typescript
export interface SimulationLeagueAdapter {
  readonly format: string;
  initialize(config: LeagueConfig, context: SimulationContext): void;
  simulateRack(matchId: string, context: SimulationContext): RackResult;
  isMatchComplete(matchId: string, context: SimulationContext): boolean;
  onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];
}
```

### Supported Format Specifications

1. **Knockout Bracket Adapter (Single & Double Elimination)**:
   - Evaluates power-of-2 seeds, handles BYE placements.
   - Double Elimination features Winners and Losers brackets with Losers crossover routing.
   - **Grand Finals Reset Invariant**: If the Losers bracket champion defeats the undefeated Winners bracket champion in the first Grand Finals match, the adapter dynamically schedules a sudden-death `GRAND_FINALS_RESET` match.

2. **Champ's 8-Ball League Adapter**:
   - 3-player teams, 4 rounds, 12 total individual racks.
   - **10-Point Must Scoring**: Winning player receives 10 points. Losing player receives 1 point per object ball legally potted (0 to 7 points), clamped to $[0, 10]$.
   - **Handicap Differential**: Sums team handicaps; lower-rated team receives handicap bonus points added directly to their match total.
   - **Achievement Feats**: Automatically detects and awards feat badges: ERO (Earned Run Out / Break and Run), 10-0 Shutout, and 8-Ball on the Break.

3. **Rotation Pool Adapter (9-Ball & 10-Ball)**:
   - Rotational potting orders (lowest numbered ball first).
   - Simulates push-outs on break shots, the 3-consecutive-foul loss rule, and call-shot pocket validation in 10-Ball.

4. **Scotch Doubles Adapter**:
   - Two-player teams playing alternating shots within the same inning.
   - Models **Partner Chemistry Modifiers**: High chemistry increases shot consistency; low chemistry or captain friction accelerates tilt upon partner scratches.

5. **Calcutta Auction & Purse Adapter**:
   - Multi-agent open-cry auction block prior to tournament start.
   - Calculates gross auction purse, applies configurable house fee (e.g. 10%), and computes net prize pool.
   - **50% Player Equity Rule**: Players possess the irrevocable right to purchase 50% of their winning Calcutta bid within 15 minutes of auction close.
   - **Late-Night Chop Math**: When the final 2, 3, or 4 players agree to chop the purse at 2:00 AM, the adapter calculates proportional or ICM (Independent Chip Model) chops rounded cleanly to bill denominations ($5 or $10 bills).

---

## 6. Time-Travel State Snapshots & Deterministic Rewind

For interactive debugging, tournament appeals, and replay analysis, `SimulationContext` implements deep, immutable state snapshotting:

```mermaid
graph LR
    subgraph Active Simulation
        Clock[Virtual Clock: 14:32.100]
        PRNGState[Root PRNG State: 0x8a3f91]
        Queue[Min-Heap: 42 pending events]
        Agents[Agents Map: Fargo, Stamina, Tilt]
        Tables[Tables Map: Status, Wear]
    end

    ActiveSimulation -->|createSnapshot| SnapshotObject[SimulationContextSnapshot]

    subgraph Serialized Snapshot
        SnapshotObject --> SClock[Timestamp: 872100ms]
        SnapshotObject --> SPRNG[rootPrngState & streamStates]
        SnapshotObject --> SQueue[Cloned EventQueueItems]
        SnapshotObject --> SAgentData[Serialized Agent Snapshots]
        SnapshotObject --> STableData[Serialized Table Snapshots]
        SnapshotObject --> SMetrics[SimulationMetrics]
    end

    SnapshotObject -->|restoreSnapshot| RestoredSimulation[Identical Bit-Exact State]
```

### Snapshot Guarantees
- **O(1) PRNG Restoration**: Restores exact 32-bit PRNG states across root and all forked streams.
- **Heap Queue Reconstruction**: Re-populates the min-heap while preserving sequence counters so future event ordering is bit-exact.
- **Zero Memory Leaks**: State snapshots contain plain JSON-serializable primitives and array clones, preventing retained closures or circular references.
