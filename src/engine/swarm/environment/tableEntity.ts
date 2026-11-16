/**
 * @file tableEntity.ts
 * @description Physical Billiard Table Entity & State Machine for TableRun Swarm Simulation.
 * Models table dimensions, operational lifecycle FSM, cloth speed wear degradation physics,
 * maintenance thresholds, and deterministic state snapshots.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <400 lines)
 * - Pure Engine Architecture (Zero Component Math, pure TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  TableSize,
  TableState,
  TableStatus,
  TableEntity,
  TableStateSnapshot,
} from '../core/types';

/** Fresh cloth wear coefficient (100% life). */
export const FRESH_CLOTH_WEAR = 1.0;
/** Hard physical minimum wear floor (extreme slick/burned cloth). */
export const MIN_CLOTH_WEAR = 0.10;
/** Default cloth wear reduction per standard rack (0.5% wear). */
export const DEFAULT_WEAR_PER_RACK = 0.005;
/** Wear threshold triggering automated re-felting maintenance (30% remaining). */
export const DEFAULT_MAINTENANCE_THRESHOLD = 0.30;
/** Pristine worsted wool cloth speed index (e.g. Simonis 860). */
export const PRISTINE_CLOTH_SPEED = 1.0;
/** Worn, napped, chalk-packed cloth speed index. */
export const WORN_CLOTH_SPEED = 0.60;

/** Qualitative condition taxonomy for billiard table felt. */
export type ClothCondition = 'PRISTINE' | 'GOOD' | 'WORN' | 'DEGRADED';

/** Physical geometry and dimension metadata for a standard billiard table. */
export interface TableDimensions {
  readonly size: TableSize;
  readonly name: string;
  readonly lengthInches: number;
  readonly widthInches: number;
  readonly lengthMeters: number;
  readonly widthMeters: number;
  readonly surfaceAreaSqMeters: number;
  readonly diagonalInches: number;
  readonly shotDistanceFactor: number;
}

/** Registry of physical specifications across standard cue-sports table formats. */
export const TABLE_DIMENSIONS: Record<TableSize, TableDimensions> = {
  '7ft': {
    size: '7ft', name: 'Bar Box',
    lengthInches: 76, widthInches: 38,
    lengthMeters: 1.9304, widthMeters: 0.9652,
    surfaceAreaSqMeters: 1.863, diagonalInches: 84.97, shotDistanceFactor: 0.78,
  },
  '8ft': {
    size: '8ft', name: 'Pro-8',
    lengthInches: 88, widthInches: 44,
    lengthMeters: 2.2352, widthMeters: 1.1176,
    surfaceAreaSqMeters: 2.498, diagonalInches: 98.39, shotDistanceFactor: 0.89,
  },
  '9ft': {
    size: '9ft', name: 'Tournament Regulation',
    lengthInches: 100, widthInches: 50,
    lengthMeters: 2.5400, widthMeters: 1.2700,
    surfaceAreaSqMeters: 3.226, diagonalInches: 111.80, shotDistanceFactor: 1.00,
  },
  '10ft': {
    size: '10ft', name: 'Big Foot',
    lengthInches: 112, widthInches: 56,
    lengthMeters: 2.8448, widthMeters: 1.4224,
    surfaceAreaSqMeters: 4.046, diagonalInches: 125.22, shotDistanceFactor: 1.12,
  },
};

/** Base error class for physical table domain exceptions. */
export class TableError extends Error {
  public readonly tableId: string;

  constructor(message: string, tableId: string) {
    super(`[TableEntity:${tableId}] ${message}`);
    this.name = 'TableError';
    this.tableId = tableId;
  }
}

/** Error thrown when an invalid state transition is attempted on a table entity. */
export class IllegalTableStateTransitionError extends TableError {
  public readonly currentState: TableState;
  public readonly attemptedAction: string;
  public readonly targetState?: TableState;

  constructor(
    tableId: string,
    currentState: TableState,
    attemptedAction: string,
    targetState?: TableState
  ) {
    super(
      `Cannot execute '${attemptedAction}' from state '${currentState}'` +
        (targetState ? ` to '${targetState}'` : ''),
      tableId
    );
    this.name = 'IllegalTableStateTransitionError';
    this.currentState = currentState;
    this.attemptedAction = attemptedAction;
    this.targetState = targetState;
  }
}

/** Configuration options for instantiating a TableEntity. */
export interface TableEntityConfig {
  readonly id: string;
  readonly venueId: string;
  readonly tableNumber: number;
  readonly size?: TableSize;
  readonly initialState?: TableState;
  readonly initialWear?: number;
  readonly wearPerRack?: number;
  readonly maintenanceThreshold?: number;
}

