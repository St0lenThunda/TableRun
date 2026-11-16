/**
 * @file venueEnvironment.ts
 * @description Autonomous Venue Fleet Environment for the TableRun Swarm Simulation.
 * Models physical billiard venues, multi-table fleet management, dynamic capacity,
 * ambient acoustics (crowd density and transient cheers), discrete lifecycle event handling,
 * and bit-exact state snapshot serialization and restoration.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <400 lines)
 * - Pure Engine Architecture (Zero DOM/Vue math, 100% headless TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit types, strict no-any)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  VenueEnvironment,
  VenueStateSnapshot,
  TableEntity,
  TableStateSnapshot,
  TableSize,
  TableState,
  TableStatus,
  SimulationEvent,
  SimulationContext,
} from '../core/types';
import { createTableEntity } from './tableEntity';

export const DEFAULT_BASE_NOISE_DB = 45;
export const DEFAULT_PEAK_NOISE_DB = 85;
export const MAX_ACOUSTIC_CEILING_DB = 105;
export const DEFAULT_CAPACITY_PER_TABLE = 12;
export const DEFAULT_NOISE_DECAY_RATE = 0.10;
export const DEFAULT_NOISE_REPORT_DELTA_DB = 3.0;

/** Configuration parameters for initializing a VenueEnvironment. */
export interface VenueEnvironmentConfig {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  readonly tableCount?: number;
  readonly tableSize?: TableSize;
  readonly tables?: TableEntity[];
  readonly capacity?: number;
  readonly baseNoiseDb?: number;
  readonly peakNoiseDb?: number;
  readonly noiseDecayRatePerSec?: number;
  readonly customData?: Record<string, unknown>;
}

/**
 * Concrete implementation of the VenueEnvironment contract.
 * Manages physical pool table fleets, dynamic capacity, room acoustics, and events.
 */
export class VenueEnvironmentImpl implements VenueEnvironment {
  public readonly id: string;
  public readonly name: string;
  public readonly slug?: string;
  public capacity: number;
  public readonly baseNoiseDb: number;
  public readonly peakNoiseDb: number;
  public readonly noiseDecayRatePerSec: number;

  public tables: TableEntity[] = [];
  private readonly tableMap: Map<string, TableEntity> = new Map();

  private currentOccupancy: number = 0;
  private transientNoiseDb: number = 0;
  private lastNoiseUpdateTimestamp: number = 0;
  private lastReportedNoiseDb: number = DEFAULT_BASE_NOISE_DB;
  private capacityLimitReported: boolean = false;
  private _overrideNoiseLevel?: number;

  constructor(config: VenueEnvironmentConfig) {
    this.id = config.id;
    this.name = config.name;
    this.slug = config.slug ?? config.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    this.baseNoiseDb = config.baseNoiseDb ?? DEFAULT_BASE_NOISE_DB;
    this.peakNoiseDb = config.peakNoiseDb ?? DEFAULT_PEAK_NOISE_DB;
    this.noiseDecayRatePerSec = config.noiseDecayRatePerSec ?? DEFAULT_NOISE_DECAY_RATE;

    if (config.tables && config.tables.length > 0) {
      for (const table of config.tables) this.addTable(table);
    } else {
      const count = Math.max(1, config.tableCount ?? 4);
      const size = config.tableSize ?? '9ft';
      for (let i = 1; i <= count; i++) {
        this.addTable(createTableEntity({ id: `${this.id}_t${i}`, venueId: this.id, tableNumber: i, size }));
      }
    }
    this.capacity = config.capacity ?? Math.max(1, this.tables.length * DEFAULT_CAPACITY_PER_TABLE);
  }

  // --- Acoustic & Capacity Operations ---
  public get noiseLevel(): number { return this._overrideNoiseLevel ?? Math.round(this.getAmbientNoise()); }
  public set noiseLevel(val: number) { this._overrideNoiseLevel = val; }
  public get ambientNoiseLevel(): number { return this.noiseLevel; }
  public getOccupancy(): number { return this.currentOccupancy; }
  public setOccupancy(val: number): void { this.currentOccupancy = Math.max(0, val); }
  public get isAtCapacity(): boolean { return this.currentOccupancy >= this.capacity; }

  public admit(count: number = 1): boolean {
    if (this.currentOccupancy + count > this.capacity) return false;
    this.currentOccupancy += count;
    return true;
  }

