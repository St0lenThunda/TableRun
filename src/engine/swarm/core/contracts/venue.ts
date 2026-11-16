/**
 * @file contracts/venue.ts
 * @description Environmental & venue topology — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationEvent } from './events';
import type { SimulationContext } from './context';

/* ==========================================================================
   4. ENVIRONMENTAL & VENUE TOPOLOGY CONTRACTS
   ========================================================================== */

/** Physical billiard table dimensions. */
export type TableSize = '7ft' | '8ft' | '9ft' | '10ft';
export type TablePhysicalSize = TableSize;

/** Physical table operational lifecycle state. */
export type TableState =
  | 'AVAILABLE'
  | 'IN_MATCH'
  | 'WARMUP'
  | 'RESERVED'
  | 'MAINTENANCE';
export type TableStatus = TableState;
export type TableOperationalStatus = TableState;

/** Serializable snapshot of a physical table's state. */
export interface TableStateSnapshot {
  readonly id: string;
  readonly venueId: string;
  readonly tableNumber: number;
  readonly size: TableSize;
  readonly status: TableStatus;
  readonly state?: TableState;
  readonly currentMatchId: string | null;
  readonly clothSpeed?: number;
  readonly clothWear?: number;
  readonly racksPlayedCount: number;
  readonly customData?: Record<string, unknown>;
}

/** Contract for an individual physical table entity. */
export interface TableEntity {
  readonly id: string;
  readonly venueId: string;
  readonly tableNumber: number;
  readonly size: TableSize;
  status?: TableStatus;
  state?: TableState;
  currentMatchId: string | null;
  clothSpeed?: number;
  clothWear?: number;
  racksPlayedCount?: number;
  occupy?(matchId: string): void;
  liberate?(): void;
  flagMaintenance?(reason?: string): void;
  completeMaintenance?(newClothSpeed?: number): void;
  getStateSnapshot?(): TableStateSnapshot;
  restoreStateSnapshot?(snapshot: TableStateSnapshot): void;
}

/** Serializable snapshot of a venue environment. */
export interface VenueStateSnapshot {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  readonly ambientNoise?: number;
  readonly noiseLevel?: number;
  readonly currentOccupancy?: number;
  readonly capacity: number;
  readonly tables: Record<string, TableStateSnapshot>;
  readonly customData?: Record<string, unknown>;
}

/** Contract for a multi-table venue environment. */
export interface VenueEnvironment {
  readonly id: string;
  readonly name: string;
  readonly slug?: string;
  tables: TableEntity[] | Map<string, TableEntity>;
  capacity: number;
  noiseLevel?: number;
  ambientNoiseLevel?: number;
  getAvailableTables(): TableEntity[];
  occupyTable(tableId: string, matchId: string): void;
  liberateTable(tableId: string): void;
  handleEvent?(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  getStateSnapshot?(): VenueStateSnapshot;
  restoreStateSnapshot?(snapshot: VenueStateSnapshot): void;
}

/** League or tournament fixture representation. */
export interface Fixture {
  readonly id: string;
  readonly homeTeamId: string;
  readonly awayTeamId: string;
  readonly homeVenueId: string;
  readonly awayVenueId: string;
  readonly roundNumber: number;
  readonly scheduledTime: number;
  /** Nullable table allocation. Invariant: Teams on BYE have tableNumber: null! */
  tableNumber: number | null;
  readonly isBye?: boolean;
}

/** Table dispatch assignment record. */
export interface TableAssignment {
  readonly fixtureId: string;
  readonly venueId: string | null;
  readonly tableId: string | null;
  readonly tableNumber: number | null;
  readonly assignedAt?: number;
}

/** Venue routing and table packing engine interface. */
export interface VenueRouter {
  dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[];
}
