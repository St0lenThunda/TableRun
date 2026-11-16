/**
 * @file simulationRegistry.ts
 * @description Centralized Entity Registry and State Snapshot Manager for Swarm Simulation.
 *
 * Encapsulates:
 * - Map-based entity collections for Agents, Venues, Tables, Fixtures, and Leagues
 * - Validated CRUD operations with duplicate identifier guards
 * - Cascade unregistration (e.g. venue table cleanup on venue unregister)
 * - Generic, type-safe state snapshot extraction and restoration (strictly no-any)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  BaseAgent,
  AgentRole,
  AgentStateSnapshot,
  VenueEnvironment,
  VenueStateSnapshot,
  TableEntity,
  TableStateSnapshot,
  TableStatus,
  Fixture,
  SimulationLeagueAdapter,
  LeagueStateSnapshot,
} from './types';

/** Composite entity snapshot capturing all registered entities in the simulation world. */
export interface EntityRegistrySnapshot {
  readonly agents: Record<string, AgentStateSnapshot>;
  readonly venues: Record<string, VenueStateSnapshot>;
  readonly tables: Record<string, TableStateSnapshot>;
  readonly leagues: Record<string, LeagueStateSnapshot>;
}

/**
 * Generic helper capturing snapshots from entity maps with fallback serialization.
 * Enforces strict type safety without 'any'.
 *
 * @template TEntity - The registered runtime entity type.
 * @template TSnapshot - The resulting serialized snapshot type.
 * @param map - Map containing runtime entities keyed by ID.
 * @param fallback - Pure function generating a baseline snapshot if the entity lacks an explicit getStateSnapshot.
 * @returns Serialized record mapping entity IDs to their snapshot models.
 */
export function snapMap<TEntity extends { getStateSnapshot?: () => TSnapshot }, TSnapshot>(
  map: Map<string, TEntity>,
  fallback: (id: string, item: TEntity) => TSnapshot
): Record<string, TSnapshot> {
  const result: Record<string, TSnapshot> = {};
  for (const [id, item] of map.entries()) {
    result[id] = typeof item.getStateSnapshot === 'function'
      ? item.getStateSnapshot()
      : fallback(id, item);
  }
  return result;
}

/** Contract for entities that can be restored from a serialized snapshot. */
export interface RestorableEntity<TSnapshot> {
  restoreStateSnapshot?(snapshot: TSnapshot): void;
}

/**
 * Generic helper restoring state snapshots into registered entities.
 * Enforces strict type safety without 'any'.
 *
 * @template TEntity - The registered runtime entity type.
 * @template TSnapshot - The serialized snapshot type.
 * @param map - Map containing runtime entities keyed by ID.
 * @param snapshots - Record of snapshots to restore into corresponding entities.
 */
export function restoreAll<TEntity extends RestorableEntity<TSnapshot>, TSnapshot>(
  map: Map<string, TEntity>,
  snapshots?: Record<string, TSnapshot>
): void {
  if (!snapshots) return;
  for (const [id, snap] of Object.entries(snapshots)) {
    const entity = map.get(id);
    if (entity && typeof entity.restoreStateSnapshot === 'function') {
      entity.restoreStateSnapshot(snap);
    }
  }
}

/**
 * Manages the lifecycle, indexing, and state serialization of all domain entities
 * (agents, venues, tables, fixtures, and leagues) within a simulation session.
 */
export class SimulationEntityRegistry {
  public readonly agents: Map<string, BaseAgent> = new Map();
  public readonly venues: Map<string, VenueEnvironment> = new Map();
  public readonly tables: Map<string, TableEntity> = new Map();
  public readonly fixtures: Map<string, Fixture> = new Map();
  public readonly leagues: Map<string, SimulationLeagueAdapter> = new Map();

  /**
   * Registers an autonomous agent with the simulation.
   * @param agent - Agent conforming to BaseAgent.
   * @throws {TypeError} If agent is null/undefined or missing a valid string id.
   * @throws {Error} If an agent with the same ID is already registered.
   */
  public registerAgent(agent: BaseAgent): void {
    if (!agent || typeof agent.id !== 'string') {
      throw new TypeError('[SimulationContext] Invalid agent provided.');
    }
    if (this.agents.has(agent.id)) {
      throw new Error(`[SimulationContext] Agent ${agent.id} already registered.`);
    }
    this.agents.set(agent.id, agent);
  }

  /**
   * Unregisters an agent by its unique identifier.
   * @param agentId - Unique ID of the agent to remove.
   * @returns True if the agent existed and was removed; false otherwise.
   */
  public unregisterAgent(agentId: string): boolean {
    return this.agents.delete(agentId);
  }

