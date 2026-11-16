# TableRun Swarm Simulation: Complete API Reference

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: AUTHORITATIVE API SPECIFICATION  
> **Package**: `src/engine/swarm/`  
> **Source Files**: `src/engine/swarm/core/types.ts` & `tests/e2e/swarm/contracts.ts`  

---

## 1. Overview & Type System Design

The TableRun Swarm Simulation API is designed under **Strict Educational Codebase Standards**:
- **Strict `no-any` Rule**: All types, event payloads, and registry structures use typed generics and discriminated unions.
- **Zero Component Math**: Every algorithm and calculation is encapsulated in pure TypeScript contracts.
- **Bit-Exact Determinism**: Contracts support deep cloning, serialization, and state restoration for time-travel debugging.

---

## 2. Core DES & PRNG API

### 2.1 `PRNG` Interface & `Mulberry32PRNG`

The `PRNG` contract defines a 32-bit pseudo-random stream with hierarchical stream derivation.

```typescript
export interface PRNG {
  readonly streamId?: string;
  readonly path?: string;

  next(): number;
  nextInt(min: number, max: number): number;
  nextFloat(min: number, max: number): number;
  nextBoolean?(probability?: number): boolean;
  nextGaussian?(mean?: number, stdDev?: number): number;
  pick?<T>(items: readonly T[]): T;
  shuffle?<T>(items: readonly T[]): T[];

  fork(childStreamId: string): PRNG;
  getState(): number;
  setState(state: number): void;
}
```

#### Method Details

- **`next(): number`**: Generates a uniform float in the half-open interval $[0, 1)$.
- **`nextInt(min: number, max: number): number`**: Generates an integer in the closed interval $[\text{min}, \text{max}]$. Throws `RangeError` if $\text{min} > \text{max}$.
- **`nextFloat(min: number, max: number): number`**: Generates a float in the half-open interval $[\text{min}, \text{max})$.
- **`nextBoolean(probability = 0.5): boolean`**: Returns `true` with the given probability (0.0 to 1.0).
- **`nextGaussian(mean = 0, stdDev = 1): number`**: Generates a normally distributed float using the Box-Muller transform.
- **`pick<T>(items: readonly T[]): T`**: Uniformly selects a random element from a non-empty array.
- **`shuffle<T>(items: readonly T[]): T[]`**: Returns a new array with elements shuffled via Fisher-Yates algorithm. Does not mutate the source array.
- **`fork(childStreamId: string): PRNG`**: Derives an independent child PRNG stream using MurmurHash3 avalanche mixing. **Invariant**: Calling `fork()` does not alter or advance the parent PRNG state.
- **`getState(): number` / `setState(state: number): void`**: Retrieves or restores the 32-bit unsigned integer state for snapshots.

#### Example Usage
```typescript
import { Mulberry32PRNG, createPRNG } from 'src/engine/swarm/core/prng';

// Initialize with numeric master seed
const rootPrng = createPRNG(42, 'root');

// Fork isolated sub-streams for different pool tables
const table1Prng = rootPrng.fork('table-1');
const table2Prng = rootPrng.fork('table-2');

const roll = table1Prng.nextInt(1, 10); // e.g. 7
const shotDeviation = table1Prng.nextGaussian(0, 0.05); // normally distributed angle
```

---

### 2.2 `SimulationEvent` & Event Taxonomy

Discrete events are scheduled on the virtual timeline:

```typescript
export interface SimulationEvent<TPayload = Record<string, unknown>> {
  readonly id: string;
  readonly timestamp: number;
  readonly type: SimulationEventType;
  readonly targetId: string;
  readonly payload: TPayload;
  readonly sequence?: number;
  readonly sequenceNumber?: number;
  readonly sourceId?: string;
  readonly priority?: number;
}
```

#### Standard Event Taxonomy (`StandardSimulationEventType`)

