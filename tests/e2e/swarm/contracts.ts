/**
 * @file contracts.ts
 * @description Authoritative Public API Contracts and Type Definitions for the
 * TableRun Role-Based Autonomous Swarm Simulation Engine.
 *
 * Derived strictly from PROJECT.md § Interface Contracts and Feature Inventory.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

/**
 * Deterministic pseudo-random number generator interface supporting
 * 32-bit state save/restore and hierarchical stream forking.
 */
export interface PRNG {
  /** Returns a pseudo-random floating point number in [0, 1). */
  next(): number;
  /** Returns a pseudo-random integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number;
  /** Returns a pseudo-random floating point number in [min, max). */
  nextFloat?(min: number, max: number): number;
  /** Derives an isolated child PRNG stream deterministically from parent state and streamId. */
  fork(streamId: string): PRNG;
  /** Returns the internal 32-bit PRNG seed state. */
  getState(): number;
  /** Restores the internal 32-bit PRNG seed state. */
  setState(state: number): void;
}

/**
 * Standard discrete event lifecycle types.
 */
export type SimulationEventType =
  | 'VENUE'
  | 'MATCH'
  | 'SHOT'
  | 'DUES'
  | 'DISPUTE'
  | 'TABLE_PAGING'
  | 'SHOT_CLOCK'
  | 'CALCUTTA_BID'
  | 'LINEUP_SUB'
  | 'CAPTAIN_SIG'
  | 'RELOCATION'
  | 'GRAND_FINALS_RESET';

/**
 * Core discrete-event unit scheduled on the virtual simulation timeline.
 */
export interface SimulationEvent {
  /** Unique event identifier. */
  id: string;
  /** Virtual simulation timestamp in milliseconds. */
  timestamp: number;
  /** High-level simulation event category. */
  type: SimulationEventType;
  /** Target entity receiving this event (table ID, agent ID, match ID). */
  targetId: string;
  /** Arbitrary domain payload carrying specific transition data. */
  payload: Record<string, unknown>;
  /** Monotonic insertion sequence order for FIFO tie-breaking on identical timestamps. */
  sequenceNumber?: number;
}

/**
 * Min-heap priority event queue interface ordered by virtual timestamp.
 */
export interface EventQueue {
  /** Schedules a single event in the queue. */
  push(event: SimulationEvent): void;
  /** Schedules an array of events in bulk. */
  pushAll(events: SimulationEvent[]): void;
  /** Removes and returns the earliest event, or undefined if empty. */
  pop(): SimulationEvent | undefined;
  /** Peeks at the earliest event without removing it. */
  peek(): SimulationEvent | undefined;
  /** Returns current number of pending events. */
  size(): number;
  /** Returns true if no events are pending. */
  isEmpty(): boolean;
  /** Empties all events from the queue. */
  clear(): void;
}

/**
 * Autonomous agent role archetypes.
 */
export type AgentRole =
  | 'PLAYER'
  | 'CAPTAIN'
  | 'DIRECTOR'
  | 'VENUE_OPERATOR'
  | 'SPECTATOR';

/**
 * Serializable snapshot of an agent's internal state.
 */
export interface AgentStateSnapshot {
  id: string;
  role: AgentRole;
  name: string;
  status: string;
  attributes: Record<string, unknown>;
}

/**
 * Base autonomous agent state machine interface.
 */
export interface BaseAgent {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  /** Processes a discrete event and produces subsequent scheduled events. */
  handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  /** Captures current state snapshot for serialization and time-travel. */
  getStateSnapshot(): AgentStateSnapshot;
}

/**
 * Player agent state attributes.
 */
export interface PlayerAttributes {
  /** Global FargoRate rating (200 - 850). */
  fargoRate: number;
  /** APA league skill level (2 - 7). */
  apaLevel: number;
  /** Average shot decision speed in seconds (15 - 45s). */
  shotSpeedSec: number;
  /** Current stamina level [0.0 - 1.0]. */
  stamina: number;
  /** Current psychological tilt level [0.0 - 1.0]. */
  tilt: number;
}

/**
 * Physical billiard table dimensions.
 */
export type TableSize = '7ft' | '8ft' | '9ft' | '10ft';

/**
 * Physical table operational lifecycle state.
 */
export type TableState = 'AVAILABLE' | 'IN_MATCH' | 'WARMUP' | 'MAINTENANCE';

/**
 * Physical table entity representation.
 */
export interface TableEntity {
  id: string;
  venueId: string;
  tableNumber: number;
  size: TableSize;
  state: TableState;
  currentMatchId: string | null;
  /** Cloth speed wear coefficient [0.0 - 1.0]. Lower values require re-felting. */
  clothWear: number;
}

/**
 * Multi-table venue environment fleet interface.
 */
export interface VenueEnvironment {
  readonly id: string;
  readonly name: string;
  tables: TableEntity[];
  capacity: number;
  noiseLevel: number;
  /** Returns tables currently in AVAILABLE state. */
  getAvailableTables(): TableEntity[];
  /** Marks a table as IN_MATCH with target matchId. */
  occupyTable(tableId: string, matchId: string): void;
  /** Frees a table back to AVAILABLE state. */
  liberateTable(tableId: string): void;
}

/**
 * League or tournament fixture representation.
 */
export interface Fixture {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeVenueId: string;
  awayVenueId: string;
  roundNumber: number;
  scheduledTime: number;
  /** Nullable table allocation. Invariant: Teams on BYE have tableNumber: null! */
  tableNumber: number | null;
  isBye?: boolean;
}

/**
 * Table dispatch assignment record.
 */
export interface TableAssignment {
  fixtureId: string;
  venueId: string | null;
  tableId: string | null;
  tableNumber: number | null;
}

/**
 * Venue routing and table packing engine interface.
 */
export interface VenueRouter {
  dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[];
}

/**
 * Outcome of a single rack simulated by a format adapter.
 */
export interface RackResult {
  rackNumber: number;
  winnerId: string;
  loserId: string;
  winnerScore: number;
  loserScore: number;
  ballsPottedWinner: number;
  ballsPottedLoser: number;
  feats: {
    ero: boolean;
    breakAndRun: boolean;
    eightOnBreak: boolean;
    shutout: boolean;
  };
}

/**
 * Standard league adapter configuration.
 */
export interface LeagueConfig {
  format: string;
  raceTo?: number;
  handicapEnabled?: boolean;
  divisionId?: string;
}

/**
 * Standard league and tournament format adapter interface.
 */
export interface SimulationLeagueAdapter {
  readonly format: string;
  initialize(config: LeagueConfig, context: SimulationContext): void;
  simulateRack(matchId: string, context: SimulationContext): RackResult;
  isMatchComplete(matchId: string, context: SimulationContext): boolean;
  onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];
}

/**
 * Calcutta auction bid and purse accounting model.
 */
export interface CalcuttaPurse {
  grossPurse: number;
  houseFeePercent: number;
  netPurse: number;
  winningBids: Record<string, { bidderId: string; amount: number }>;
  playerEquities: Record<string, boolean>;
  payouts: Record<string, number>;
}

/**
 * Global Swarm Simulation Context aggregating world state.
 */
export interface SimulationContext {
  currentTimestamp: number;
  prng: PRNG;
  eventQueue: EventQueue;
  agents: Map<string, BaseAgent>;
  venues: Map<string, VenueEnvironment>;
  tables: Map<string, TableEntity>;
  fixtures: Map<string, Fixture>;
  stateSnapshots: Map<number, unknown>;
}
