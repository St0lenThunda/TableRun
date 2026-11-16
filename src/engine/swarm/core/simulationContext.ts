/**
 * @file simulationContext.ts
 * @description Central World State Aggregate for the TableRun Swarm Simulation Engine.
 * Implements virtual clock with monotonicity guarantees, priority event queue,
 * hierarchical PRNG streams, entity registry inheritance, snapshots, and cascade guards.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  PRNG, EventQueue, SimulationEvent, SimulationEventType,
  SimulationContextConfig, SimulationMetrics, SimulationContextSnapshot,
  StepResult, SimulationEventListener, EventSubscriptionFilter,
  SimulationContext, EventQueueSnapshot,
} from './types';
import { CascadeLoopDetectedError } from './types';
import { Mulberry32PRNG } from './prng';
import { MinHeapEventQueue, deepClonePayload } from './eventQueue';
import { SimulationEntityRegistry } from './simulationRegistry';

/** Creates a freshly initialized metrics aggregate. */
function createInitialMetrics(startTimestamp: number): SimulationMetrics {
  return {
    eventsProcessed: 0, racksSimulated: 0, matchesCompleted: 0,
    shotClockFouls: 0, disputesArbitrated: 0, duesCollectedUsd: 0,
    calcuttaPurseUsd: 0, wallClockStartedAt: Date.now(), virtualElapsedMs: startTimestamp,
  };
}

/**
 * Concrete implementation of the Authoritative SimulationContext contract.
 * Inherits entity registry collections and CRUD operations from SimulationEntityRegistry.
 */
export class SwarmSimulationContext extends SimulationEntityRegistry implements SimulationContext {
  /** Current virtual simulation clock in milliseconds. Guaranteed monotonically non-decreasing. */
  public currentTimestamp: number = 0;
  /** Baseline simulation start timestamp. */
  public readonly startTimestamp: number = 0;
  /** Authoritative root pseudo-random number generator for this simulation session. */
  public readonly rootPrng: PRNG;
  /** Convenient accessor alias for the root PRNG. */
  public get prng(): PRNG { return this.rootPrng; }
  /** Cache of hierarchically derived child PRNG streams. */
  private streamPrngs: Map<string, PRNG> = new Map();

  /** Priority queue sorting pending events by virtual timestamp and FIFO sequence counter. */
  public readonly eventQueue: EventQueue;
  /** Monotonic sequence counter for assigning unique event IDs. */
  private eventIdCounter: number = 0;
  /** Re-entrancy guard preventing recursive `step()` invocations from event handlers. */
  private isStepping: boolean = false;

  /** Historical state snapshots captured across virtual time. */
  public readonly stateSnapshots: Map<number, unknown> = new Map();

  /** Registered external event bus observers. */
  private listeners: Set<{ listener: SimulationEventListener; filter?: EventSubscriptionFilter }> = new Set();
  /** Rolling circular buffer of recently executed events. */
  private historyBuffer: SimulationEvent[] = [];
  /** Maximum number of history events retained in memory. */
  private readonly maxHistory: number;
  /** Cumulative real-time simulation telemetry metrics. */
  private _metrics: SimulationMetrics;

  /** Maximum consecutive 0-delay events permitted before throwing CascadeLoopDetectedError. */
  private readonly maxCascadeDepth: number;
  /** Consecutive steps executed at the identical virtual timestamp. */
  private consecutiveZeroDelaySteps: number = 0;
  /** Virtual timestamp of the last executed step for cascade detection. */
  private lastStepTimestamp: number = -1;

  /**
   * Initializes a new Swarm Simulation Context session.
   * @param config - Context configuration options (seed, start time, history limit, cascade ceiling).
   */
  constructor(config: SimulationContextConfig) {
    super();
    this.currentTimestamp = config.startVirtualTime ?? 0;
    this.startTimestamp = this.currentTimestamp;
    this.rootPrng = new Mulberry32PRNG(config.seed, 'root', 'root');
    this.eventQueue = new MinHeapEventQueue();
    this.maxHistory = config.maxHistoryLength ?? 500;
    this._metrics = createInitialMetrics(0);
    this.maxCascadeDepth = config.maxCascadeDepth ?? 2000;
    this.lastStepTimestamp = this.currentTimestamp;
  }

