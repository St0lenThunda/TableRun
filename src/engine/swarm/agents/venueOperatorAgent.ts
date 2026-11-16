/**
 * @file venueOperatorAgent.ts
 * @description Autonomous Venue Operator Agent Archetype for the TableRun Swarm Simulation.
 * Manages physical pool table operational lifecycle states, cloth speed wear degradation,
 * automated re-felting maintenance cycles, room capacity, and dynamic ambient acoustics.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <400 lines)
 * - Pure Engine Architecture (Zero Component Math, pure TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseAgent } from './baseAgent';
import type {
  SimulationEvent,
  SimulationContext,
  AgentStateSnapshot,
  TableState,
} from '../core/types';

/** Default cloth wear reduction per rack simulated (0.5% wear per rack). */
export const DEFAULT_WEAR_PER_RACK = 0.005;
/** Wear threshold triggering automated re-felting maintenance (30% remaining). */
export const DEFAULT_WEAR_THRESHOLD = 0.30;
/** Hard physical minimum wear floor (extreme slick/burned cloth). */
export const MIN_CLOTH_WEAR = 0.10;
/** Fresh cloth wear coefficient after re-felting. */
export const FRESH_CLOTH_WEAR = 1.0;
/** Default virtual duration to strip and re-felt a pool table (30 minutes in ms). */
export const DEFAULT_REFELT_DURATION_MS = 30 * 60 * 1000;
/** Baseline ambient noise of an empty pool hall in decibels. */
export const DEFAULT_BASE_NOISE_DB = 45;
/** Peak ambient noise of a packed bar at full capacity in decibels. */
export const DEFAULT_PEAK_NOISE_DB = 85;
/** Absolute maximum acoustic ceiling in decibels. */
export const MAX_ACOUSTIC_CEILING_DB = 105;
/** Default venue fire marshal / room capacity limit. */
export const DEFAULT_MAX_CAPACITY = 100;
/** Exponential decay constant for transient noise bursts (half-life ~6.93s). */
export const DEFAULT_NOISE_DECAY_RATE = 0.10;
/** Minimum decibel delta required to emit a VENUE_NOISE_SHIFT event. */
export const DEFAULT_NOISE_REPORT_DELTA_DB = 3.0;

/** Configuration parameters for initializing a VenueOperatorAgent. */
export interface VenueOperatorAgentConfig {
  readonly id: string;
  readonly name: string;
  readonly venueId: string;
  readonly managedTableIds?: readonly string[];
  readonly clothWearPerRack?: number;
  readonly clothWearThreshold?: number;
  readonly reFeltDurationMs?: number;
  readonly baseNoiseDb?: number;
  readonly peakNoiseDb?: number;
  readonly maxCapacity?: number;
  readonly noiseDecayRatePerSec?: number;
  readonly noiseReportDeltaDb?: number;
}

/** Operational tracking record for a managed pool table. */
export interface TableMaintenanceRecord {
  tableId: string;
  state: TableState;
  clothWear: number;
  racksPlayed: number;
  pendingMaintenance: boolean;
  maintenanceStartedAt?: number;
}

/**
 * Autonomous Venue Operator Agent managing table maintenance states,
 * cloth degradation, room capacity, and dynamic acoustics.
 */
export class VenueOperatorAgent extends BaseAgent {
  public readonly venueId: string;
  public readonly clothWearPerRack: number;
  public readonly clothWearThreshold: number;
  public readonly reFeltDurationMs: number;
  public readonly baseNoiseDb: number;
  public readonly peakNoiseDb: number;
  public readonly maxCapacity: number;
  public readonly noiseDecayRatePerSec: number;
  public readonly noiseReportDeltaDb: number;

  private readonly tables: Map<string, TableMaintenanceRecord> = new Map();
  private currentOccupancy: number = 0;
  private transientNoiseDb: number = 0;
  private lastNoiseUpdateTimestamp: number = 0;
  private lastReportedNoiseDb: number = DEFAULT_BASE_NOISE_DB;
  private capacityLimitReported: boolean = false;