| Category | Standard Event Types |
|---|---|
| **Lifecycle** | `SIM_START`, `SIM_PAUSE`, `SIM_RESUME`, `SIM_STOP`, `SIM_TICK`, `SIMULATION_INITIALIZED`, `SIMULATION_CONCLUDED`, `SIMULATION_SNAPSHOT_CREATED`, `SIMULATION_SNAPSHOT_RESTORED` |
| **Venue & Table** | `VENUE_DOORS_OPEN`, `VENUE_NOISE_SHIFT`, `VENUE_CAPACITY_LIMIT`, `TABLE_AVAILABLE`, `TABLE_ASSIGNED`, `TABLE_LIBERATED`, `TABLE_MAINTENANCE_START`, `TABLE_MAINTENANCE_COMPLETED`, `TABLE_RELOCATED` |
| **Player Dynamics** | `PLAYER_ARRIVED`, `PLAYER_CHECK_IN`, `PLAYER_CALLED_TO_TABLE`, `PLAYER_CONFIRMED_ARRIVAL`, `PLAYER_CALL_TIMEOUT`, `PLAYER_FATIGUE_UPDATE`, `PLAYER_TILT_UPDATE` |
| **Match & Shot** | `MATCH_START`, `MATCH_COMPLETED`, `MATCH_SCORE_UPDATE`, `RACK_START`, `RACK_COMPLETED`, `SHOT_CALL`, `SHOT_EXECUTED`, `BALL_POCKETED`, `SAFETY_PLAYED`, `FOUL_CALLED`, `BALL_IN_HAND_AWARDED` |
| **Shot Clock** | `SHOT_CLOCK_STARTED`, `SHOT_CLOCK_WARNING`, `SHOT_CLOCK_EXTENSION`, `SHOT_CLOCK_EXPIRED`, `TIME_FOUL_CALLED` |
| **Governance** | `LINEUP_DRAFTED`, `LINEUP_SUBMITTED`, `SUBSTITUTION_REQUESTED`, `SUBSTITUTION_RESOLVED`, `CAPTAIN_SIGNATURE_SUBMITTED`, `CAPTAIN_DUAL_SIGNATURE`, `CHANGING_OF_THE_GUARD_PROPOSED` |
| **Bracket** | `BRACKET_SEEDED`, `BRACKET_MATCH_READY`, `BRACKET_ADVANCED`, `LOSERS_CROSSOVER_ROUTED`, `GRAND_FINALS_RESET`, `TOURNAMENT_COMPLETED` |
| **Financial & Calcutta** | `DUES_ENVELOPE_COLLECTED`, `PLAYER_FEE_COLLECTED`, `CALCUTTA_AUCTION_START`, `CALCUTTA_BID_PLACED`, `CALCUTTA_LOT_SOLD`, `CALCUTTA_BUYBACK_EXERCISED`, `PRIZE_CHOP_EXECUTED` |
| **Disputes** | `DISPUTE_RAISED`, `DIRECTOR_INTERVENTION`, `DISPUTE_RESOLVED` |

---

### 2.3 `EventQueue` Interface & `MinHeapEventQueue`

Binary min-heap priority queue ordered by virtual timestamp with monotonic sequence tie-breaking.

```typescript
export interface EventQueue {
  push(event: SimulationEvent): void;
  pushAll(events: SimulationEvent[]): void;
  pop(): SimulationEvent | undefined;
  peek(): SimulationEvent | undefined;
  peekTimestamp(): number | undefined;
  size(): number;
  isEmpty(): boolean;
  clear(): void;
  toArray(): SimulationEvent[];
  drain(): SimulationEvent[];
  removeById(id: string): boolean;
  getSnapshot(): EventQueueSnapshot;
  restoreSnapshot(snapshot: EventQueueSnapshot): void;
}
```

---

### 2.4 `SimulationContext` Interface & `SwarmSimulationContext`

The central authoritative world aggregate managing clock, registries, and scheduling.