  /** Total virtual milliseconds elapsed since the simulation began. */
  public get elapsedVirtualMs(): number {
    return this.currentTimestamp - this.startTimestamp;
  }

  /** Formats current virtual timestamp into digital clock string HH:MM:SS.mmm. */
  public formatVirtualTime(): string {
    const t = Math.max(0, this.currentTimestamp);
    const ms = String(t % 1000).padStart(3, '0');
    const s = String(Math.floor(t / 1000) % 60).padStart(2, '0');
    const m = String(Math.floor(t / 60000) % 60).padStart(2, '0');
    const h = String(Math.floor(t / 3600000)).padStart(2, '0');
    return `${h}:${m}:${s}.${ms}`;
  }

  /**
   * Retrieves or lazily forks an isolated, deterministic child PRNG stream.
   * @param streamId - Unique stream identifier (e.g. 'table:t1').
   * @returns Isolated child PRNG instance.
   */
  public getPrng(streamId: string = 'root'): PRNG {
    if (streamId === 'root' || streamId === '') return this.rootPrng;
    let stream = this.streamPrngs.get(streamId);
    if (!stream) {
      stream = this.rootPrng.fork(streamId);
      this.streamPrngs.set(streamId, stream);
    }
    return stream;
  }

  /** Namespaced helper for retrieving an isolated PRNG stream by category and entity ID. */
  public getPrngStream(category: string, entityId: string): PRNG {
    return this.getPrng(`${category}:${entityId}`);
  }

  /**
   * Schedules a simulation event relative to the current virtual time.
   * @template T - Custom payload interface.
   * @param type - Structured event taxonomy type.
   * @param targetId - Entity ID receiving the event.
   * @param delayMs - Virtual milliseconds into the future to execute (must be >= 0).
   * @param payload - Optional domain payload.
   * @param sourceId - Entity ID originating the event (defaults to 'SYSTEM').
   * @returns The scheduled SimulationEvent.
   * @throws {RangeError} If delayMs is negative.
   */
  public schedule<T = Record<string, unknown>>(
    type: SimulationEventType, targetId: string, delayMs: number, payload?: T, sourceId: string = 'SYSTEM'
  ): SimulationEvent<T> {
    if (delayMs < 0) throw new RangeError(`[SimulationContext] delayMs cannot be negative. Received: ${delayMs}`);
    return this.scheduleAt(type, targetId, this.currentTimestamp + delayMs, payload, sourceId);
  }

  /**
   * Schedules a simulation event at an absolute virtual timestamp.
   * @template T - Custom payload interface.
   * @param type - Structured event taxonomy type.
   * @param targetId - Entity ID receiving the event.
   * @param timestamp - Absolute virtual time in milliseconds.
   * @param payload - Optional domain payload.
   * @param sourceId - Entity ID originating the event.
   * @returns The scheduled SimulationEvent.
   * @throws {RangeError} If timestamp is earlier than current virtual time.
   */
  public scheduleAt<T = Record<string, unknown>>(
    type: SimulationEventType, targetId: string, timestamp: number, payload?: T, sourceId: string = 'SYSTEM'
  ): SimulationEvent<T> {
    if (timestamp < this.currentTimestamp) {
      throw new RangeError(`[SimulationContext] Cannot schedule in past (requested: ${timestamp}, clock: ${this.currentTimestamp})`);
    }
    const event: SimulationEvent<T> = {
      id: `evt_${++this.eventIdCounter}`,
      timestamp, type, targetId, sourceId,
      payload: (payload ?? {}) as T,
    };
    this.scheduleEvent(event as unknown as SimulationEvent);
    return event;
  }

  /**
   * Pushes a fully formed SimulationEvent directly into the event queue.
   * @param event - The event to enqueue.
   * @throws {RangeError} If the event timestamp is in the past.
   */
  public scheduleEvent(event: SimulationEvent): void {
    if (event.timestamp < this.currentTimestamp) {
      throw new RangeError(`[SimulationContext] Past event timestamp (${event.timestamp} < ${this.currentTimestamp})`);
    }
    this.eventQueue.push(event);
  }

  /** Atomically schedules a batch of simulation events. */
  public scheduleEvents(events: SimulationEvent[]): void {
    if (!Array.isArray(events)) return;
    for (const e of events) if (e) this.scheduleEvent(e);
  }