  public depart(count: number = 1): void {
    this.currentOccupancy = Math.max(0, this.currentOccupancy - count);
  }

  public getAmbientNoise(virtualTimeMs?: number): number {
    if (this._overrideNoiseLevel !== undefined) return this._overrideNoiseLevel;
    if (virtualTimeMs !== undefined && virtualTimeMs > this.lastNoiseUpdateTimestamp) {
      const elapsedSec = (virtualTimeMs - this.lastNoiseUpdateTimestamp) / 1000;
      this.transientNoiseDb = this.transientNoiseDb * Math.exp(-this.noiseDecayRatePerSec * elapsedSec);
      this.lastNoiseUpdateTimestamp = virtualTimeMs;
    }
    const ratio = this.capacity > 0 ? Math.min(1.0, this.currentOccupancy / this.capacity) : 0;
    const crowdNoise = this.baseNoiseDb + (this.peakNoiseDb - this.baseNoiseDb) * ratio;
    return Math.min(MAX_ACOUSTIC_CEILING_DB, crowdNoise + this.transientNoiseDb);
  }

  public injectTransientNoise(decibels: number, virtualTimeMs?: number): void {
    const now = virtualTimeMs ?? 0;
    this.getAmbientNoise(now);
    this.transientNoiseDb = Math.min(40, this.transientNoiseDb + Math.max(0, decibels));
    this.lastNoiseUpdateTimestamp = now;
  }

  // --- Fleet & Table Operations ---
  public addTable(table: TableEntity): void {
    if (!this.tableMap.has(table.id)) {
      this.tables.push(table);
      this.tableMap.set(table.id, table);
    }
  }

  public removeTable(tableId: string): boolean {
    const table = this.tableMap.get(tableId);
    if (!table) return false;
    this.tableMap.delete(tableId);
    const idx = this.tables.findIndex((t) => t.id === tableId);
    if (idx >= 0) this.tables.splice(idx, 1);
    return true;
  }

  public getTable(tableId: string): TableEntity | undefined { return this.tableMap.get(tableId); }
  public getTableByNumber(num: number): TableEntity | undefined { return this.tables.find((t) => t.tableNumber === num); }
  public getAvailableTables(): TableEntity[] { return this.tables.filter((t) => (t.state ?? t.status) === 'AVAILABLE'); }
  public getOccupiedTables(): TableEntity[] { return this.tables.filter((t) => (t.state ?? t.status) === 'IN_MATCH'); }
  public getMaintenanceTables(): TableEntity[] { return this.tables.filter((t) => (t.state ?? t.status) === 'MAINTENANCE'); }

  public occupyTable(tableId: string, matchId: string): void {
    const table = this.getTable(tableId);
    if (!table) throw new Error(`[VenueEnvironment] Table ${tableId} not found in venue ${this.id}`);
    if (typeof table.occupy === 'function') table.occupy(matchId);
    else {
      table.state = 'IN_MATCH';
      table.status = 'IN_MATCH';
      table.currentMatchId = matchId;
    }
    if (table.clothWear !== undefined) table.clothWear = Math.max(0, Number((table.clothWear - 0.005).toFixed(4)));
  }

  public liberateTable(tableId: string): void {
    const table = this.getTable(tableId);
    if (!table) throw new Error(`[VenueEnvironment] Table ${tableId} not found in venue ${this.id}`);
    const isWornOut = table.clothWear !== undefined && table.clothWear <= 0.0;
    if (isWornOut) {
      if (typeof table.flagMaintenance === 'function') table.flagMaintenance('WEAR_EXHAUSTED');
      else {
        table.state = 'MAINTENANCE';
        table.status = 'MAINTENANCE';
        table.currentMatchId = null;
      }
    } else {
      if (typeof table.liberate === 'function') table.liberate();
      else {
        table.state = 'AVAILABLE';
        table.status = 'AVAILABLE';
        table.currentMatchId = null;
      }
    }
  }