```typescript
export interface SimulationContext {
  // Clock & Time
  currentTimestamp: number;
  readonly startTimestamp: number;
  readonly elapsedVirtualMs: number;
  formatVirtualTime(): string;

  // PRNG
  readonly prng: PRNG;
  readonly rootPrng: PRNG;
  getPrng(streamId?: string): PRNG;
  getPrngStream(category: string, entityId: string): PRNG;

  // Event Scheduling
  readonly eventQueue: EventQueue;
  schedule<T = Record<string, unknown>>(
    type: SimulationEventType,
    targetId: string,
    delayMs: number,
    payload?: T,
    sourceId?: string
  ): SimulationEvent<T>;
  scheduleAt<T = Record<string, unknown>>(
    type: SimulationEventType,
    targetId: string,
    timestamp: number,
    payload?: T,
    sourceId?: string
  ): SimulationEvent<T>;
  scheduleEvent(event: SimulationEvent): void;
  scheduleEvents(events: SimulationEvent[]): void;
  scheduleAfter(delayMs: number, eventData: Omit<SimulationEvent, 'timestamp'>): SimulationEvent;
  cancelEvents(predicate: (event: SimulationEvent) => boolean): number;

  // Discrete Execution
  step(): StepResult;
  stepUntil(
    predicate: (event: SimulationEvent) => boolean,
    maxEvents?: number
  ): { processedCount: number; lastEvent: SimulationEvent | null };
  advanceTimeTo(
    targetTimestamp: number,
    maxEvents?: number
  ): { processedCount: number; reachedTimestamp: number };

  // Registries
  readonly agents: Map<string, BaseAgent>;
  readonly venues: Map<string, VenueEnvironment>;
  readonly tables: Map<string, TableEntity>;
  readonly fixtures: Map<string, Fixture>;
  readonly leagues: Map<string, SimulationLeagueAdapter>;

  registerAgent(agent: BaseAgent): void;
  unregisterAgent(agentId: string): boolean;
  getAgent<T extends BaseAgent = BaseAgent>(agentId: string): T | undefined;
  getAgentsByRole(role: AgentRole): BaseAgent[];

  registerVenue(venue: VenueEnvironment): void;
  getVenue(venueId: string): VenueEnvironment | undefined;

  registerTable(table: TableEntity): void;
  getTable(tableId: string): TableEntity | undefined;
  getAvailableTables(venueId?: string): TableEntity[];

  registerLeague(leagueId: string, adapter: SimulationLeagueAdapter): void;
  getLeague(leagueId: string): SimulationLeagueAdapter | undefined;

  // Snapshots & Time-Travel
  createSnapshot(metadata?: Record<string, unknown>): SimulationContextSnapshot;
  restoreSnapshot(snapshot: SimulationContextSnapshot): void;

  // Observability & Telemetry
  subscribe(listener: SimulationEventListener, filter?: EventSubscriptionFilter): () => void;
  on(type: SimulationEventType, handler: (event: SimulationEvent) => void): () => void;
  getRecentHistory(count?: number): SimulationEvent[];
  readonly metrics: Readonly<SimulationMetrics>;
  resetMetrics(): void;
}
```

---

## 3. Autonomous Agent Contracts

### 3.1 `BaseAgent` Contract

```typescript
export type AgentRole =
  | 'PLAYER'
  | 'CAPTAIN'
  | 'DIRECTOR'
  | 'VENUE_OPERATOR'
  | 'SPECTATOR'
  | 'REFEREE';

export interface AgentStateSnapshot {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  readonly status?: string | AgentStatus;
  readonly currentState?: string;
  readonly stamina?: number;
  readonly tilt?: number;
  readonly activeMatchId?: string | null;
  readonly activeTableId?: string | null;
  readonly activeVenueId?: string | null;
  readonly attributes: Record<string, unknown>;
  readonly data?: Record<string, unknown>;
}

export interface BaseAgent {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  getStateSnapshot(): AgentStateSnapshot;
  restoreStateSnapshot?(snapshot: AgentStateSnapshot): void;
}
```

### 3.2 `PlayerAttributes`

```typescript
export interface PlayerAttributes {
  fargoRate: number;      // 200 to 850
  apaLevel: number;       // 2 to 7
  shotSpeedSec: number;   // 15 to 45 seconds
  stamina: number;        // 0.0 to 1.0 (degrades with match duration)
  tilt: number;           // 0.0 to 1.0 (increases on misses, degrades potting)
}
```

---

## 4. Environmental & Venue Routing Contracts

### 4.1 Physical Table & Venue Environment