  constructor(config: VenueOperatorAgentConfig) {
    super(config.id, 'VENUE_OPERATOR', config.name, 'ACTIVE');
    this.venueId = config.venueId;
    this.clothWearPerRack = config.clothWearPerRack ?? DEFAULT_WEAR_PER_RACK;
    this.clothWearThreshold = config.clothWearThreshold ?? DEFAULT_WEAR_THRESHOLD;
    this.reFeltDurationMs = config.reFeltDurationMs ?? DEFAULT_REFELT_DURATION_MS;
    this.baseNoiseDb = config.baseNoiseDb ?? DEFAULT_BASE_NOISE_DB;
    this.peakNoiseDb = config.peakNoiseDb ?? DEFAULT_PEAK_NOISE_DB;
    this.maxCapacity = Math.max(1, config.maxCapacity ?? DEFAULT_MAX_CAPACITY);
    this.noiseDecayRatePerSec = config.noiseDecayRatePerSec ?? DEFAULT_NOISE_DECAY_RATE;
    this.noiseReportDeltaDb = config.noiseReportDeltaDb ?? DEFAULT_NOISE_REPORT_DELTA_DB;

    if (config.managedTableIds) {
      for (const tableId of config.managedTableIds) {
        this.registerTable(tableId);
      }
    }

    this.registerHandler('TABLE_ASSIGNED', this.handleTableAssigned.bind(this));
    this.registerHandler('MATCH_START', this.handleTableAssigned.bind(this));
    this.registerHandler('TABLE_WARMUP_START', this.handleWarmupStart.bind(this));
    this.registerHandler('TABLE_WARMUP_END', this.handleWarmupEnd.bind(this));
    this.registerHandler('RACK_COMPLETED', this.handleRackCompleted.bind(this));
    this.registerHandler('RACK_CONCLUDED', this.handleRackCompleted.bind(this));
    this.registerHandler('TABLE_LIBERATED', this.handleTableLiberated.bind(this));
    this.registerHandler('MATCH_COMPLETED', this.handleTableLiberated.bind(this));
    this.registerHandler('TABLE_MAINTENANCE_START', this.handleMaintenanceStart.bind(this));
    this.registerHandler('TABLE_MAINTENANCE_COMPLETED', this.handleMaintenanceCompleted.bind(this));
    this.registerHandler('AGENT_ARRIVED', this.handlePersonArrival.bind(this));
    this.registerHandler('PLAYER_ARRIVED', this.handlePersonArrival.bind(this));
    this.registerHandler('PLAYER_CHECK_IN', this.handlePersonArrival.bind(this));
    this.registerHandler('AGENT_DEPARTED', this.handlePersonDeparture.bind(this));
    this.registerHandler('CROWD_CHEER', this.handleCrowdCheer.bind(this));
  }

  public registerTable(tableId: string, initialWear: number = FRESH_CLOTH_WEAR, initialState: TableState = 'AVAILABLE'): void {
    this.tables.set(tableId, {
      tableId,
      state: initialState,
      clothWear: Math.max(MIN_CLOTH_WEAR, Math.min(FRESH_CLOTH_WEAR, initialWear)),
      racksPlayed: 0,
      pendingMaintenance: false,
    });
  }

  public getTableRecord(tableId: string): TableMaintenanceRecord | undefined {
    return this.tables.get(tableId);
  }

  public getTableWear(tableId: string): number {
    return this.tables.get(tableId)?.clothWear ?? FRESH_CLOTH_WEAR;
  }

  public getTableState(tableId: string): TableState | undefined {
    return this.tables.get(tableId)?.state;
  }

  public getOccupancy(): number {
    return this.currentOccupancy;
  }

  public setOccupancy(occupancy: number): void {
    this.currentOccupancy = Math.max(0, occupancy);
  }

  public getAmbientNoiseDb(virtualTimeMs?: number): number {
    if (virtualTimeMs !== undefined && virtualTimeMs > this.lastNoiseUpdateTimestamp) {
      const elapsedSec = (virtualTimeMs - this.lastNoiseUpdateTimestamp) / 1000;
      this.transientNoiseDb = this.transientNoiseDb * Math.exp(-this.noiseDecayRatePerSec * elapsedSec);
      this.lastNoiseUpdateTimestamp = virtualTimeMs;
    }
    const occupancyRatio = Math.min(1.0, this.currentOccupancy / this.maxCapacity);
    const crowdNoise = this.baseNoiseDb + (this.peakNoiseDb - this.baseNoiseDb) * occupancyRatio;
    return Math.min(MAX_ACOUSTIC_CEILING_DB, crowdNoise + this.transientNoiseDb);
  }