  // --- Discrete Event Handling ---
  public handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[] {
    const now = event.timestamp ?? context.currentTimestamp;
    const spawned: SimulationEvent[] = [];

    switch (event.type) {
      case 'AGENT_ARRIVED':
      case 'PLAYER_ARRIVED':
      case 'PLAYER_CHECK_IN': {
        this.currentOccupancy++;
        if (this.capacity > 0 && this.currentOccupancy / this.capacity >= 0.95 && !this.capacityLimitReported) {
          this.capacityLimitReported = true;
          spawned.push({
            id: `evt_cap_${now}_${this.id}`,
            timestamp: now,
            type: 'VENUE_CAPACITY_LIMIT',
            targetId: this.id,
            sourceId: this.id,
            payload: { venueId: this.id, currentOccupancy: this.currentOccupancy, capacity: this.capacity },
          });
        }
        this.checkNoiseShift(now, spawned);
        break;
      }
      case 'AGENT_DEPARTED': {
        this.currentOccupancy = Math.max(0, this.currentOccupancy - 1);
        if (this.capacity > 0 && this.currentOccupancy / this.capacity < 0.90) {
          this.capacityLimitReported = false;
        }
        this.checkNoiseShift(now, spawned);
        break;
      }
      case 'CROWD_CHEER': {
        const boost = typeof event.payload?.decibelBoost === 'number' ? event.payload.decibelBoost : 15;
        this.injectTransientNoise(boost, now);
        this.checkNoiseShift(now, spawned);
        break;
      }
      case 'MATCH_START':
      case 'TABLE_ASSIGNED': {
        const tableId = (event.payload?.tableId as string) || event.targetId;
        const matchId = (event.payload?.matchId as string) || (event.payload?.fixtureId as string) || 'match';
        if (this.getTable(tableId)) this.occupyTable(tableId, matchId);
        break;
      }
      case 'MATCH_COMPLETED':
      case 'TABLE_LIBERATED': {
        const tableId = (event.payload?.tableId as string) || event.targetId;
        if (this.getTable(tableId)) {
          this.liberateTable(tableId);
          const table = this.getTable(tableId);
          if ((table?.state ?? table?.status) === 'AVAILABLE') {
            spawned.push({
              id: `evt_table_avail_${now}_${tableId}`,
              timestamp: now,
              type: 'TABLE_AVAILABLE',
              targetId: tableId,
              sourceId: this.id,
              payload: { tableId, venueId: this.id, clothWear: table?.clothWear },
            });
          }
        }
        break;
      }
      case 'TABLE_MAINTENANCE_START':
      case 'TABLE_MAINTENANCE_TRIGGERED': {
        const tableId = (event.payload?.tableId as string) || event.targetId;
        const table = this.getTable(tableId);
        if (table) {
          if (typeof table.flagMaintenance === 'function') table.flagMaintenance();
          else { table.state = 'MAINTENANCE'; table.status = 'MAINTENANCE'; }
        }
        break;
      }
      case 'TABLE_MAINTENANCE_COMPLETED': {
        const tableId = (event.payload?.tableId as string) || event.targetId;
        const table = this.getTable(tableId);
        if (table) {
          if (typeof table.completeMaintenance === 'function') table.completeMaintenance();
          else { table.clothWear = 1.0; table.state = 'AVAILABLE'; table.status = 'AVAILABLE'; }
          spawned.push({
            id: `evt_table_ready_${now}_${tableId}`,
            timestamp: now,
            type: 'TABLE_AVAILABLE',
            targetId: tableId,
            sourceId: this.id,
            payload: { tableId, venueId: this.id, clothWear: 1.0 },
          });
        }
        break;
      }
      case 'RELOCATION': {
        const sourceTableId = event.payload?.sourceTableId as string;
        const targetTableId = event.payload?.targetTableId as string;
        const matchId = (event.payload?.matchId as string) || 'relocated_match';
        if (sourceTableId && this.getTable(sourceTableId)) {
          const src = this.getTable(sourceTableId)!;
          if (typeof src.flagMaintenance === 'function') src.flagMaintenance();
          else { src.state = 'MAINTENANCE'; src.status = 'MAINTENANCE'; src.currentMatchId = null; }
        }
        if (targetTableId && this.getTable(targetTableId)) {
          this.occupyTable(targetTableId, matchId);
        }
        break;
      }
    }
    return spawned;
  }

  private checkNoiseShift(timestamp: number, spawned: SimulationEvent[]): void {
    const currentNoise = this.getAmbientNoise(timestamp);
    if (Math.abs(currentNoise - this.lastReportedNoiseDb) >= DEFAULT_NOISE_REPORT_DELTA_DB) {
      this.lastReportedNoiseDb = currentNoise;
      spawned.push({
        id: `evt_noise_${timestamp}_${this.id}`,
        timestamp,
        type: 'VENUE_NOISE_SHIFT',
        targetId: this.id,
        sourceId: this.id,
        payload: { venueId: this.id, noiseLevelDb: Math.round(currentNoise * 10) / 10, occupancy: this.currentOccupancy },
      });
    }
  }