  /** Schedules an event after a relative delay without specifying an explicit ID or timestamp. */
  public scheduleAfter(delayMs: number, eventData: Omit<SimulationEvent, 'timestamp'>): SimulationEvent {
    return this.schedule(eventData.type, eventData.targetId, delayMs, eventData.payload, eventData.sourceId);
  }

  /**
   * Cancels all pending events in the queue satisfying a given predicate filter.
   * @param predicate - Filter function returning true for events to cancel.
   * @returns Total number of events cancelled and removed from the queue.
   */
  public cancelEvents(predicate: (event: SimulationEvent) => boolean): number {
    let cancelled = 0;
    for (const event of this.eventQueue.toArray()) {
      if (predicate(event) && this.eventQueue.removeById(event.id)) cancelled++;
    }
    return cancelled;
  }

  /**
   * Advances the simulation by exactly one discrete event popped from the min-heap.
   * Enforces fail-safe clock monotonicity assertion and zero-delay cascade loop guard.
   * @returns StepResult detailing executed event, clock state, and spawned events.
   * @throws {Error} If re-entrant step execution is attempted or clock invariant violated.
   * @throws {CascadeLoopDetectedError} If excessive zero-delay events occur at the same timestamp.
   */
  public step(): StepResult {
    if (this.isStepping) {
      throw new Error('[SimulationContext] Re-entrant step execution detected.');
    }
    if (this.eventQueue.isEmpty()) {
      return { event: null, currentTimestamp: this.currentTimestamp, spawnedEvents: [], queueSize: 0 };
    }

    this.isStepping = true;
    try {
      const event = this.eventQueue.pop()!;

      // Invariant Check 1: Monotonic Clock Assertion (Fail-Safe)
      if (event.timestamp < this.currentTimestamp) {
        throw new Error(
          `[SimulationContext] Invariant violation: Event ${event.id} timestamp (${event.timestamp}ms) ` +
          `is in the past of current virtual clock (${this.currentTimestamp}ms). Monotonic progression broken.`
        );
      }

      // Invariant Check 2: Zero-Delay Cascade Loop Detection
      if (event.timestamp === this.lastStepTimestamp) {
        this.consecutiveZeroDelaySteps++;
      } else {
        this.consecutiveZeroDelaySteps = 1;
        this.lastStepTimestamp = event.timestamp;
      }

      if (this.consecutiveZeroDelaySteps > this.maxCascadeDepth) {
        throw new CascadeLoopDetectedError(
          `[SimulationContext] Zero-delay cascade loop detected at virtual timestamp ${event.timestamp}ms: ` +
          `exceeded maximum safety ceiling of ${this.maxCascadeDepth} consecutive events without virtual time advance. ` +
          `Culprit event: ${event.id} (type: ${event.type}, target: ${event.targetId}).`,
          {
            timestamp: event.timestamp,
            consecutiveCount: this.consecutiveZeroDelaySteps,
            lastEventId: event.id,
            lastTargetId: event.targetId,
            lastEventType: event.type,
          }
        );
      }

      this.currentTimestamp = event.timestamp;
      this._metrics.eventsProcessed++;
      this._metrics.virtualElapsedMs = this.currentTimestamp - this.startTimestamp;

      const spawnedEvents: SimulationEvent[] = [];
      const target = this.agents.get(event.targetId) ?? this.venues.get(event.targetId) ?? this.leagues.get(event.targetId);
      if (target?.handleEvent) {
        const next = target.handleEvent(event, this);
        if (Array.isArray(next)) spawnedEvents.push(...next);
      }

      if (spawnedEvents.length > 0) this.scheduleEvents(spawnedEvents);
      this.notifyObservers(event);

      this.historyBuffer.push(event);
      if (this.historyBuffer.length > this.maxHistory) this.historyBuffer.shift();

      return { event, currentTimestamp: this.currentTimestamp, spawnedEvents, queueSize: this.eventQueue.size() };
    } finally {
      this.isStepping = false;
    }
  }

