/**
 * @file leagueAdapter.ts
 * @description Universal League Adapter Subsystem: core contracts, abstract lifecycle base class,
 * format normalizer, and plug-and-play adapter factory registry for TableRun Swarm DES.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationEvent } from '../core/contracts/events';
import type { SimulationContext } from '../core/contracts/context';
import type {
  SimulationLeagueFormat,
  LeagueConfig,
  RackAchievements,
  RackResult,
  LeagueStateSnapshot,
  SimulationLeagueAdapter,
} from '../core/contracts/league';

// Re-export core contracts for convenient consumer access
export type {
  SimulationLeagueFormat,
  LeagueConfig,
  RackAchievements,
  RackResult,
  LeagueStateSnapshot,
  SimulationLeagueAdapter,
};

/** Supported canonical format identifiers for the swarm simulation. */
export type LeagueFormat =
  | 'single_elimination'
  | 'double_elimination'
  | 'champs_8ball'
  | 'rotation_9ball'
  | 'rotation_10ball'
  | 'scotch_doubles'
  | 'calcutta';

/** Complete match summary record across any league or tournament format. */
export interface LeagueMatchResult {
  readonly matchId: string;
  readonly format: string;
  readonly winnerId: string;
  readonly loserId: string;
  readonly winnerScore: number;
  readonly loserScore: number;
  readonly racks: RackResult[];
  readonly isComplete: boolean;
  readonly startTime?: number;
  readonly endTime?: number;
  readonly durationMs?: number;
  readonly payout?: number;
  readonly metadata?: Record<string, unknown>;
}

/** Standard league standing and leaderboard rank entry. */
export interface LeagueStanding {
  readonly id: string;
  readonly name: string;
  readonly rank: number;
  readonly matchesPlayed: number;
  readonly matchesWon: number;
  readonly matchesLost: number;
  readonly points: number;
  readonly racksWon: number;
  readonly racksLost: number;
  readonly rackDifferential: number;
  readonly bonusPoints?: number;
}

/**
 * Normalizes user-supplied format strings to canonical LeagueFormat keys.
 * Handles uppercase legacy formats, aliases, hyphens, and whitespace.
 *
 * @param format - Raw format identifier (e.g. 'KNOCKOUT_SINGLE', '9ball', 'champs')
 * @returns Canonical LeagueFormat string
 */
export function normalizeLeagueFormat(format: string): LeagueFormat {
  if (!format || typeof format !== 'string') {
    throw new TypeError('[normalizeLeagueFormat] Format must be a non-empty string.');
  }

  const clean = format.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_');
  switch (clean) {
    case 'knockout_single':
    case 'single_elim':
    case 'single_elimination':
      return 'single_elimination';
    case 'knockout_double':
    case 'double_elim':
    case 'double_elimination':
      return 'double_elimination';
    case 'champs':
    case 'champs_8ball':
      return 'champs_8ball';
    case '9ball':
    case 'nine_ball':
    case 'rotation_9ball':
      return 'rotation_9ball';
    case '10ball':
    case 'ten_ball':
    case 'rotation_10ball':
      return 'rotation_10ball';
    case 'scotch':
    case 'scotch_doubles':
      return 'scotch_doubles';
    case 'calcutta':
    case 'calcutta_auction':
      return 'calcutta';
    default:
      return clean as LeagueFormat;
  }
}

/**
 * Abstract base class providing common lifecycle management, snapshot serialization,
 * match tracking, and rack logging for all TableRun swarm format adapters.
 *
 * Strict Invariant: Adheres to erasableSyntaxOnly (explicit field declarations).
 */
export abstract class BaseLeagueAdapter implements SimulationLeagueAdapter {
  public readonly id: string;
  public readonly format: string;
  protected config: LeagueConfig;
  protected activeMatches: Map<string, Record<string, unknown>>;
  protected completedMatches: Map<string, LeagueMatchResult>;
  protected matchRacks: Map<string, RackResult[]>;

