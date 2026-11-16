/**
 * @file venueRouter.ts
 * @description Venue Routing, Dynamic Table Packing, Inter-Venue Travel, and Emergency
 * Table Relocation Engine for the TableRun Swarm Simulation.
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
  Fixture,
  TableAssignment,
  VenueRouter,
  VenueEnvironment,
  TableEntity,
} from '../core/types';

/** Distance matrix mapping source venue ID -> target venue ID -> distance in miles. */
export type VenueDistanceMap = Record<string, Record<string, number>>;

/** Configuration options for initializing the Venue Router. */
export interface VenueRouterConfig {
  /** Default virtual timestamp fallback if omitted (default: 0). */
  readonly defaultTimestamp?: number;
  /** Custom distance matrix between venues in miles. */
  readonly travelDistances?: VenueDistanceMap;
  /** Allocation strategy when multiple tables are free ('LOWEST_NUMBER' | 'FIFO' | 'LEAST_WORN'). */
  readonly packingStrategy?: 'LOWEST_NUMBER' | 'FIFO' | 'LEAST_WORN';
}

/** Relocation request specification. */
export interface RelocationRequest {
  /** The unique match identifier being translocated. */
  readonly matchId: string;
  /** ID of the physical table suffering mechanical/cloth failure. */
  readonly sourceTableId: string;
  /** Optional specific destination table ID (auto-allocates next available table if omitted). */
  readonly targetTableId?: string;
  /** ID of the venue housing the tables. */
  readonly venueId: string;
  /** Rationale for emergency transfer (e.g., 'CLOTH_TEAR', 'MECHANICAL_DEFECT'). */
  readonly reason?: string;
}

/** Outcome of an emergency table relocation attempt. */
export interface RelocationResult {
  /** True if the match was immediately relocated to an available table. */
  readonly success: boolean;
  /** Unique match identifier. */
  readonly matchId: string;
  /** Table from which the match was evacuated. */
  readonly previousTableId: string;
  /** New physical table assigned to the match (null if queued). */
  readonly currentTableId: string | null;
  /** New physical table number (null if queued). */
  readonly targetTableNumber: number | null;
  /** Venue identifier. */
  readonly venueId: string;
  /** Transfer justification. */
  readonly reason: string;
  /** True if relocation was queued due to zero available alternate tables. */
  readonly queued: boolean;
  /** Virtual timestamp of relocation. */
  readonly relocatedAt?: number;
}

// --- Pure Domain Helper Functions ---

/**
 * Authoritative guard determining if a fixture represents a non-playing BYE.
 * Checks boolean flag, canonical 'BYE' team names, and missing opponent IDs.
 *
 * @param fixture - Fixture to inspect
 * @returns boolean - True if the fixture represents a BYE
 */
export function isByeFixture(fixture: Fixture): boolean {
  if (!fixture) return false;
  return Boolean(
    fixture.isBye === true ||
    fixture.awayTeamId === 'BYE' ||
    fixture.homeTeamId === 'BYE' ||
    fixture.awayVenueId === 'NONE' ||
    fixture.awayTeamId === '' ||
    fixture.awayTeamId == null
  );
}

/**
 * Assigns a physical table to a fixture with invariant enforcement.
 * Throws BYE_TABLE_INVARIANT_VIOLATION if called on a BYE fixture.
 *
 * @param fixture - Target fixture
 * @param table - Physical table to allocate
 * @param venue - Host venue environment
 * @returns TableAssignment record
 * @throws {Error} If fixture is a BYE
 */
export function assignTableToFixture(
  fixture: Fixture,
  table: TableEntity,
  venue: VenueEnvironment
): TableAssignment {
  if (isByeFixture(fixture)) {
    throw new Error('BYE_TABLE_INVARIANT_VIOLATION');
  }

  venue.occupyTable(table.id, fixture.id);
  fixture.tableNumber = table.tableNumber;

  return {
    fixtureId: fixture.id,
    venueId: venue.id,
    tableId: table.id,
    tableNumber: table.tableNumber,
  };
}