  /**
   * Continuously steps simulation until predicate condition is met or maxEvents reached.
   * @param predicate - Termination predicate evaluated after each event execution.
   * @param maxEvents - Safety ceiling to prevent infinite loops (default: 10,000).
   * @returns Execution summary including total events processed and the last executed event.
   */
  public stepUntil(
    predicate: (event: SimulationEvent) => boolean,
    maxEvents: number = 10000
  ): { processedCount: number; lastEvent: SimulationEvent | null } {
    let processedCount = 0;
    let lastEvent: SimulationEvent | null = null;
    while (!this.eventQueue.isEmpty() && processedCount < maxEvents) {
      const res = this.step();
      if (!res.event) break;
      processedCount++;
      lastEvent = res.event;
      if (predicate(res.event)) break;
    }
    return { processedCount, lastEvent };
  }

  /**
   * Advances the virtual simulation clock up to a target timestamp.
   * Monotonic Clock Advancement Guard:
   * Only advances currentTimestamp to targetTimestamp if ALL events scheduled at or before
   * targetTimestamp have been processed. If maxEvents halts early, currentTimestamp remains
   * at the last processed event timestamp, preventing backward clock regression.
   * @param targetTimestamp - Absolute virtual timestamp to advance to.
   * @param maxEvents - Maximum events to execute during this advancement call.
   * @returns Summary of events processed and actual virtual timestamp reached.
   * @throws {RangeError} If targetTimestamp is in the past.
   */
  public advanceTimeTo(
    targetTimestamp: number,
    maxEvents: number = 10000
  ): { processedCount: number; reachedTimestamp: number } {
    if (targetTimestamp < this.currentTimestamp) {
      throw new RangeError(`[SimulationContext] Cannot advance time backward (target: ${targetTimestamp}, current: ${this.currentTimestamp})`);
    }
    let processedCount = 0;
    while (!this.eventQueue.isEmpty() && processedCount < maxEvents) {
      const nextTs = this.eventQueue.peekTimestamp();
      if (nextTs === undefined || nextTs > targetTimestamp) break;
      this.step();
      processedCount++;
    }

    const nextPending = this.eventQueue.peekTimestamp();
    if (nextPending === undefined || nextPending > targetTimestamp) {
      this.currentTimestamp = targetTimestamp;
    }
    this._metrics.virtualElapsedMs = this.currentTimestamp - this.startTimestamp;
    return { processedCount, reachedTimestamp: this.currentTimestamp };
  }

  /**
   * Captures an immutable, deep time-travel snapshot of the entire simulation world.
   * @param metadata - Optional key-value metadata to attach to the snapshot.
   * @returns Complete SimulationContextSnapshot.
   */
  public createSnapshot(metadata: Record<string, unknown> = {}): SimulationContextSnapshot {
    const streamStates: Record<string, number> = {};
    for (const [id, stream] of this.streamPrngs.entries()) streamStates[id] = stream.getState();

    const entitySnap = super.createSnapshot();

    const snapshot: SimulationContextSnapshot = {
      version: 1,
      snapshotId: `snap_${this.currentTimestamp}_${this.eventIdCounter}`,
      timestamp: this.currentTimestamp,
      sequence: this.eventIdCounter,
      rootPrngState: this.rootPrng.getState(),
      streamPrngStates: streamStates,
      eventQueue: this.eventQueue.getSnapshot(),
      agents: entitySnap.agents, venues: entitySnap.venues,
      tables: entitySnap.tables, leagues: entitySnap.leagues,
      metrics: { ...this._metrics }, metadata: { ...metadata },
    };

    this.stateSnapshots.set(this.currentTimestamp, snapshot);
    return snapshot;
  }

  /** Convenience alias for createSnapshot(). */
  public getSnapshot(): SimulationContextSnapshot {
    return this.createSnapshot();
  }

