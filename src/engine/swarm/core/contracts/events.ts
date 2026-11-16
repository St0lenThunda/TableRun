/**
 * @file contracts/events.ts
 * @description Event taxonomy & event queue — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

/* ==========================================================================
   2. EVENT TAXONOMY & EVENT QUEUE TYPES
   ========================================================================== */

/**
 * Standard discrete event lifecycle types.
 */
export type StandardSimulationEventType =
  // --- High-Level Category Types ---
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
  | 'GRAND_FINALS_RESET'

  // --- Simulation Lifecycle ---
  | 'SIM_START'
  | 'SIM_PAUSE'
  | 'SIM_RESUME'
  | 'SIM_STOP'
  | 'SIM_TICK'
  | 'SIMULATION_INITIALIZED'
  | 'SIMULATION_STARTED'
  | 'SIMULATION_PAUSED'
  | 'SIMULATION_STEP'
  | 'SIMULATION_CONCLUDED'
  | 'SIMULATION_SNAPSHOT_CREATED'
  | 'SIMULATION_SNAPSHOT_RESTORED'

  // --- Venue & Table Fleet Events ---
  | 'VENUE_DOORS_OPEN'
  | 'VENUE_DOORS_CLOSE'
  | 'VENUE_NOISE_SHIFT'
  | 'VENUE_CAPACITY_LIMIT'
  | 'VENUE_MAINTENANCE_TRIGGERED'
  | 'TABLE_REGISTERED'
  | 'TABLE_WARMUP_START'
  | 'TABLE_WARMUP_END'
  | 'TABLE_AVAILABLE'
  | 'TABLE_ASSIGNED'
  | 'TABLE_LIBERATED'
  | 'TABLE_MAINTENANCE_START'
  | 'TABLE_MAINTENANCE_END'
  | 'TABLE_MAINTENANCE_REQUIRED'
  | 'TABLE_MAINTENANCE_COMPLETED'
  | 'TABLE_RELOCATED'

  // --- Agent & Player Lifecycle ---
  | 'AGENT_REGISTERED'
  | 'AGENT_UNREGISTERED'
  | 'AGENT_ARRIVED'
  | 'AGENT_DEPARTED'
  | 'AGENT_STATE_TRANSITION'
  | 'PLAYER_ARRIVED'
  | 'PLAYER_CHECK_IN'
  | 'PLAYER_CALLED_TO_TABLE'
  | 'PLAYER_CONFIRMED_ARRIVAL'
  | 'PLAYER_CALL_TIMEOUT'
  | 'PLAYER_PAGER_ALERT'
  | 'PLAYER_PAGER_CONFIRM'
  | 'PLAYER_PAGER_TIMEOUT'
  | 'PLAYER_WARMUP_SHOT'
  | 'PLAYER_LAG_FOR_BREAK'
  | 'PLAYER_FATIGUE_UPDATE'
  | 'PLAYER_TILT_UPDATE'

  // --- Match & Shot Dynamics ---
  | 'MATCH_CALL'
  | 'MATCH_INITIALIZED'
  | 'MATCH_START'
  | 'MATCH_STARTED'
  | 'MATCH_PAUSED'
  | 'MATCH_RESUMED'
  | 'MATCH_CONCLUDED'
  | 'MATCH_COMPLETED'
  | 'MATCH_SCORE_UPDATE'
  | 'RACK_START'
  | 'RACK_STARTED'
  | 'RACK_BREAK_SHOT'
  | 'RACK_SHOT_CALLED'
  | 'RACK_SHOT_EXECUTED'
  | 'RACK_BALLS_POTTED'
  | 'RACK_FOUL_COMMITTED'
  | 'RACK_SAFETY_PLAYED'
  | 'RACK_CONCLUDED'
  | 'RACK_COMPLETED'
  | 'SHOT_CALL'
  | 'SHOT_EXECUTED'
  | 'BALL_POCKETED'
  | 'SAFETY_PLAYED'
  | 'FOUL_CALLED'
  | 'BALL_IN_HAND_AWARDED'
  | 'SHOT_CLOCK_STARTED'
  | 'SHOT_CLOCK_TICK'
  | 'SHOT_CLOCK_WARNING'
  | 'SHOT_CLOCK_EXTENSION'
  | 'SHOT_CLOCK_EXPIRED'
  | 'TIME_FOUL_CALLED'

  // --- Team Captain & Governance ---
  | 'LINEUP_DRAFTED'
  | 'LINEUP_PROPOSED'
  | 'LINEUP_SUBMITTED'
  | 'LINEUP_CHANGE_PROPOSED'
  | 'LINEUP_CHANGE_ACCEPTED'
  | 'LINEUP_CHANGE_REJECTED'
  | 'SUBSTITUTION_REQUESTED'
  | 'SUBSTITUTION_RESOLVED'
  | 'CHANGING_OF_THE_GUARD_PROPOSED'
  | 'CHANGING_OF_THE_GUARD_ACCEPTED'
  | 'CHANGING_OF_THE_GUARD_REJECTED'
  | 'GUARD_CHANGE_PROPOSED'
  | 'GUARD_CHANGE_RESOLVED'
  | 'CAPTAIN_SIGNATURE_SUBMITTED'
  | 'CAPTAIN_DUAL_SIGNATURE'

  // --- Elimination Bracket Events ---
  | 'BRACKET_SEEDED'
  | 'BRACKET_MATCH_READY'
  | 'BRACKET_ADVANCED'
  | 'MATCH_PROGRESSION_ADVANCED'
  | 'LOSERS_CROSSOVER_ROUTED'
  | 'TOURNAMENT_COMPLETED'

  // --- Financial & Calcutta Auction Events ---
  | 'DUES_ENVELOPE_COLLECTED'
  | 'PLAYER_FEE_COLLECTED'
  | 'FEE_ASSESSED'
  | 'CALCUTTA_AUCTION_START'
  | 'CALCUTTA_AUCTION_STARTED'
  | 'CALCUTTA_LOT_OPENED'
  | 'CALCUTTA_LOT_ON_BLOCK'
  | 'CALCUTTA_BID_PLACED'
  | 'CALCUTTA_LOT_SOLD'
  | 'CALCUTTA_LOT_PASSED'
  | 'CALCUTTA_BUYBACK_EXERCISED'
  | 'CALCUTTA_PURSE_DISTRIBUTED'
  | 'PRIZE_PAYOUT_DISBURSED'
  | 'PRIZE_CHOP_PROPOSED'
  | 'PRIZE_CHOP_EXECUTED'
  | 'CHOP_PROPOSED'
  | 'CHOP_ACCEPTED'

  // --- Disputes & Officiating Events ---
  | 'DISPUTE_RAISED'
  | 'DIRECTOR_INTERVENTION'
  | 'DISPUTE_RESOLVED';

