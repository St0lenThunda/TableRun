/**
 * @file playerAgent.ts
 * @description Autonomous Player Agent archetype for the TableRun Swarm Simulation.
 * Models FargoRate/APA skill dynamics, stamina decay, psychological tilt accumulation,
 * digital table pager response within 60s, and shot execution scheduling.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <350 lines)
 * - Pure Engine Architecture (Zero Component Math, pure TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseAgent } from './baseAgent';
import type {
  PlayerAttributes,
  SimulationEvent,
  SimulationContext,
  AgentStateSnapshot,
} from '../core/types';
import {
  calculateFargoPotProbability,
  calculateDiscreteStaminaDecay,
  calculateContinuousStaminaDecay,
  calculateTiltUpdate,
  calculateShotDuration,
  fargoToApa,
  apaToFargoDefault,
  PLAYER_PHYSICS_CONSTANTS,
  type ShotPhysicsParameters,
} from './playerMath';

export {
  calculateFargoPotProbability,
  fargoToApa,
  apaToFargoDefault,
  PLAYER_PHYSICS_CONSTANTS,
};

/**
 * Configuration parameters for initializing a PlayerAgent instance.
 */
export interface PlayerAgentConfig {
  /** Unique player agent identifier. */
  readonly id: string;
  /** Player display name. */
  readonly name: string;
  /** FargoRate rating [200 - 850]. */
  readonly fargoRate?: number;
  /** APA 8-ball skill level [2 - 7]. */
  readonly apaLevel?: number;
  /** Shot deliberation speed in seconds [5 - 45s]. */
  readonly shotSpeedSec?: number;
  /** Initial stamina level [0.0 - 1.0]. */
  readonly stamina?: number;
  /** Initial psychological tilt level [0.0 - 1.0]. */
  readonly tilt?: number;
}

/** Default baseline player attributes for an uncalibrated league competitor. */
export const DEFAULT_PLAYER_ATTRIBUTES: Readonly<PlayerAttributes> = {
  fargoRate: 500,
  apaLevel: 5,
  shotSpeedSec: 25,
  stamina: 1.0,
  tilt: 0.0,
};

/**
 * Autonomous Player Agent executing discrete match events, table call check-ins,
 * stamina decay, and shot probability calculations.
 */
export class PlayerAgent extends BaseAgent<PlayerAttributes> {
  /**
   * Initializes a new PlayerAgent instance.
   * Supports both config object and positional argument styles.
   *
   * @param configOrId - Configuration object or agent identifier string
   * @param nameOrAttrs - Name string (if first arg is id) or unused
   * @param initialAttrs - Optional attributes (if first arg is id)
   */
  constructor(
    configOrId: PlayerAgentConfig | string,
    nameOrAttrs?: string | Partial<PlayerAttributes>,
    initialAttrs?: Partial<PlayerAttributes>
  ) {
    let id: string;
    let name: string;
    let attrs: Partial<PlayerAttributes> = {};

    if (typeof configOrId === 'object' && configOrId !== null) {
      id = configOrId.id;
      name = configOrId.name;
      attrs = {
        fargoRate: configOrId.fargoRate,
        apaLevel: configOrId.apaLevel,
        shotSpeedSec: configOrId.shotSpeedSec,
        stamina: configOrId.stamina,
        tilt: configOrId.tilt,
      };
    } else {
      id = configOrId;
      name = typeof nameOrAttrs === 'string' ? nameOrAttrs : id;
      attrs = typeof nameOrAttrs === 'object' && nameOrAttrs !== null ? nameOrAttrs : (initialAttrs ?? {});
    }

    // Derive reciprocal rating if only one is supplied
    let fargo = attrs.fargoRate;
    let apa = attrs.apaLevel;
    if (fargo !== undefined && apa === undefined) {
      apa = fargoToApa(fargo);
    } else if (apa !== undefined && fargo === undefined) {
      fargo = apaToFargoDefault(apa);
    }

    const mergedAttrs: PlayerAttributes = {
      fargoRate: Math.max(
        PLAYER_PHYSICS_CONSTANTS.FARGO_MIN,
        Math.min(PLAYER_PHYSICS_CONSTANTS.FARGO_MAX, fargo ?? DEFAULT_PLAYER_ATTRIBUTES.fargoRate)
      ),
      apaLevel: Math.max(
        PLAYER_PHYSICS_CONSTANTS.APA_MIN,
        Math.min(PLAYER_PHYSICS_CONSTANTS.APA_MAX, apa ?? DEFAULT_PLAYER_ATTRIBUTES.apaLevel)
      ),
      shotSpeedSec: Math.max(
        PLAYER_PHYSICS_CONSTANTS.SHOT_SPEED_MIN_SEC,
        attrs.shotSpeedSec ?? DEFAULT_PLAYER_ATTRIBUTES.shotSpeedSec
      ),
      stamina: Math.max(0, Math.min(1, attrs.stamina ?? DEFAULT_PLAYER_ATTRIBUTES.stamina)),
      tilt: Math.max(0, Math.min(1, attrs.tilt ?? DEFAULT_PLAYER_ATTRIBUTES.tilt)),
    };

    const initialStatus =
      mergedAttrs.stamina < PLAYER_PHYSICS_CONSTANTS.FATIGUE_THRESHOLD ? 'FATIGUED' : 'IDLE';

    super(id, 'PLAYER', name, initialStatus, mergedAttrs);

    // Register event handlers for table call paging
    this.registerHandler('TABLE_PAGING', this.handleTablePaging.bind(this));
    this.registerHandler('PLAYER_CALLED_TO_TABLE', this.handleTablePaging.bind(this));
    this.registerHandler('PLAYER_PAGER_ALERT', this.handleTablePaging.bind(this));
  }