  /**
   * Initializes base adapter state with explicit field declarations.
   *
   * @param id - Unique adapter identifier
   * @param format - Canonical format key
   * @param config - Optional configuration overrides
   */
  constructor(id: string, format: string, config?: Partial<LeagueConfig>) {
    if (!id || typeof id !== 'string') {
      throw new TypeError('[BaseLeagueAdapter] Adapter id must be a non-empty string.');
    }
    if (!format || typeof format !== 'string') {
      throw new TypeError('[BaseLeagueAdapter] Adapter format must be a non-empty string.');
    }

    this.id = id;
    this.format = format;
    this.config = {
      format,
      leagueId: id,
      raceTo: 5,
      handicapEnabled: false,
      ...config,
    };
    this.activeMatches = new Map();
    this.completedMatches = new Map();
    this.matchRacks = new Map();
  }

  /**
   * Initializes or resets the adapter lifecycle for a simulation run.
   *
   * @param config - Updated league configuration
   * @param context - World simulation context
   */
  public initialize(config: LeagueConfig | Record<string, unknown>, _context: SimulationContext): void {
    this.config = { ...this.config, ...config };
    this.activeMatches.clear();
    this.completedMatches.clear();
    this.matchRacks.clear();
  }

  /**
   * Simulates an individual rack for the specified match.
   * Must be implemented by specialized concrete adapters.
   *
   * @param matchId - Target match identifier
   * @param context - World simulation context
   * @returns Detailed RackResult outcome
   */
  public abstract simulateRack(matchId: string, context: SimulationContext): RackResult;

  /**
   * Evaluates whether the specified match has reached its win condition.
   *
   * @param matchId - Target match identifier
   * @param context - World simulation context
   * @returns True if match has concluded
   */
  public abstract isMatchComplete(matchId: string, context: SimulationContext): boolean;

  /**
   * Handles post-match wrap-up, score recording, and returns scheduled lifecycle events.
   *
   * @param matchId - Concluded match identifier
   * @param context - World simulation context
   * @returns Array of newly scheduled simulation events
   */
  public abstract onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];

  /**
   * Default event handler router. Concrete adapters override to intercept domain events.
   *
   * @param event - Inbound simulation event
   * @param context - World simulation context
   * @returns Array of downstream spawned events
   */
  public handleEvent(_event: SimulationEvent, _context: SimulationContext): SimulationEvent[] {
    return [];
  }

  /**
   * Captures an immutable serializable snapshot of the adapter state.
   *
   * @returns LeagueStateSnapshot
   */
  public getStateSnapshot(): LeagueStateSnapshot {
    return {
      id: this.id,
      format: this.format,
      activeMatches: Object.fromEntries(this.activeMatches.entries()),
      completedMatches: Object.fromEntries(this.completedMatches.entries()),
      matchRacks: Object.fromEntries(
        Array.from(this.matchRacks.entries()).map(([k, racks]) => [
          k,
          racks.map((r) => ({ ...r })),
        ])
      ),
      customState: this.serializeCustomState(),
    };
  }

  /**
   * Restores adapter state from a previous snapshot.
   *
   * @param snapshot - Source state snapshot
   */
  public restoreStateSnapshot(snapshot: LeagueStateSnapshot): void {
    if (!snapshot || typeof snapshot !== 'object') {
      throw new TypeError('[BaseLeagueAdapter] Invalid snapshot object provided.');
    }

    this.activeMatches.clear();
    if (snapshot.activeMatches) {
      for (const [k, v] of Object.entries(snapshot.activeMatches)) {
        this.activeMatches.set(k, v as Record<string, unknown>);
      }
    }

    this.completedMatches.clear();
    if (snapshot.completedMatches) {
      for (const [k, v] of Object.entries(snapshot.completedMatches)) {
        this.completedMatches.set(k, v as LeagueMatchResult);
      }
    }

    this.matchRacks.clear();
    if (snapshot.matchRacks) {
      for (const [k, racks] of Object.entries(snapshot.matchRacks)) {
        this.matchRacks.set(
          k,
          (racks as RackResult[]).map((r) => ({ ...r }))
        );
      }
    }

    if (snapshot.customState) {
      this.deserializeCustomState(snapshot.customState);
    }
  }

  /** Subclasses override to serialize format-specific custom state. */
  protected serializeCustomState(): Record<string, unknown> {
    return {};
  }

  /** Subclasses override to deserialize format-specific custom state. */
  protected deserializeCustomState(_customState: Record<string, unknown>): void {
    // Default no-op: overridden by concrete adapters
  }

  /** Returns completed match record if present. */
  public getCompletedMatch(matchId: string): LeagueMatchResult | undefined {
    return this.completedMatches.get(matchId);
  }

  /** Returns all completed matches recorded by this adapter. */
  public getAllCompletedMatches(): LeagueMatchResult[] {
    return Array.from(this.completedMatches.values());
  }

  /** Returns the list of simulated racks for a match. */
  public getRacks(matchId: string): RackResult[] {
    return this.matchRacks.get(matchId) ?? [];
  }

  /** Returns current league configuration. */
  public getConfig(): Readonly<LeagueConfig> {
    return this.config;
  }
}