```typescript
export type TableSize = '7ft' | '8ft' | '9ft' | '10ft';
export type TableState = 'AVAILABLE' | 'IN_MATCH' | 'WARMUP' | 'RESERVED' | 'MAINTENANCE';

export interface TableEntity {
  readonly id: string;
  readonly venueId: string;
  readonly tableNumber: number;
  readonly size: TableSize;
  status?: TableState;
  state?: TableState;
  currentMatchId: string | null;
  clothWear?: number;           // 0.0 to 1.0
  racksPlayedCount?: number;
  occupy?(matchId: string): void;
  liberate?(): void;
  flagMaintenance?(): void;
  completeMaintenance?(): void;
}

export interface VenueEnvironment {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  tables: TableEntity[] | Map<string, TableEntity>;
  capacity: number;
  noiseLevel?: number;
  getAvailableTables(): TableEntity[];
  occupyTable(tableId: string, matchId: string): void;
  liberateTable(tableId: string): void;
}
```

### 4.2 Fixtures & Venue Router

```typescript
export interface Fixture {
  readonly id: string;
  readonly homeTeamId: string;
  readonly awayTeamId: string;
  readonly homeVenueId: string;
  readonly awayVenueId: string;
  readonly roundNumber: number;
  readonly scheduledTime: number;
  tableNumber: number | null; // INVARIANT: Nullable for BYE fixtures!
  readonly isBye?: boolean;
}

export interface TableAssignment {
  readonly fixtureId: string;
  readonly venueId: string | null;
  readonly tableId: string | null;
  readonly tableNumber: number | null;
  readonly assignedAt?: number;
}

export interface VenueRouter {
  dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[];
}
```

---

## 5. League & Competition Contracts

### 5.1 `SimulationLeagueAdapter`

```typescript
export interface RackAchievements {
  readonly isERO: boolean;
  readonly isTenZero: boolean;
  readonly isEightBallBreak: boolean;
  readonly breakAndRun?: boolean;
  readonly shutout?: boolean;
}

export interface RackResult {
  readonly rackNumber: number;
  readonly winnerId: string;
  readonly loserId: string;
  readonly winnerScore: number;
  readonly loserScore: number;
  readonly durationMs?: number;
  readonly ballsPottedWinner?: number;
  readonly ballsPottedLoser?: number;
  readonly feats?: {
    ero: boolean;
    breakAndRun: boolean;
    eightOnBreak: boolean;
    shutout: boolean;
  };
}

export interface SimulationLeagueAdapter {
  readonly format: string;
  initialize(config: LeagueConfig, context: SimulationContext): void;
  simulateRack(matchId: string, context: SimulationContext): RackResult;
  isMatchComplete(matchId: string, context: SimulationContext): boolean;
  onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];
  handleEvent?(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
}
```

### 5.2 `CalcuttaPurse` Model

```typescript
export interface CalcuttaPurse {
  grossPurse: number;
  houseFeePercent: number;
  netPurse: number;
  winningBids: Record<string, { bidderId: string; amount: number }>;
  playerEquities: Record<string, boolean>; // true if 50% buyback was exercised
  payouts: Record<string, number>;
}
```

---

## 6. Execution Runners & Reactive Pinia Store

### 6.1 Runner Interfaces

```typescript
export interface MonteCarloRunnerOptions {
  iterations: number;
  seed?: number;
  maxEventsPerIteration?: number;
}

export interface MonteCarloSummary {
  iterationsRun: number;
  averageDurationMs: number;
  p95DurationMs: number;
  winnerDistribution: Record<string, number>;
  totalDuesCollected: number;
  disputeRatePercent: number;
}
```

### 6.2 Reactive Pinia Store: `useSwarmStore`

The reactive store bridges the pure engine to poolside Vue components:

```typescript
import { defineStore } from 'pinia';

export const useSwarmStore = defineStore('swarm', {
  state: () => ({
    isRunning: false,
    speedMultiplier: 1.0, // 1x to 100x
    currentVirtualTime: '00:00:00.000',
    activeVenues: [] as VenueEnvironment[],
    activeTables: [] as TableEntity[],
    recentEvents: [] as SimulationEvent[],
    metrics: {
      eventsProcessed: 0,
      racksSimulated: 0,
      matchesCompleted: 0,
      shotClockFouls: 0,
    },
  }),
  actions: {
    startSimulation(seed?: number) { /* ... */ },
    pauseSimulation() { /* ... */ },
    stepEvent() { /* ... */ },
    setSpeed(speed: number) { /* ... */ },
    relocateTable(matchId: string, targetTableId: string) { /* ... */ },
  },
});
```