  /**
   * Retrieves an agent by its unique identifier, optionally casting to a specialized archetype.
   * @template T - Specialized agent type extending BaseAgent.
   * @param agentId - Unique ID of the agent.
   * @returns The agent instance, or undefined if not found.
   */
  public getAgent<T extends BaseAgent = BaseAgent>(agentId: string): T | undefined {
    return this.agents.get(agentId) as T | undefined;
  }

  /**
   * Queries all registered agents matching a specific role archetype.
   * @param role - Target role (e.g. 'PLAYER', 'CAPTAIN', 'DIRECTOR').
   * @returns Array of matching agents.
   */
  public getAgentsByRole(role: AgentRole): BaseAgent[] {
    const list: BaseAgent[] = [];
    for (const a of this.agents.values()) if (a.role === role) list.push(a);
    return list;
  }

  /**
   * Returns a snapshot array of all currently registered agents.
   * @returns Array containing all registered agents.
   */
  public getAllAgents(): BaseAgent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Registers a venue environment with the simulation and auto-registers its physical tables.
   * @param venue - The venue environment entity.
   * @throws {TypeError} If venue is null/undefined or missing a valid string id.
   * @throws {Error} If a venue with the same ID is already registered.
   */
  public registerVenue(venue: VenueEnvironment): void {
    if (!venue || typeof venue.id !== 'string') {
      throw new TypeError('[SimulationContext] Invalid venue provided.');
    }
    if (this.venues.has(venue.id)) {
      throw new Error(`[SimulationContext] Venue ${venue.id} already registered.`);
    }
    this.venues.set(venue.id, venue);

    const tbls = Array.isArray(venue.tables) ? venue.tables : venue.tables?.values() ?? [];
    for (const table of tbls) {
      if (!this.tables.has(table.id)) this.tables.set(table.id, table);
    }
  }

  /**
   * Unregisters a venue from the simulation environment and cascades cleanup to all associated tables.
   * Invariant: Deregistering a venue purges all tables where `table.venueId === venueId` from `this.tables`.
   * @param venueId - Unique identifier of the venue to remove.
   * @returns True if the venue existed and was removed; false otherwise.
   */
  public unregisterVenue(venueId: string): boolean {
    const existed = this.venues.delete(venueId);
    if (existed) {
      for (const [tableId, table] of this.tables.entries()) {
        if (table.venueId === venueId) this.tables.delete(tableId);
      }
    }
    return existed;
  }

  /**
   * Retrieves a venue by its unique identifier.
   * @param venueId - Unique ID of the venue.
   * @returns The venue entity, or undefined if not registered.
   */
  public getVenue(venueId: string): VenueEnvironment | undefined {
    return this.venues.get(venueId);
  }

  /**
   * Returns a snapshot array of all registered venues.
   * @returns Array of registered venues.
   */
  public getAllVenues(): VenueEnvironment[] {
    return Array.from(this.venues.values());
  }

  /**
   * Registers an individual physical table entity.
   * @param table - Physical billiard table entity.
   * @throws {TypeError} If table is null/undefined or missing a valid string id.
   * @throws {Error} If a table with the same ID is already registered.
   */
  public registerTable(table: TableEntity): void {
    if (!table || typeof table.id !== 'string') {
      throw new TypeError('[SimulationContext] Invalid table provided.');
    }
    if (this.tables.has(table.id)) {
      throw new Error(`[SimulationContext] Table ${table.id} already registered.`);
    }
    this.tables.set(table.id, table);
  }

  /**
   * Unregisters an individual physical table by its ID.
   * @param tableId - Unique ID of the table to remove.
   * @returns True if the table existed and was removed; false otherwise.
   */
  public unregisterTable(tableId: string): boolean {
    return this.tables.delete(tableId);
  }

  /**
   * Retrieves a physical table entity by its unique ID.
   * @param tableId - Unique ID of the table.
   * @returns The table entity, or undefined if not found.
   */
  public getTable(tableId: string): TableEntity | undefined {
    return this.tables.get(tableId);
  }

  /**
   * Retrieves all tables belonging to a specific venue.
   * @param venueId - Unique identifier of the venue.
   * @returns Array of table entities allocated to the venue.
   */
  public getTablesByVenue(venueId: string): TableEntity[] {
    const list: TableEntity[] = [];
    for (const t of this.tables.values()) if (t.venueId === venueId) list.push(t);
    return list;
  }

