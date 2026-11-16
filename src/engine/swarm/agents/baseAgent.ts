/**
 * @file baseAgent.ts
 * @description Abstract Base Agent class for the TableRun Swarm Simulation Engine.
 * Implements BaseAgent interface, finite state machine transitions, event dispatching,
 * snapshot serialization, and deep cloning under TableRun Pure Engine Architecture standards.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <300 lines)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  BaseAgent as IBaseAgent,
  AgentRole,
  AgentStatus,
  AgentStateSnapshot,
  SimulationEvent,
  SimulationContext,
  SimulationEventType,
} from '../core/types';

/**
 * Valid state transitions mapping governing the lifecycle of simulation agents.
 * The `TERMINATED` state acts as a terminal sink: once reached, no further transitions are allowed.
 */
export const VALID_STATUS_TRANSITIONS: Readonly<Record<AgentStatus, readonly AgentStatus[]>> = {
  IDLE: ['WAITING', 'ACTIVE', 'FATIGUED', 'SUSPENDED', 'TERMINATED'],
  WAITING: ['ACTIVE', 'IDLE', 'SUSPENDED', 'FATIGUED', 'TERMINATED'],
  ACTIVE: ['WAITING', 'IDLE', 'SUSPENDED', 'FATIGUED', 'TERMINATED'],
  SUSPENDED: ['ACTIVE', 'WAITING', 'IDLE', 'FATIGUED', 'TERMINATED'],
  FATIGUED: ['ACTIVE', 'WAITING', 'IDLE', 'SUSPENDED', 'TERMINATED'],
  TERMINATED: [], // Terminal sink: cannot transition out of TERMINATED
};

/**
 * Event handler callback signature for discrete simulation events.
 * Accepts the event and an optional simulation context, returning scheduled response events.
 */
export type AgentEventHandler<TContext = SimulationContext> = (
  event: SimulationEvent,
  context?: TContext
) => SimulationEvent[];

/**
 * Deep-clones a plain serializable record to prevent snapshot mutation leaks.
 *
 * @param obj - The record object to clone
 * @returns Deeply cloned copy of the record
 */
function deepCloneRecord<T extends Record<string, unknown>>(obj: T): T {
  try {
    return JSON.parse(JSON.stringify(obj)) as T;
  } catch {
    return { ...obj };
  }
}

/**
 * Abstract Base Agent establishing state machine mechanics, event dispatching,
 * and snapshot restoration foundations for all autonomous swarm archetypes.
 *
 * @typeParam TAttributes - Specific attribute schema for the agent archetype
 * @typeParam TData - Extended arbitrary internal data schema
 */
export abstract class BaseAgent<
  TAttributes extends Record<string, unknown> = Record<string, unknown>,
  TData extends Record<string, unknown> = Record<string, unknown>