  // --- Snapshot Serialization & Restoration ---
  public getStateSnapshot(): VenueStateSnapshot {
    const tablesSnap: Record<string, TableStateSnapshot> = {};
    for (const table of this.tables) {
      tablesSnap[table.id] = typeof table.getStateSnapshot === 'function'
        ? table.getStateSnapshot()
        : {
            id: table.id, venueId: table.venueId ?? this.id, tableNumber: table.tableNumber, size: table.size,
            status: (table.status ?? table.state ?? 'AVAILABLE') as TableStatus,
            state: (table.state ?? table.status ?? 'AVAILABLE') as TableState,
            currentMatchId: table.currentMatchId, clothSpeed: table.clothSpeed,
            clothWear: table.clothWear ?? 1.0, racksPlayedCount: table.racksPlayedCount ?? 0,
          };
    }
    return {
      id: this.id, name: this.name, slug: this.slug, capacity: this.capacity, currentOccupancy: this.currentOccupancy,
      ambientNoise: this.baseNoiseDb, noiseLevel: Math.round(this.getAmbientNoise()), tables: tablesSnap,
      customData: {
        transientNoiseDb: this.transientNoiseDb,
        lastNoiseUpdateTimestamp: this.lastNoiseUpdateTimestamp,
        capacityLimitReported: this.capacityLimitReported,
        overrideNoiseLevel: this._overrideNoiseLevel,
        lastReportedNoiseDb: this.lastReportedNoiseDb,
      },
    };
  }

  public restoreStateSnapshot(snapshot: VenueStateSnapshot): void {
    if (!snapshot || typeof snapshot.id !== 'string') {
      throw new TypeError('[VenueEnvironment] Invalid venue snapshot payload.');
    }
    this.capacity = snapshot.capacity;
    this.currentOccupancy = snapshot.currentOccupancy ?? 0;
    this._overrideNoiseLevel = snapshot.customData?.overrideNoiseLevel as number | undefined;
    if (snapshot.customData) {
      this.transientNoiseDb = (snapshot.customData.transientNoiseDb as number) ?? 0;
      this.lastNoiseUpdateTimestamp = (snapshot.customData.lastNoiseUpdateTimestamp as number) ?? 0;
      this.capacityLimitReported = Boolean(snapshot.customData.capacityLimitReported);
      if (typeof snapshot.customData.lastReportedNoiseDb === 'number') {
        this.lastReportedNoiseDb = snapshot.customData.lastReportedNoiseDb;
      }
    }
    if (snapshot.tables) {
      for (const [tableId, snap] of Object.entries(snapshot.tables)) {
        const table = this.getTable(tableId);
        if (!table) continue;
        if (typeof table.restoreStateSnapshot === 'function') {
          table.restoreStateSnapshot(snap);
        } else {
          table.state = snap.state ?? snap.status ?? 'AVAILABLE';
          table.status = snap.status ?? snap.state ?? 'AVAILABLE';
          table.currentMatchId = snap.currentMatchId ?? null;
          table.clothWear = snap.clothWear ?? 1.0;
          table.clothSpeed = snap.clothSpeed;
          table.racksPlayedCount = snap.racksPlayedCount ?? 0;
        }
      }
    }
  }
}

/** Export alias for VenueEnvironmentImpl conforming to Swarm subsystem naming convention. */
export const SwarmVenueEnvironment = VenueEnvironmentImpl;
export type SwarmVenueEnvironment = VenueEnvironmentImpl;

/** Factory function creating a fully initialized VenueEnvironment. */
export function createVenueEnvironment(
  idOrConfig: string | VenueEnvironmentConfig,
  name?: string,
  tableCount?: number,
  tableSize?: TableSize
): VenueEnvironmentImpl {
  if (typeof idOrConfig === 'string') {
    return new VenueEnvironmentImpl({
      id: idOrConfig,
      name: name ?? idOrConfig,
      tableCount: tableCount ?? 4,
      tableSize: tableSize ?? '9ft',
    });
  }
  return new VenueEnvironmentImpl(idOrConfig);
}