  // --- ATTRIBUTE ACCESSORS ---

  /** Returns player's FargoRate rating. */
  public get fargoRate(): number {
    return this._attributes.fargoRate;
  }

  /** Returns player's APA skill level. */
  public get apaLevel(): number {
    return this._attributes.apaLevel;
  }

  /** Returns baseline shot decision speed in seconds. */
  public get shotSpeedSec(): number {
    return this._attributes.shotSpeedSec;
  }

  /** Returns current stamina level [0.0 - 1.0]. */
  public get stamina(): number {
    return this._attributes.stamina;
  }

  /** Returns current psychological tilt level [0.0 - 1.0]. */
  public get tilt(): number {
    return this._attributes.tilt;
  }

  // --- COGNITIVE & PSYCHOLOGICAL ACTIONS ---

  /**
   * Records a shot result, updating the player's psychological tilt.
   * Misses increase tilt (+0.15); pots recover tilt (-0.05).
   *
   * @param isPot - True if the shot was made; false if missed
   * @param deltaOverride - Optional custom adjustment magnitude
   */
  public recordShot(isPot: boolean, deltaOverride?: number): void {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return;
    this._attributes.tilt = calculateTiltUpdate(this._attributes.tilt, isPot, deltaOverride);
  }

  /**
   * Applies discrete stamina degradation (per-rack or match wear).
   * Automatically transitions status to FATIGUED if stamina drops below 0.30.
   *
   * @param amount - Stamina points to subtract (defaults to 0.05)
   */
  public decayStamina(amount: number = PLAYER_PHYSICS_CONSTANTS.STAMINA_DEFAULT_RACK_DECAY): void {
    this._attributes.stamina = calculateDiscreteStaminaDecay(this._attributes.stamina, amount);
    this.syncFatigueStatus();
  }

  /**
   * Decays stamina over continuous virtual hours.
   *
   * @param hours - Virtual hours elapsed
   */
  public decayStaminaOverTime(hours: number): void {
    this._attributes.stamina = calculateContinuousStaminaDecay(this._attributes.stamina, hours);
    this.syncFatigueStatus();
  }

  /**
   * Synchronizes agent status with current stamina level.
   * Triggers transition to FATIGUED when stamina < 0.30, unless TERMINATED or SUSPENDED.
   */
  private syncFatigueStatus(): void {
    if (this._status === 'TERMINATED' || this._status === 'SUSPENDED') {
      return;
    }
    if (this._attributes.stamina < PLAYER_PHYSICS_CONSTANTS.FATIGUE_THRESHOLD) {
      if (this._status !== 'FATIGUED') {
        this._status = 'FATIGUED';
      }
    } else {
      if (this._status === 'FATIGUED') {
        this._status = this._activeTableId ? 'ACTIVE' : 'IDLE';
      }
    }
  }