> implements IBaseAgent {
  /** Unique deterministic agent identifier. */
  public readonly id: string;
  /** Primary role archetype classification in the simulation. */
  public readonly role: AgentRole;
  /** Human-readable display name. */
  public readonly name: string;

  /** High-level operational lifecycle status. */
  protected _status: AgentStatus;
  /** Detailed sub-state identifier (e.g. 'BREAKING', 'POCKETING_SOLIDS', 'OFFICIATING'). */
  protected _currentState: string;
  /** Archetype-specific operational and psychological attributes. */
  protected _attributes: TAttributes;
  /** Arbitrary internal runtime scratch data. */
  protected _data: TData;
  /** Active fixture or match ID if assigned. */
  protected _activeMatchId: string | null = null;
  /** Active table ID if assigned. */
  protected _activeTableId: string | null = null;
  /** Active venue ID where the agent is currently located. */
  protected _activeVenueId: string | null = null;

  /** Internal registry of event handlers mapped by discrete simulation event type. */
  private readonly handlers: Map<SimulationEventType, AgentEventHandler> = new Map();

  /**
   * Initializes a new BaseAgent instance.
   *
   * @param id - Unique agent identifier (must be a non-empty string)
   * @param role - Agent archetype role
   * @param name - Display name for logging and telemetry
   * @param initialStatus - Initial lifecycle status (defaults to 'IDLE')
   * @param initialAttributes - Initial archetype-specific attributes
   * @param initialData - Optional internal runtime data
   */
  constructor(
    id: string,
    role: AgentRole,
    name: string,
    initialStatus: AgentStatus = 'IDLE',
    initialAttributes?: Partial<TAttributes>,
    initialData?: Partial<TData>
  ) {
    if (!id || typeof id !== 'string') {
      throw new TypeError('[BaseAgent] Agent id must be a non-empty string.');
    }
    if (!name || typeof name !== 'string') {
      throw new TypeError('[BaseAgent] Agent name must be a non-empty string.');
    }

    this.id = id;
    this.role = role;
    this.name = name;
    this._status = initialStatus;
    this._currentState = initialStatus;
    this._attributes = { ...(initialAttributes ?? {}) } as TAttributes;
    this._data = { ...(initialData ?? {}) } as TData;
  }

  // --- ACCESSORS ---

  /** Returns current agent status. */
  public get status(): AgentStatus {
    return this._status;
  }

  /** Returns current fine-grained sub-state. */
  public get currentState(): string {
    return this._currentState;
  }

  /** Returns currently assigned match ID, or null if unassigned. */
  public get activeMatchId(): string | null {
    return this._activeMatchId;
  }

  /** Sets currently assigned match ID. */
  public set activeMatchId(matchId: string | null) {
    this._activeMatchId = matchId;
  }

  /** Returns currently occupied table ID, or null if unassigned. */
  public get activeTableId(): string | null {
    return this._activeTableId;
  }

  /** Sets currently occupied table ID. */
  public set activeTableId(tableId: string | null) {
    this._activeTableId = tableId;
  }

  /** Returns current venue ID, or null if unassigned. */
  public get activeVenueId(): string | null {
    return this._activeVenueId;
  }

  /** Sets current venue ID. */
  public set activeVenueId(venueId: string | null) {
    this._activeVenueId = venueId;
  }

  /** Returns read-only view of archetype attributes. */
  public get attributes(): Readonly<TAttributes> {
    return this._attributes;
  }

  /** Returns read-only view of internal runtime data. */
  public get data(): Readonly<TData> {
    return this._data;
  }

  // --- FINITE STATE MACHINE (FSM) ---

  /**
   * Checks whether a status transition from current status to target status is valid.
   *
   * @param newStatus - The candidate target status
   * @returns True if legal according to VALID_STATUS_TRANSITIONS; false otherwise
   */
  public canTransitionTo(newStatus: AgentStatus): boolean {
    if (this._status === 'TERMINATED') {
      return false; // Terminal sink: never transition out of TERMINATED
    }
    const allowed = VALID_STATUS_TRANSITIONS[this._status] ?? [];
    return allowed.includes(newStatus);
  }

  /**
   * Transitions agent lifecycle status to a new state if valid.
   *
   * @param newStatus - Target status
   * @param reason - Optional diagnostic rationale for debugging and telemetry
   * @returns True if transition was accepted; false if rejected
   */
  public transitionTo(newStatus: AgentStatus, reason?: string): boolean {
    if (this._status === newStatus) {
      return true; // No-op idempotent transition
    }
    if (!this.canTransitionTo(newStatus)) {
      return false;
    }
    const oldStatus = this._status;
    this._status = newStatus;
    this._currentState = newStatus;
    this.onStatusChanged(oldStatus, newStatus, reason);
    return true;
  }

  /**
   * Sub-state transition hook for fine-grained archetype states.
   *
   * @param subState - Specific sub-state descriptor
   */
  public transitionSubState(subState: string): void {
    if (this._status === 'TERMINATED' || this._status === 'SUSPENDED') {
      return;
    }
    this._currentState = subState;
  }

  /**
   * Lifecycle hook triggered after a successful status transition.
   * Subclasses may override this to trigger logging, telemetry, or cascade effects.
   *
   * @param _oldStatus - Previous status
   * @param _newStatus - New status
   * @param _reason - Optional rationale
   */
  protected onStatusChanged(_oldStatus: AgentStatus, _newStatus: AgentStatus, _reason?: string): void {
    // Override in concrete archetypes
  }

  // --- EVENT DISPATCHING ---

  /**
   * Registers a discrete event handler callback for a specific simulation event type.
   *
   * @param type - Simulation event type to handle
   * @param handler - Handler function processing the event
   */
  protected registerHandler(type: SimulationEventType, handler: AgentEventHandler): void {
    this.handlers.set(type, handler);
  }

  /**
   * Dispatches incoming simulation event to its registered handler.
   * If the agent is in TERMINATED or SUSPENDED status, the event is immediately dropped.
   *
   * @param event - Incoming discrete simulation event
   * @param context - Optional simulation context
   * @returns Array of newly spawned response events
   */
  public handleEvent(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'TERMINATED' || this._status === 'SUSPENDED') {
      return []; // Dropped: dead or suspended agent cannot react
    }

    const handler = this.handlers.get(event.type);
    if (handler) {
      return handler(event, context);
    }
    return this.onUnhandledEvent(event, context);
  }

  /**
   * Fallback hook invoked when no registered handler exists for an event type.
   * Default implementation drops the event and returns an empty array.
   *
   * @param _event - Unhandled simulation event
   * @param _context - Optional simulation context
   * @returns Spawned events (empty array by default)
   */
  protected onUnhandledEvent(_event: SimulationEvent, _context?: SimulationContext): SimulationEvent[] {
    return [];
  }

  // --- SNAPSHOT SERIALIZATION & RESTORATION ---

  /**
   * Captures an immutable, JSON-safe state snapshot of this agent for
   * deterministic time-travel and rollback.
   *
   * @returns Serialized AgentStateSnapshot
   */
  public getStateSnapshot(): AgentStateSnapshot {
    return {
      id: this.id,
      role: this.role,
      name: this.name,
      status: this._status,
      currentState: this._currentState,
      activeMatchId: this._activeMatchId,
      activeTableId: this._activeTableId,
      activeVenueId: this._activeVenueId,
      attributes: deepCloneRecord(this._attributes),
      data: deepCloneRecord(this._data),
    };
  }

  /**
   * Restores internal state from a previously captured snapshot.
   *
   * @param snapshot - The AgentStateSnapshot to restore
   * @throws Error if snapshot ID does not match this agent's ID
   */
  public restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    if (!snapshot || snapshot.id !== this.id) {
      throw new Error(
        `[BaseAgent] Snapshot ID mismatch. Expected ${this.id}, received ${snapshot?.id ?? 'undefined'}`
      );
    }

    this._status = (snapshot.status as AgentStatus) ?? 'IDLE';
    this._currentState = snapshot.currentState ?? this._status;
    this._activeMatchId = snapshot.activeMatchId ?? null;
    this._activeTableId = snapshot.activeTableId ?? null;
    this._activeVenueId = snapshot.activeVenueId ?? null;
    this._attributes = deepCloneRecord((snapshot.attributes ?? {}) as TAttributes);
    this._data = deepCloneRecord((snapshot.data ?? {}) as TData);
  }
}