/**
 * Queries travel distance between two venues using a distance matrix.
 *
 * @param fromVenueId - Origin venue identifier
 * @param toVenueId - Destination venue identifier
 * @param distanceMatrix - Optional pre-configured distance matrix
 * @returns Distance in miles (0 if same venue or distance not registered)
 */
export function calculateTravelDistance(
  fromVenueId: string,
  toVenueId: string,
  distanceMatrix?: VenueDistanceMap
): number {
  if (!fromVenueId || !toVenueId || fromVenueId === toVenueId) return 0;
  if (!distanceMatrix) return 0;
  return distanceMatrix[fromVenueId]?.[toVenueId] ?? distanceMatrix[toVenueId]?.[fromVenueId] ?? 0;
}

/**
 * Inverts home and away pairings for the second half of a round-robin season.
 *
 * @param firstHalfFixtures - Fixtures from rounds 1..N
 * @param roundOffset - Round number delta (e.g. +7 weeks)
 * @param timeOffsetMs - Optional timestamp advance in virtual milliseconds
 * @returns Array of inverted second-half fixtures
 */
export function invertScheduleHalf(
  firstHalfFixtures: Fixture[],
  roundOffset: number,
  timeOffsetMs: number = 7 * 24 * 3600 * 1000
): Fixture[] {
  return firstHalfFixtures.map((f) => {
    const isBye = isByeFixture(f);
    return {
      id: `${f.id}_inv`,
      homeTeamId: isBye ? f.homeTeamId : f.awayTeamId,
      awayTeamId: isBye ? f.awayTeamId : f.homeTeamId,
      homeVenueId: isBye ? f.homeVenueId : f.awayVenueId,
      awayVenueId: isBye ? f.awayVenueId : f.homeVenueId,
      roundNumber: f.roundNumber + roundOffset,
      scheduledTime: f.scheduledTime + timeOffsetMs,
      tableNumber: null,
      isBye: f.isBye,
    };
  });
}

/**
 * Executes an emergency mid-match table relocation without loss of match context.
 * Evacuates failing table, marks it MAINTENANCE, and occupies an alternate table.
 *
 * @param request - Relocation parameters
 * @param venue - Host venue environment housing the tables
 * @returns RelocationResult indicating success or queued status
 */
export function relocateMatch(
  request: RelocationRequest,
  venue: VenueEnvironment
): RelocationResult {
  const { matchId, sourceTableId, reason = 'EQUIPMENT_FAILURE' } = request;
  const allTables = Array.isArray(venue.tables) ? venue.tables : Array.from(venue.tables.values());
  const sourceTable = allTables.find((t) => t.id === sourceTableId);

  if (sourceTable) {
    if (typeof sourceTable.flagMaintenance === 'function') {
      sourceTable.flagMaintenance(reason);
    } else {
      sourceTable.state = 'MAINTENANCE';
      sourceTable.status = 'MAINTENANCE';
      sourceTable.currentMatchId = null;
    }
  }

  let targetTable: TableEntity | undefined;
  if (request.targetTableId) {
    const candidate = allTables.find((t) => t.id === request.targetTableId);
    const state = candidate?.status ?? candidate?.state;
    if (candidate && state === 'AVAILABLE') {
      targetTable = candidate;
    }
  } else {
    const available = venue.getAvailableTables();
    if (available.length > 0) {
      const sorted = [...available].sort((a, b) => a.tableNumber - b.tableNumber);
      targetTable = sorted[0];
    }
  }

  if (!targetTable) {
    return {
      success: false,
      matchId,
      previousTableId: sourceTableId,
      currentTableId: null,
      targetTableNumber: null,
      venueId: venue.id,
      reason,
      queued: true,
    };
  }

  venue.occupyTable(targetTable.id, matchId);

  return {
    success: true,
    matchId,
    previousTableId: sourceTableId,
    currentTableId: targetTable.id,
    targetTableNumber: targetTable.tableNumber,
    venueId: venue.id,
    reason,
    queued: false,
  };
}

/**
 * Concrete implementation of the VenueRouter contract.
 * Dynamically packs fixtures across venue fleets without overbooking,
 * strictly enforces the BYE table invariant, calculates inter-venue travel,
 * and manages emergency table relocations.
 */