  public injectTransientNoise(decibels: number, virtualTimeMs: number): void {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return;
    this.getAmbientNoiseDb(virtualTimeMs);
    this.transientNoiseDb = Math.min(40, this.transientNoiseDb + Math.max(0, decibels));
    this.lastNoiseUpdateTimestamp = virtualTimeMs;
  }

  private handleTableAssigned(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const record = this.tables.get(tableId);
    if (record) {
      record.state = 'IN_MATCH';
      if (context) this.syncTableToContext(tableId, context);
    }
    return [];
  }

  private handleWarmupStart(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const record = this.tables.get(tableId);
    if (record && record.state === 'AVAILABLE') {
      record.state = 'WARMUP';
      if (context) this.syncTableToContext(tableId, context);
    }
    return [];
  }

  private handleWarmupEnd(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const record = this.tables.get(tableId);
    if (record && record.state === 'WARMUP') {
      record.state = 'AVAILABLE';
      if (context) this.syncTableToContext(tableId, context);
    }
    return [];
  }

  private handleRackCompleted(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = event.payload?.tableId as string;
    const now = context?.currentTimestamp ?? event.timestamp;
    const spawned: SimulationEvent[] = [];

    if (tableId && this.tables.has(tableId)) {
      const record = this.tables.get(tableId)!;
      record.racksPlayed++;
      record.clothWear = Math.max(MIN_CLOTH_WEAR, record.clothWear - this.clothWearPerRack);

      if (context) this.syncTableToContext(tableId, context);

      if (record.clothWear <= this.clothWearThreshold) {
        record.pendingMaintenance = true;
        if (record.state === 'AVAILABLE') {
          spawned.push(...this.initiateTableMaintenance(tableId, now));
        }
      }
    }
    return spawned;
  }

  private handleTableLiberated(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const record = this.tables.get(tableId);
    const now = context?.currentTimestamp ?? event.timestamp;

    if (record) {
      if (record.pendingMaintenance) {
        return this.initiateTableMaintenance(tableId, now);
      } else {
        record.state = 'AVAILABLE';
        if (context) this.syncTableToContext(tableId, context);
        return [
          {
            id: `evt_table_avail_${now}_${tableId}`,
            timestamp: now,
            type: 'TABLE_AVAILABLE',
            targetId: tableId,
            sourceId: this.id,
            payload: { tableId, venueId: this.venueId, clothWear: record.clothWear },
          },
        ];
      }
    }
    return [];
  }

  private handleMaintenanceStart(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const now = context?.currentTimestamp ?? event.timestamp;
    return this.initiateTableMaintenance(tableId, now);
  }

  private handleMaintenanceCompleted(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const tableId = (event.payload?.tableId as string) || event.targetId;
    const record = this.tables.get(tableId);
    const now = context?.currentTimestamp ?? event.timestamp;

    if (record) {
      record.clothWear = FRESH_CLOTH_WEAR;
      record.racksPlayed = 0;
      record.pendingMaintenance = false;
      record.state = 'AVAILABLE';
      record.maintenanceStartedAt = undefined;
      if (context) this.syncTableToContext(tableId, context);

      return [
        {
          id: `evt_table_ready_${now}_${tableId}`,
          timestamp: now,
          type: 'TABLE_AVAILABLE',
          targetId: tableId,
          sourceId: this.id,
          payload: { tableId, venueId: this.venueId, clothWear: FRESH_CLOTH_WEAR },
        },
      ];
    }
    return [];
  }

  private handlePersonArrival(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    this.currentOccupancy++;
    const now = event.timestamp ?? context?.currentTimestamp ?? 0;
    const spawned: SimulationEvent[] = [];
    const ratio = this.currentOccupancy / this.maxCapacity;

    if (ratio >= 0.95 && !this.capacityLimitReported) {
      this.capacityLimitReported = true;
      spawned.push({
        id: `evt_capacity_${now}_${this.venueId}`,
        timestamp: now,
        type: 'VENUE_CAPACITY_LIMIT',
        targetId: this.venueId,
        sourceId: this.id,
        payload: { venueId: this.venueId, currentOccupancy: this.currentOccupancy, maxCapacity: this.maxCapacity },
      });
    }

    this.checkAndEmitNoiseShift(now, spawned, context);
    return spawned;
  }