/**
 * Concrete implementation of the TableEntity contract.
 * Encapsulates the physical table finite state machine, cloth wear physics,
 * continuous speed calculation, and bit-exact state snapshot serialization.
 */
export class TableEntityImpl implements TableEntity {
  public readonly id: string;
  public readonly venueId: string;
  public readonly tableNumber: number;
  public readonly size: TableSize;
  public readonly dimensions: TableDimensions;
  public readonly wearPerRack: number;
  public readonly maintenanceThreshold: number;

  private _state: TableState;
  public currentMatchId: string | null = null;
  private _clothWear: number;
  private _clothSpeed: number;
  public racksPlayedCount: number = 0;
  public totalRacksLifetime: number = 0;

  constructor(config: TableEntityConfig) {
    this.id = config.id;
    this.venueId = config.venueId;
    this.tableNumber = config.tableNumber;
    this.size = config.size ?? '9ft';
    this.dimensions = TABLE_DIMENSIONS[this.size] ?? TABLE_DIMENSIONS['9ft'];
    this.wearPerRack = config.wearPerRack ?? DEFAULT_WEAR_PER_RACK;
    this.maintenanceThreshold = config.maintenanceThreshold ?? DEFAULT_MAINTENANCE_THRESHOLD;

    this._state = config.initialState ?? 'AVAILABLE';
    const initWear = config.initialWear ?? FRESH_CLOTH_WEAR;
    this._clothWear = Math.max(MIN_CLOTH_WEAR, Math.min(FRESH_CLOTH_WEAR, initWear));
    this._clothSpeed = this.computeClothSpeed(this._clothWear);
  }

  // --- Synchronized Lifecycle State & Status ---
  public get state(): TableState { return this._state; }
  public set state(val: TableState) { this._state = val; }
  public get status(): TableStatus { return this._state; }
  public set status(val: TableStatus) { this._state = val; }

  // --- Cloth Physics & Health Metrics ---
  public get clothWear(): number { return this._clothWear; }
  public set clothWear(val: number) {
    this._clothWear = Math.max(0, Math.min(FRESH_CLOTH_WEAR, val));
    this._clothSpeed = this.computeClothSpeed(this._clothWear);
  }

  public get clothSpeed(): number { return this._clothSpeed; }
  public set clothSpeed(val: number) {
    this._clothSpeed = Math.max(WORN_CLOTH_SPEED, Math.min(PRISTINE_CLOTH_SPEED, val));
  }

  public get clothCondition(): ClothCondition {
    if (this._clothWear >= 0.85) return 'PRISTINE';
    if (this._clothWear >= 0.60) return 'GOOD';
    if (this._clothWear > this.maintenanceThreshold) return 'WORN';
    return 'DEGRADED';
  }

  public get needsMaintenance(): boolean {
    return this._clothWear <= this.maintenanceThreshold;
  }

  public get isAvailable(): boolean {
    return this._state === 'AVAILABLE';
  }

  // --- Finite State Machine Transitions ---