  /**
   * Restores simulation world state back to a previously captured snapshot.
   * Invariant: Dynamically created child PRNG streams not present in snapshot are pruned.
   * Reset cascade counter and lastStepTimestamp to snapshot timestamp.
   * @param snapshot - The snapshot to restore.
   * @throws {TypeError} If snapshot payload is invalid.
   */
  public restoreSnapshot(snapshot: SimulationContextSnapshot): void {
    if (!snapshot || snapshot.version !== 1 || !snapshot.eventQueue) {
      throw new TypeError('[SimulationContext] Invalid simulation context snapshot payload.');
    }

    // Basic state reset
    this.currentTimestamp = snapshot.timestamp;
    this.consecutiveZeroDelaySteps = 0;
    this.lastStepTimestamp = snapshot.timestamp;
    this.isStepping = false;
    this.historyBuffer = [];
    this.eventIdCounter = snapshot.sequence;
    this.rootPrng.setState(snapshot.rootPrngState);

    // Prune dynamic PRNG streams not present in snapshot
    const targetStreamStates = snapshot.streamPrngStates ?? {};
    for (const id of Array.from(this.streamPrngs.keys())) {
      if (!Object.prototype.hasOwnProperty.call(targetStreamStates, id)) {
        this.streamPrngs.delete(id);
      }
    }
    // Restore states of snapshot streams in place
    for (const [id, state] of Object.entries(targetStreamStates)) {
      this.getPrng(id).setState(state);
    }

    // Restore the event queue (deep‑clone payloads)
    if ('items' in snapshot.eventQueue) {
      this.eventQueue.restoreSnapshot(snapshot.eventQueue as EventQueueSnapshot);
    } else if (Array.isArray(snapshot.eventQueue)) {
      this.eventQueue.clear();
      this.eventQueue.pushAll(
        (snapshot.eventQueue as SimulationEvent[]).map((evt) => ({
          ...evt,
          payload: deepClonePayload(evt.payload),
        }))
      );
    }

    super.restoreSnapshot({
      agents: snapshot.agents, venues: snapshot.venues,
      tables: snapshot.tables, leagues: snapshot.leagues,
    });

    this._metrics = { ...snapshot.metrics };
    this.lastStepTimestamp = snapshot.timestamp;
    this.consecutiveZeroDelaySteps = 0;
  }

  /**
   * Subscribes an observer callback to simulation events with optional filtering criteria.
   * @param listener - Callback invoked on event execution.
   * @param filter - Optional criteria to filter event delivery.
   * @returns Unsubscribe closure.
   */
  public subscribe(listener: SimulationEventListener, filter?: EventSubscriptionFilter): () => void {
    const entry = { listener, filter };
    this.listeners.add(entry);
    return () => { this.listeners.delete(entry); };
  }

  /** Subscribes a listener to a specific simulation event type. */
  public on(type: SimulationEventType, handler: (event: SimulationEvent) => void): () => void {
    return this.subscribe((e) => { if (e.type === type) handler(e); }, { type });
  }

  /**
   * Retrieves recent events from the circular history buffer.
   * @param count - Maximum number of recent events to retrieve (default: 50).
   * @returns Array of recent simulation events.
   */
  public getRecentHistory(count: number = 50): SimulationEvent[] {
    const start = Math.max(0, this.historyBuffer.length - count);
    return this.historyBuffer.slice(start);
  }

  /** Read-only view of cumulative simulation telemetry metrics. */
  public get metrics(): Readonly<SimulationMetrics> {
    return this._metrics;
  }

  /** Resets simulation metrics back to baseline. */
  public resetMetrics(): void {
    this._metrics = createInitialMetrics(this.currentTimestamp - this.startTimestamp);
  }

  /**
   * Dispatches an executed event to registered observers with safety error isolation.
   * @param event - The executed simulation event.
   */
  private notifyObservers(event: SimulationEvent): void {
    for (const { listener, filter } of this.listeners) {
      if (filter) {
        if (filter.type && !(Array.isArray(filter.type) ? filter.type : [filter.type]).includes(event.type)) continue;
        if (filter.targetId && filter.targetId !== event.targetId) continue;
        if (filter.sourceId && filter.sourceId !== event.sourceId) continue;
      }
      try { listener(event, this); } catch { /* Observers must not crash simulation execution */ }
    }
  }
}

/**
 * Factory function creating a standard SwarmSimulationContext instance.
 * @param config - Numeric seed or SimulationContextConfig options object.
 * @returns Initialized SwarmSimulationContext conforming to SimulationContext.
 */
export function createSimulationContext(config: SimulationContextConfig | number = 42): SimulationContext {
  const conf: SimulationContextConfig = typeof config === 'number' ? { seed: config } : config;
  return new SwarmSimulationContext(conf);
}

export default SwarmSimulationContext;