  private handlePersonDeparture(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    this.currentOccupancy = Math.max(0, this.currentOccupancy - 1);
    const now = event.timestamp ?? context?.currentTimestamp ?? 0;
    const spawned: SimulationEvent[] = [];

    if (this.currentOccupancy / this.maxCapacity < 0.90) {
      this.capacityLimitReported = false;
    }

    this.checkAndEmitNoiseShift(now, spawned, context);
    return spawned;
  }

  private handleCrowdCheer(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const boost = typeof event.payload?.decibelBoost === 'number' ? event.payload.decibelBoost : 15;
    const now = event.timestamp ?? context?.currentTimestamp ?? 0;
    const spawned: SimulationEvent[] = [];

    this.injectTransientNoise(boost, now);
    this.checkAndEmitNoiseShift(now, spawned, context);
    return spawned;
  }

  private initiateTableMaintenance(tableId: string, timestamp: number): SimulationEvent[] {
    const record = this.tables.get(tableId);
    if (!record) return [];

    record.state = 'MAINTENANCE';
    record.pendingMaintenance = false;
    record.maintenanceStartedAt = timestamp;

    return [
      {
        id: `evt_maint_started_${timestamp}_${tableId}`,
        timestamp,
        type: 'TABLE_MAINTENANCE_START',
        targetId: tableId,
        sourceId: this.id,
        payload: { tableId, venueId: this.venueId, estimatedDurationMs: this.reFeltDurationMs },
      },
      {
        id: `evt_maint_finish_${timestamp + this.reFeltDurationMs}_${tableId}`,
        timestamp: timestamp + this.reFeltDurationMs,
        type: 'TABLE_MAINTENANCE_COMPLETED',
        targetId: this.id,
        sourceId: this.id,
        payload: { tableId, venueId: this.venueId },
      },
    ];
  }

  private checkAndEmitNoiseShift(timestamp: number, spawned: SimulationEvent[], context?: SimulationContext): void {
    const currentNoise = this.getAmbientNoiseDb(timestamp);
    if (Math.abs(currentNoise - this.lastReportedNoiseDb) >= this.noiseReportDeltaDb) {
      this.lastReportedNoiseDb = currentNoise;
      if (context?.getVenue) {
        const venue = context.getVenue(this.venueId);
        if (venue) venue.noiseLevel = Math.round(currentNoise);
      }
      spawned.push({
        id: `evt_noise_${timestamp}_${this.venueId}`,
        timestamp,
        type: 'VENUE_NOISE_SHIFT',
        targetId: this.venueId,
        sourceId: this.id,
        payload: {
          venueId: this.venueId,
          noiseLevelDb: Math.round(currentNoise * 10) / 10,
          occupancy: this.currentOccupancy,
        },
      });
    }
  }

  private syncTableToContext(tableId: string, context: SimulationContext): void {
    const record = this.tables.get(tableId);
    if (!record || !context.getTable) return;
    const table = context.getTable(tableId);
    if (table) {
      table.state = record.state;
      table.clothWear = record.clothWear;
    }
  }

  public override getStateSnapshot(): AgentStateSnapshot {
    const baseSnap = super.getStateSnapshot();
    const tablesObj: Record<string, unknown> = {};
    for (const [id, rec] of this.tables.entries()) {
      tablesObj[id] = { ...rec };
    }
    return {
      ...baseSnap,
      activeVenueId: this.venueId,
      attributes: {
        currentOccupancy: this.currentOccupancy,
        transientNoiseDb: this.transientNoiseDb,
        lastReportedNoiseDb: this.lastReportedNoiseDb,
        lastNoiseUpdateTimestamp: this.lastNoiseUpdateTimestamp,
        tables: tablesObj,
      },
    };
  }

  public override restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    super.restoreStateSnapshot(snapshot);
    const attr = snapshot.attributes;
    if (attr) {
      this.currentOccupancy = (attr.currentOccupancy as number) ?? 0;
      this.transientNoiseDb = (attr.transientNoiseDb as number) ?? 0;
      this.lastReportedNoiseDb = (attr.lastReportedNoiseDb as number) ?? DEFAULT_BASE_NOISE_DB;
      this.lastNoiseUpdateTimestamp = (attr.lastNoiseUpdateTimestamp as number) ?? 0;
      if (attr.tables && typeof attr.tables === 'object') {
        this.tables.clear();
        for (const [id, rec] of Object.entries(attr.tables as Record<string, TableMaintenanceRecord>)) {
          this.tables.set(id, { ...rec });
        }
      }
    }
  }
}