/** Factory function signature for creating a format adapter. */
export type LeagueAdapterFactory = (config: LeagueConfig) => SimulationLeagueAdapter;

/** Global registry storing factories by normalized format key. */
const ADAPTER_REGISTRY = new Map<string, LeagueAdapterFactory>();

/**
 * Registers an adapter factory for a given league or tournament format.
 *
 * @param format - Format identifier
 * @param factory - Factory function instantiating the adapter
 */
export function registerLeagueAdapter(format: string, factory: LeagueAdapterFactory): void {
  if (typeof factory !== 'function') {
    throw new TypeError('[registerLeagueAdapter] Factory must be a function.');
  }
  const key = normalizeLeagueFormat(format);
  ADAPTER_REGISTRY.set(key, factory);
}

/**
 * Registers an adapter factory (alias for peer adapters).
 *
 * @param format - Format identifier
 * @param factory - Factory function instantiating the adapter
 */
export function registerLeagueAdapterFactory(format: string, factory: LeagueAdapterFactory): void {
  registerLeagueAdapter(format, factory);
}

/**
 * Unregisters an adapter factory by format identifier.
 *
 * @param format - Format identifier
 * @returns True if the factory was found and removed
 */
export function unregisterLeagueAdapter(format: string): boolean {
  return ADAPTER_REGISTRY.delete(normalizeLeagueFormat(format));
}

/**
 * Checks whether an adapter factory is registered for the specified format.
 *
 * @param format - Format identifier
 * @returns True if registered
 */
export function hasLeagueAdapter(format: string): boolean {
  return ADAPTER_REGISTRY.has(normalizeLeagueFormat(format));
}

/**
 * Lists all registered canonical format keys.
 *
 * @returns Array of registered format strings
 */
export function getRegisteredLeagueFormats(): string[] {
  return Array.from(ADAPTER_REGISTRY.keys());
}

/** Clears all registered adapter factories from the global registry. */
export function clearLeagueAdapterRegistry(): void {
  ADAPTER_REGISTRY.clear();
}

/**
 * Instantiates a configured league or tournament adapter using the registered factory.
 *
 * @param format - Requested league format identifier (case-insensitive)
 * @param config - Optional configuration parameters
 * @returns Instantiated SimulationLeagueAdapter
 * @throws Error if no adapter is registered for the requested format
 */
export function createLeagueAdapter(
  format: LeagueFormat | string,
  config?: Partial<LeagueConfig>
): SimulationLeagueAdapter {
  const key = normalizeLeagueFormat(format);
  const factory = ADAPTER_REGISTRY.get(key);

  if (!factory) {
    const available = getRegisteredLeagueFormats();
    throw new Error(
      `[LeagueRegistry] Unknown league format adapter: '${format}'. ` +
        `Available formats: [${available.join(', ')}]`
    );
  }

  const mergedConfig: LeagueConfig = {
    format: key,
    leagueId: config?.leagueId ?? `league_${key}_${Date.now()}`,
    ...config,
  };

  return factory(mergedConfig);
}