  /**
   * Computes potting probability against an opponent under current environmental physics.
   *
   * @param fargoOpponent - Opponent Fargo rating (defaults to 500)
   * @param extraParams - Optional cut angle, distance, difficulty, cloth wear
   * @returns Potting probability clamped to [0.01, 0.99]
   */
  public calculatePotProbability(
    fargoOpponent: number = PLAYER_PHYSICS_CONSTANTS.FARGO_BASELINE,
    extraParams?: Omit<ShotPhysicsParameters, 'fargoPlayer' | 'fargoOpponent' | 'stamina' | 'tilt'>
  ): number {
    return calculateFargoPotProbability({
      fargoPlayer: this._attributes.fargoRate,
      fargoOpponent,
      stamina: this._attributes.stamina,
      tilt: this._attributes.tilt,
      ...extraParams,
    });
  }

  /**
   * Computes shot deliberation duration in milliseconds, incorporating stamina fatigue
   * and stochastic PRNG jitter if available in context.
   *
   * @param context - Optional simulation context
   * @returns Shot duration in milliseconds (>= 5000ms)
   */
  public calculateShotDurationMs(context?: SimulationContext): number {
    let jitter = 0;
    if (context?.prng) {
      const prng = context.getPrngStream ? context.getPrngStream('shot_duration', this.id) : context.prng;
      jitter = (prng.next() - 0.5) * 4.0; // [-2s, +2s] uniform jitter
    }
    const durationSec = calculateShotDuration(this._attributes.shotSpeedSec, this._attributes.stamina, jitter);
    return Math.round(durationSec * 1000);
  }

  /**
   * Handles table call paging event. Responds within shot speed latency or triggers
   * forfeit condition if response latency exceeds the 60s timeout window.
   *
   * @param event - The incoming table call paging event
   * @param _context - Optional simulation context
   * @returns Response simulation events
   */
  public handleTablePaging(event: SimulationEvent, _context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') {
      return [];
    }

    const payload = (event.payload ?? {}) as {
      matchId?: string;
      tableId?: string;
      responseDelayMs?: number;
    };

    const tableId = payload.tableId ?? event.targetId;
    const matchId = payload.matchId ?? null;

    this._activeTableId = tableId;
    this._activeMatchId = matchId;

    // Determine simulated response latency
    const responseLatencyMs =
      payload.responseDelayMs !== undefined
        ? payload.responseDelayMs
        : this._attributes.shotSpeedSec * 1000;

    // Check 60-second table paging timeout / forfeit threshold
    if (responseLatencyMs > PLAYER_PHYSICS_CONSTANTS.PAGING_TIMEOUT_MS) {
      return [
        {
          id: `timeout_${event.id}`,
          timestamp: event.timestamp + PLAYER_PHYSICS_CONSTANTS.PAGING_TIMEOUT_MS,
          type: 'PLAYER_CALL_TIMEOUT',
          targetId: event.targetId,
          payload: {
            agentId: this.id,
            matchId,
            tableId,
            reason: 'PAGING_WINDOW_EXPIRED_60S',
            forfeited: true,
          },
        },
      ];
    }

    // Successful check-in / table arrival within 60s window
    const newStatus =
      this._attributes.stamina < PLAYER_PHYSICS_CONSTANTS.FATIGUE_THRESHOLD ? 'FATIGUED' : 'ACTIVE';
    this.transitionTo(newStatus, 'Checked in to table following paging call');

    return [
      {
        id: `resp_${event.id}`,
        timestamp: event.timestamp + responseLatencyMs,
        type: 'MATCH',
        targetId: event.targetId,
        payload: {
          agentId: this.id,
          status: 'TABLE_ACKNOWLEDGED',
          matchId,
          tableId,
        },
      },
    ];
  }

  /**
   * Captures an immutable serializable state snapshot.
   * Guarantees status reports FATIGUED when stamina < 0.30 unless SUSPENDED or TERMINATED.
   */
  public override getStateSnapshot(): AgentStateSnapshot {
    const baseSnap = super.getStateSnapshot();
    const effectiveStatus =
      this._status === 'TERMINATED' || this._status === 'SUSPENDED'
        ? this._status
        : this._attributes.stamina < PLAYER_PHYSICS_CONSTANTS.FATIGUE_THRESHOLD
        ? 'FATIGUED'
        : this._status;

    return {
      ...baseSnap,
      status: effectiveStatus,
      stamina: this._attributes.stamina,
      tilt: this._attributes.tilt,
    };
  }
}
