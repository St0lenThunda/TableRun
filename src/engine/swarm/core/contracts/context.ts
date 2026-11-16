/**
 * @file contracts/context.ts
 * @description Simulation context, snapshot & metrics — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { PRNG } from './prng';
import type { SimulationEventType, SimulationEvent, EventQueueSnapshot, EventQueue } from './events';
import type { AgentRole, AgentStateSnapshot, BaseAgent } from './agents';
import type { TableStateSnapshot, TableEntity, VenueStateSnapshot, VenueEnvironment, Fixture } from './venue';
import type { LeagueStateSnapshot, SimulationLeagueAdapter } from './league';

/* ==========================================================================
   6. SIMULATION CONTEXT, SNAPSHOT & METRICS TYPES
   ========================================================================== */

/** Context initialization options. */
export interface SimulationContextConfig {
  /** Master pseudo-random seed for bit-exact reproducibility. */
  seed: number;
  /** Initial virtual clock timestamp in milliseconds (default: 0). */
  startVirtualTime?: number;
  /** Unique instance identifier. */
  instanceId?: string;
  /** Maximum number of history events retained in rolling memory buffer (default: 500). */
  maxHistoryLength?: number;
  /** Enable diagnostic debug logging. */
  debug?: boolean;
  /**
   * Maximum consecutive events allowed at the exact same virtual timestamp
   * before a CascadeLoopDetectedError is thrown (default: 2000).
   * Prevents live-lock hangs when agents spawn zero-delay feedback loops.
   */
  maxCascadeDepth?: number;
}

/**
 * Error thrown when an unbounded cascade loop of zero-delay events is detected
 * at a single virtual timestamp, preventing simulation time progression.
 */
export class CascadeLoopDetectedError extends Error {
  public readonly timestamp: number;
  public readonly consecutiveCount: number;
  public readonly lastEventId?: string;
  public readonly lastTargetId?: string;
  public readonly lastEventType?: string;
  /** Structured diagnostic payload (mirrors the flat fields) for callers that prefer a single object. */
  public readonly details: {
    timestamp: number;
    consecutiveCount: number;
    lastEventId?: string;
    lastTargetId?: string;
    lastEventType?: string;
  };

  constructor(
    message: string,
    details: {
      timestamp: number;
      consecutiveCount: number;
      lastEventId?: string;
      lastTargetId?: string;
      lastEventType?: string;
    }
  ) {
    super(message);
    this.name = 'CascadeLoopDetectedError';
    this.details = { ...details };
    this.timestamp = details.timestamp;
    this.consecutiveCount = details.consecutiveCount;
    this.lastEventId = details.lastEventId;
    this.lastTargetId = details.lastTargetId;
    this.lastEventType = details.lastEventType;

    Object.setPrototypeOf(this, CascadeLoopDetectedError.prototype);
  }
}

/** Real-time cumulative simulation telemetry metrics. */
export interface SimulationMetrics {
  eventsProcessed: number;
  racksSimulated: number;
  matchesCompleted: number;
  shotClockFouls: number;
  disputesArbitrated: number;
  duesCollectedUsd: number;
  calcuttaPurseUsd: number;
  wallClockStartedAt: number;
  virtualElapsedMs: number;
}

/** Immutable time-travel state snapshot of the entire simulation world. */
export interface SimulationContextSnapshot {
  readonly version: 1;
  readonly snapshotId: string;
  readonly timestamp: number;
  readonly sequence: number;
  readonly rootPrngState: number;
  readonly streamPrngStates: Record<string, number>;
  readonly eventQueue: EventQueueSnapshot | SimulationEvent[];
  readonly agents: Record<string, AgentStateSnapshot>;
  readonly venues: Record<string, VenueStateSnapshot>;
  readonly tables: Record<string, TableStateSnapshot>;
  readonly leagues: Record<string, LeagueStateSnapshot>;
  readonly metrics: SimulationMetrics;
  readonly metadata: Record<string, unknown>;
}