  /**
   * Queries all tables currently in an AVAILABLE state, optionally filtered by venue.
   * @param venueId - Optional venue ID to constrain the query.
   * @returns Array of available table entities.
   */
  public getAvailableTables(venueId?: string): TableEntity[] {
    const list: TableEntity[] = [];
    for (const t of this.tables.values()) {
      if (venueId && t.venueId !== venueId) continue;
      const st = t.status ?? t.state;
      if (st === 'AVAILABLE') list.push(t);
    }
    return list;
  }

  /**
   * Registers a plug-and-play league or tournament format adapter.
   * Invariant: Throws an Error on duplicate league ID to guard against silent overwrites.
   * @param leagueId - Unique string identifier for the league format.
   * @param adapter - Format adapter conforming to SimulationLeagueAdapter.
   * @throws {TypeError} If leagueId or adapter is invalid.
   * @throws {Error} If a league with the given ID is already registered.
   */
  public registerLeague(leagueId: string, adapter: SimulationLeagueAdapter): void {
    if (!leagueId || typeof leagueId !== 'string' || !adapter) {
      throw new TypeError('[SimulationContext] Invalid league registration parameters.');
    }
    if (this.leagues.has(leagueId)) {
      throw new Error(`[SimulationContext] League ${leagueId} already registered.`);
    }
    this.leagues.set(leagueId, adapter);
  }

  /**
   * Unregisters a league format adapter by its ID.
   * @param leagueId - Unique ID of the league to remove.
   * @returns True if the league existed and was removed; false otherwise.
   */
  public unregisterLeague(leagueId: string): boolean {
    return this.leagues.delete(leagueId);
  }

  /**
   * Retrieves a registered league adapter by its format ID.
   * @param leagueId - Unique ID of the league.
   * @returns The league adapter, or undefined if not registered.
   */
  public getLeague(leagueId: string): SimulationLeagueAdapter | undefined {
    return this.leagues.get(leagueId);
  }

  /**
   * Returns a snapshot array of all registered league adapters.
   * @returns Array of registered league adapters.
   */
  public getAllLeagues(): SimulationLeagueAdapter[] {
    return Array.from(this.leagues.values());
  }

  /**
   * Serializes current state of all registered entities into a composite snapshot.
   * @returns EntityRegistrySnapshot containing serialized representations of all entities.
   */
  public createSnapshot(): EntityRegistrySnapshot {
    return {
      agents: snapMap<BaseAgent, AgentStateSnapshot>(
        this.agents,
        (id, a) => ({
          id,
          role: a.role ?? 'PLAYER',
          name: a.name ?? 'Agent',
          status: 'ACTIVE',
          attributes: {},
        })
      ),
      venues: snapMap<VenueEnvironment, VenueStateSnapshot>(
        this.venues,
        (id, v) => ({
          id,
          name: v.name,
          slug: v.slug,
          capacity: v.capacity ?? 0,
          ambientNoise: v.ambientNoiseLevel,
          noiseLevel: v.noiseLevel,
          tables: {},
        })
      ),
      tables: snapMap<TableEntity, TableStateSnapshot>(
        this.tables,
        (id, t) => ({
          id,
          venueId: t.venueId ?? '',
          tableNumber: t.tableNumber,
          size: t.size ?? '9ft',
          status: (t.status ?? t.state ?? 'AVAILABLE') as TableStatus,
          currentMatchId: t.currentMatchId ?? null,
          clothSpeed: t.clothSpeed,
          clothWear: t.clothWear,
          racksPlayedCount: t.racksPlayedCount ?? 0,
        })
      ),
      leagues: snapMap<SimulationLeagueAdapter, LeagueStateSnapshot>(
        this.leagues,
        (id, l) => ({
          id,
          format: l.format,
          activeMatches: {},
          completedMatches: {},
          customState: {},
        })
      ),
    };
  }

  /**
   * Restores entity states from a composite snapshot.
   * @param snapshot - Previously captured EntityRegistrySnapshot.
   */
  public restoreSnapshot(snapshot: EntityRegistrySnapshot): void {
    restoreAll<BaseAgent, AgentStateSnapshot>(this.agents, snapshot.agents);
    restoreAll<VenueEnvironment, VenueStateSnapshot>(this.venues, snapshot.venues);
    restoreAll<TableEntity, TableStateSnapshot>(this.tables, snapshot.tables);
    restoreAll<SimulationLeagueAdapter, LeagueStateSnapshot>(this.leagues, snapshot.leagues);
  }

  /** Clears all registered entities from the registry collections. */
  public clear(): void {
    this.agents.clear();
    this.venues.clear();
    this.tables.clear();
    this.fixtures.clear();
    this.leagues.clear();
  }
}