/**
 * Open union allowing standard event taxonomy with custom domain strings.
 */
export type SimulationEventType = StandardSimulationEventType | (string & {});

/**
 * Discrete-event simulation message entity scheduled on the timeline.
 */
export interface SimulationEvent<TPayload = Record<string, unknown>> {
  /** Unique deterministic event identifier (e.g. "evt_1049"). */
  readonly id: string;
  /** Virtual simulation time in milliseconds since simulation start (>= 0). */
  readonly timestamp: number;
  /** Event taxonomy classification. */
  readonly type: SimulationEventType;
  /** Primary target identifier (e.g. agentId, tableId, matchId, or venueId). */
  readonly targetId: string;
  /** Structured payload associated with this event. */
  readonly payload: TPayload;
  /** Monotonic insertion sequence counter for deterministic FIFO tie-breaking. */
  readonly sequence?: number;
  /** Alias sequence number for cross-milestone test compatibility. */
  readonly sequenceNumber?: number;
  /** Optional originating entity identifier or 'SYSTEM'. */
  readonly sourceId?: string;
  /** Optional priority override (lower value = higher priority at identical timestamp). */
  readonly priority?: number;
}

/**
 * Serialized snapshot of the min-heap EventQueue for state saving and deterministic rewind.
 */
export interface EventQueueSnapshot {
  /** Cloned queue items with their assigned monotonic sequence numbers. */
  readonly items: Array<{
    readonly event: SimulationEvent;
    readonly sequence: number;
  }>;
  /** The sequence counter scalar when snapshot was captured. */
  readonly sequenceCounter: number;
}

/**
 * Priority EventQueue contract governing discrete-event scheduling.
 * Guaranteed binary min-heap:
 * - O(log N) push and pop
 * - O(1) peek, size, isEmpty
 * - Deterministic FIFO tie-breaking for identical virtual timestamps
 */
export interface EventQueue {
  /** Pushes a new simulation event into the priority queue. */
  push(event: SimulationEvent): void;
  /** Enqueues an array of simulation events in batch. */
  pushAll(events: SimulationEvent[]): void;
  /** Removes and returns the event with the earliest virtual timestamp. */
  pop(): SimulationEvent | undefined;
  /** Retrieves the earliest event without removing it. */
  peek(): SimulationEvent | undefined;
  /** Returns the virtual timestamp of the earliest event. */
  peekTimestamp(): number | undefined;
  /** Returns total count of pending events. */
  size(): number;
  /** Returns true if no events are pending. */
  isEmpty(): boolean;
  /** Clears all scheduled events and resets sequence counter. */
  clear(): void;
  /** Returns chronologically sorted array of all queued events without draining. */
  toArray(): SimulationEvent[];
  /** Drains the queue completely and returns all events in chronological order. */
  drain(): SimulationEvent[];
  /** Cancels and removes an event by its unique identifier. */
  removeById(id: string): boolean;
  /** Captures an immutable snapshot of queue state. */
  getSnapshot(): EventQueueSnapshot;
  /** Restores queue contents and internal sequence state from a snapshot. */
  restoreSnapshot(snapshot: EventQueueSnapshot): void;
}