/** Execution result of advancing the simulation by one discrete event. */
export interface StepResult {
  /** The event executed, or null if the queue was empty. */
  event: SimulationEvent | null;
  /** Virtual timestamp after event execution. */
  currentTimestamp: number;
  /** Newly spawned events scheduled as a result of execution. */
  spawnedEvents: SimulationEvent[];
  /** Number of remaining events waiting in queue. */
  queueSize: number;
}

/** Observer callback triggered on simulation events. */
export type SimulationEventListener = (
  event: SimulationEvent,
  context: SimulationContext
) => void;

/** Event filter criteria for event bus subscriptions. */
export interface EventSubscriptionFilter {
  type?: SimulationEventType | SimulationEventType[];
  targetId?: string;
  sourceId?: string;
}

/**
 * Authoritative World State Aggregate contract.
 */
export interface SimulationContext {
  // --- CLOCK & TIME ---
  currentTimestamp: number;
  readonly startTimestamp: number;
  readonly elapsedVirtualMs: number;
  formatVirtualTime(): string;

  // --- PRNG & STREAM FORKING ---
  readonly prng: PRNG;
  readonly rootPrng: PRNG;
  getPrng(streamId?: string): PRNG;
  getPrngStream(category: string, entityId: string): PRNG;

  // --- EVENT SCHEDULING & QUEUE ---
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
  scheduleAfter(
    delayMs: number,
    eventData: Omit<SimulationEvent, 'timestamp'>
  ): SimulationEvent;
  cancelEvents(predicate: (event: SimulationEvent) => boolean): number;

  // --- DISCRETE EXECUTION ---
  step(): StepResult;
  stepUntil(
    predicate: (event: SimulationEvent) => boolean,
    maxEvents?: number
  ): { processedCount: number; lastEvent: SimulationEvent | null };
  advanceTimeTo(
    targetTimestamp: number,
    maxEvents?: number
  ): { processedCount: number; reachedTimestamp: number };

  // --- ENTITY REGISTRIES ---
  readonly agents: Map<string, BaseAgent>;
  readonly venues: Map<string, VenueEnvironment>;
  readonly tables: Map<string, TableEntity>;
  readonly fixtures: Map<string, Fixture>;
  readonly leagues: Map<string, SimulationLeagueAdapter>;
  readonly stateSnapshots: Map<number, unknown>;

  // --- REGISTRY CRUD ---
  registerAgent(agent: BaseAgent): void;
  unregisterAgent(agentId: string): boolean;
  getAgent<T extends BaseAgent = BaseAgent>(agentId: string): T | undefined;
  getAgentsByRole(role: AgentRole): BaseAgent[];
  getAllAgents(): BaseAgent[];

  registerVenue(venue: VenueEnvironment): void;
  unregisterVenue(venueId: string): boolean;
  getVenue(venueId: string): VenueEnvironment | undefined;
  getAllVenues(): VenueEnvironment[];

  registerTable(table: TableEntity): void;
  unregisterTable(tableId: string): boolean;
  getTable(tableId: string): TableEntity | undefined;
  getTablesByVenue(venueId: string): TableEntity[];
  getAvailableTables(venueId?: string): TableEntity[];

  registerLeague(leagueId: string, adapter: SimulationLeagueAdapter): void;
  unregisterLeague(leagueId: string): boolean;
  getLeague(leagueId: string): SimulationLeagueAdapter | undefined;
  getAllLeagues(): SimulationLeagueAdapter[];

  // --- TIME-TRAVEL SNAPSHOT & RESTORE ---
  createSnapshot(metadata?: Record<string, unknown>): SimulationContextSnapshot;
  getSnapshot(): SimulationContextSnapshot;
  restoreSnapshot(snapshot: SimulationContextSnapshot): void;

  // --- OBSERVABILITY & METRICS ---
  subscribe(
    listener: SimulationEventListener,
    filter?: EventSubscriptionFilter
  ): () => void;
  on(
    type: SimulationEventType,
    handler: (event: SimulationEvent) => void
  ): () => void;
  getRecentHistory(count?: number): SimulationEvent[];
  readonly metrics: Readonly<SimulationMetrics>;
  resetMetrics(): void;
}