  /** Occupies the table with an active match. */
  public occupy(matchId: string): void {
    if (!matchId || typeof matchId !== 'string' || matchId.trim() === '') {
      throw new TableError('Cannot occupy table with empty matchId', this.id);
    }
    const targetMatchId = matchId.trim();
    if (this._state === 'IN_MATCH' || this._state === 'MAINTENANCE') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'occupy', 'IN_MATCH');
    }
    if (this._state === 'WARMUP' && this.currentMatchId !== targetMatchId) {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'occupy', 'IN_MATCH');
    }
    if (this._state === 'RESERVED' && this.currentMatchId !== null && this.currentMatchId !== targetMatchId) {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'occupy', 'IN_MATCH');
    }
    this.currentMatchId = targetMatchId;
    this._state = 'IN_MATCH';
  }

  /** Liberates the table, returning it to AVAILABLE state and clearing the match linkage. */
  public liberate(): void {
    if (this._state === 'AVAILABLE') return;
    if (this._state === 'MAINTENANCE') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'liberate', 'AVAILABLE');
    }
    this.currentMatchId = null;
    this._state = 'AVAILABLE';
  }

  /** Reserves the table for an upcoming fixture. */
  public reserve(matchId?: string): void {
    if (this._state !== 'AVAILABLE') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'reserve', 'RESERVED');
    }
    this.currentMatchId = matchId ?? null;
    this._state = 'RESERVED';
  }

  /** Cancels an active reservation, returning table to AVAILABLE. */
  public cancelReservation(): void {
    if (this._state === 'AVAILABLE') return;
    if (this._state !== 'RESERVED') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'cancelReservation', 'AVAILABLE');
    }
    this.currentMatchId = null;
    this._state = 'AVAILABLE';
  }

  /** Begins player practice / warmup on the table. */
  public startWarmup(matchId?: string): void {
    if (this._state !== 'AVAILABLE' && this._state !== 'RESERVED') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'startWarmup', 'WARMUP');
    }
    if (matchId) this.currentMatchId = matchId;
    this._state = 'WARMUP';
  }

  /** Concludes warmup period, returning table to AVAILABLE. */
  public endWarmup(): void {
    if (this._state === 'AVAILABLE') return;
    if (this._state !== 'WARMUP') {
      throw new IllegalTableStateTransitionError(this.id, this._state, 'endWarmup', 'AVAILABLE');
    }
    this.currentMatchId = null;
    this._state = 'AVAILABLE';
  }

  /** Flags the table for maintenance. Allowed from any state. */
  public flagMaintenance(_reason?: string): void {
    this.currentMatchId = null;
    this._state = 'MAINTENANCE';
  }

  /** Concludes maintenance, fully restoring cloth wear, speed, and resetting rack counter. */
  public completeMaintenance(newClothSpeed?: number): void {
    if (this._state !== 'MAINTENANCE') return;
    this._clothWear = FRESH_CLOTH_WEAR;
    this._clothSpeed = newClothSpeed !== undefined
      ? Math.max(WORN_CLOTH_SPEED, Math.min(PRISTINE_CLOTH_SPEED, newClothSpeed))
      : PRISTINE_CLOTH_SPEED;
    this.racksPlayedCount = 0;
    this.currentMatchId = null;
    this._state = 'AVAILABLE';
  }

  // --- Physics & Degradation Mechanics ---

  /** Records completion of a simulated rack, degrading cloth wear proportional to shot intensity. */
  public recordRack(shotIntensity: number = 1.0): void {
    const intensity = Math.max(0, shotIntensity);
    const deltaWear = this.wearPerRack * intensity;
    this._clothWear = Math.max(MIN_CLOTH_WEAR, this._clothWear - deltaWear);
    this._clothSpeed = this.computeClothSpeed(this._clothWear);
    this.racksPlayedCount += 1;
    this.totalRacksLifetime += 1;
  }

  /** Computes cloth speed S(W) = 0.60 + 0.40 * (W - 0.10) / 0.90. */
  private computeClothSpeed(wear: number): number {
    const speed =
      WORN_CLOTH_SPEED +
      (PRISTINE_CLOTH_SPEED - WORN_CLOTH_SPEED) *
        ((wear - MIN_CLOTH_WEAR) / (FRESH_CLOTH_WEAR - MIN_CLOTH_WEAR));
    return Math.max(WORN_CLOTH_SPEED, Math.min(PRISTINE_CLOTH_SPEED, Number(speed.toFixed(4))));
  }

  // --- Snapshot Serialization & Restoration ---

  /** Captures an immutable serializable snapshot of the table entity state. */
  public getStateSnapshot(): TableStateSnapshot {
    return {
      id: this.id,
      venueId: this.venueId,
      tableNumber: this.tableNumber,
      size: this.size,
      status: this._state,
      state: this._state,
      currentMatchId: this.currentMatchId,
      clothSpeed: Number(this._clothSpeed.toFixed(4)),
      clothWear: Number(this._clothWear.toFixed(4)),
      racksPlayedCount: this.racksPlayedCount,
      customData: {
        condition: this.clothCondition,
        totalRacksLifetime: this.totalRacksLifetime,
      },
    };
  }

  /** Restores table state from a previously captured snapshot. */
  public restoreStateSnapshot(snapshot: TableStateSnapshot): void {
    if (!snapshot || typeof snapshot !== 'object') {
      throw new TableError('Invalid snapshot payload', this.id);
    }
    const restoredState = snapshot.state ?? snapshot.status ?? 'AVAILABLE';
    this._state = restoredState;
    this.currentMatchId = snapshot.currentMatchId ?? null;
    this._clothWear = Math.max(
      MIN_CLOTH_WEAR,
      Math.min(FRESH_CLOTH_WEAR, snapshot.clothWear ?? FRESH_CLOTH_WEAR)
    );
    this._clothSpeed = snapshot.clothSpeed ?? this.computeClothSpeed(this._clothWear);
    this.racksPlayedCount = Math.max(0, snapshot.racksPlayedCount ?? 0);
    if (snapshot.customData && typeof snapshot.customData.totalRacksLifetime === 'number') {
      this.totalRacksLifetime = snapshot.customData.totalRacksLifetime;
    }
  }
}

/** Export alias for TableEntityImpl conforming to Swarm subsystem naming convention. */
export const SwarmTableEntity = TableEntityImpl;
export type SwarmTableEntity = TableEntityImpl;

/** Factory function for creating a fully configured TableEntityImpl instance. */
export function createTableEntity(config: TableEntityConfig): TableEntityImpl {
  return new TableEntityImpl(config);
}