export class VenueRouterImpl implements VenueRouter {
  public readonly travelDistances?: VenueDistanceMap;
  public readonly packingStrategy: 'LOWEST_NUMBER' | 'FIFO' | 'LEAST_WORN';
  public readonly defaultTimestamp: number;

  constructor(config?: VenueRouterConfig) {
    this.travelDistances = config?.travelDistances;
    this.packingStrategy = config?.packingStrategy ?? 'LOWEST_NUMBER';
    this.defaultTimestamp = config?.defaultTimestamp ?? 0;
  }

  /**
   * Dispatches an array of fixtures across available venues.
   * Auto-allocates physical tables adhering to host venue routing and BYE invariants.
   *
   * @param fixtures - Fixtures to allocate
   * @param venues - Venue environments available for hosting
   * @returns Array of TableAssignment records
   */
  public dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[] {
    if (!fixtures || fixtures.length === 0) return [];
    const assignments: TableAssignment[] = [];
    const venueMap = new Map(venues.map((v) => [v.id, v]));

    for (const fixture of fixtures) {
      // INVARIANT: Teams on BYE are strictly assigned tableNumber: null, tableId: null, venueId: null
      if (isByeFixture(fixture)) {
        fixture.tableNumber = null;
        assignments.push({
          fixtureId: fixture.id,
          venueId: null,
          tableId: null,
          tableNumber: null,
          assignedAt: fixture.scheduledTime ?? this.defaultTimestamp,
        });
        continue;
      }

      const hostVenue = venueMap.get(fixture.homeVenueId);
      if (!hostVenue) {
        fixture.tableNumber = null;
        assignments.push({
          fixtureId: fixture.id,
          venueId: null,
          tableId: null,
          tableNumber: null,
          assignedAt: fixture.scheduledTime ?? this.defaultTimestamp,
        });
        continue;
      }

      const available = hostVenue.getAvailableTables();
      if (available.length > 0) {
        // Deterministic allocation: sort by tableNumber ascending
        const sorted = [...available].sort((a, b) => {
          if (this.packingStrategy === 'LEAST_WORN') {
            return (b.clothWear ?? 1.0) - (a.clothWear ?? 1.0);
          }
          return a.tableNumber - b.tableNumber;
        });
        const selected = sorted[0]!;
        hostVenue.occupyTable(selected.id, fixture.id);
        fixture.tableNumber = selected.tableNumber;

        assignments.push({
          fixtureId: fixture.id,
          venueId: hostVenue.id,
          tableId: selected.id,
          tableNumber: selected.tableNumber,
          assignedAt: fixture.scheduledTime ?? this.defaultTimestamp,
        });
      } else {
        // Host venue is at full capacity: match is queued awaiting table liberation
        fixture.tableNumber = null;
        assignments.push({
          fixtureId: fixture.id,
          venueId: hostVenue.id,
          tableId: null,
          tableNumber: null,
          assignedAt: fixture.scheduledTime ?? this.defaultTimestamp,
        });
      }
    }

    return assignments;
  }

  /**
   * Executes an emergency table transfer using this router's configured logic.
   *
   * @param request - Relocation parameters
   * @param venue - Venue environment housing the tables
   * @returns RelocationResult record
   */
  public relocateMatch(request: RelocationRequest, venue: VenueEnvironment): RelocationResult {
    return relocateMatch(request, venue);
  }

  /**
   * Calculates travel distance between two venues using this router's distance matrix.
   *
   * @param fromVenueId - Origin venue ID
   * @param toVenueId - Destination venue ID
   * @returns Distance in miles
   */
  public getTravelDistance(fromVenueId: string, toVenueId: string): number {
    return calculateTravelDistance(fromVenueId, toVenueId, this.travelDistances);
  }
}

/** Export alias for VenueRouterImpl conforming to Swarm subsystem naming convention. */
export const SwarmVenueRouter = VenueRouterImpl;
export type SwarmVenueRouter = VenueRouterImpl;

/** Factory function creating a fully configured VenueRouter instance. */
export function createVenueRouter(config?: VenueRouterConfig): VenueRouterImpl {
  return new VenueRouterImpl(config);
}
