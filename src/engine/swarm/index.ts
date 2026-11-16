/**
 * @file index.ts
 * @description Master Public API Barrel & High-Level Turnkey Simulation Factory
 * for the TableRun Role-Based Swarm Discrete-Event Simulation (DES) Subsystem.
 *
 * Exposes:
 * - Subsystem Namespaces: SwarmCore, SwarmAgents, SwarmEnvironment, SwarmAdapters, SwarmRunners
 * - Turnkey Simulation Factory: createSwarmSimulation(config)
 * - Curated collision-free top-level re-exports of primary contracts and classes
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

// 1. Subsystem Namespaces
export * as SwarmCore from './core';
export * as SwarmAgents from './agents';
export * as SwarmEnvironment from './environment';
export * as SwarmAdapters from './adapters';
export * as SwarmRunners from './runners';

// 2. Core DES Re-exports
export {
  SwarmSimulationContext, createSimulationContext, Mulberry32PRNG, createPRNG,
  createPRNG as createPrng, MinHeapEventQueue, SimulationEntityRegistry, SnapshotTimeline,
  serializeSnapshot, parseSnapshot, serializeSnapshot as encodeSimulationSnapshot,
  parseSnapshot as decodeSimulationSnapshot, CascadeLoopDetectedError,
} from './core';

export type {
  SimulationContext, SimulationContextConfig, SimulationEvent, SimulationEventType,
  SimulationMetrics, SimulationContextSnapshot, StepResult, PRNG, EventQueue,
  SimulationEventListener,
} from './core';

// 3. Agent Archetypes & Physics Re-exports
export {
  BaseAgent, PlayerAgent, CaptainAgent, DirectorAgent, VenueOperatorAgent, SpectatorAgent,
  createPlayerAgent, createCaptainAgent, createDirectorAgent, createVenueOperatorAgent, createSpectatorAgent,
  isPlayerAgent, isCaptainAgent, isDirectorAgent, isVenueOperatorAgent, isSpectatorAgent,
  calculateFargoPotProbability, calculateContinuousStaminaDecay, calculateTiltUpdate, PLAYER_PHYSICS_CONSTANTS,
} from './agents';

export type {
  AgentRole, AgentStatus, PlayerAttributes, PlayerAgentConfig,
  CaptainAgentConfig, DirectorAgentConfig, VenueOperatorAgentConfig, SpectatorAgentConfig,
} from './agents';

// 4. Physical Environment & Fleet Re-exports
export {
  TableEntityImpl, SwarmTableEntity, createTableEntity, TABLE_DIMENSIONS,
  PRISTINE_CLOTH_SPEED, WORN_CLOTH_SPEED, VenueEnvironmentImpl, SwarmVenueEnvironment,
  createVenueEnvironment, VenueRouterImpl, SwarmVenueRouter, createVenueRouter,
  isByeFixture, assignTableToFixture, calculateTravelDistance, relocateMatch,
} from './environment';

export type {
  TableEntity, TableDimensions, TableSize, TableStatus,
  VenueEnvironment, VenueRouter, RelocationRequest, RelocationResult,
} from './environment';

// 5. League Format Adapters Re-exports
export {
  BaseLeagueAdapter, createLeagueAdapter, registerLeagueAdapter, registerAllCanonicalAdapters,
  BracketAdapter, ChampsLeagueAdapter, RotationPoolAdapter, ScotchDoublesAdapter, CalcuttaAdapter,
} from './adapters';

export type {
  SimulationLeagueAdapter, SimulationLeagueFormat, LeagueFormat,
  BracketAdapterConfig, ChampsMatchConfig, RotationPoolConfig, ScotchDoublesConfig, CalcuttaAdapterConfig,
} from './adapters';

// 6. Simulation Runners Re-exports
export {
  MonteCarloRunner, createMonteCarloRunner, StepRunner, createStepRunner,
  RealtimeRunner, createRealtimeRunner, calculateDistributionCurve, calculateWinRates, VALID_SPEED_MULTIPLIERS,
} from './runners';

export type {
  PlaybackState, ValidSpeedMultiplier, DistributionCurve, IterationResult,
  MonteCarloProgress, MonteCarloConfig, MonteCarloSummary, Breakpoint,
  BreakpointPredicate, StepRunnerConfig, StepNResult, RealtimeRunnerConfig, RealtimeTickInfo,
} from './runners';

// 7. Master Turnkey Simulation Factory
import { createSimulationContext, SnapshotTimeline } from './core';
import { createTableEntity, createVenueEnvironment, createVenueRouter } from './environment';
import { createDirectorAgent, createVenueOperatorAgent, createPlayerAgent, createCaptainAgent, createSpectatorAgent } from './agents';
import { createLeagueAdapter, registerAllCanonicalAdapters, type LeagueFormat } from './adapters';
import { StepRunner } from './runners/stepRunner';
import { RealtimeRunner } from './runners/realtimeRunner';
import { MonteCarloRunner } from './runners/monteCarloRunner';
import type { SimulationContext, TableSize, PlayerAttributes, VenueEnvironment, BaseAgent, SimulationLeagueAdapter, LeagueConfig } from './core/types';
import type { StepRunnerConfig, RealtimeRunnerConfig, MonteCarloConfig } from './runners/types';

export interface SwarmSimulationConfig {
  seed?: number;
  format?: LeagueFormat;
  leagueConfig?: Record<string, unknown>;
  venues?: Array<{ id: string; name: string; tableCount?: number; tableSize?: TableSize; baseNoiseDb?: number; peakNoiseDb?: number }>;
  players?: Array<{ id: string; name: string; attributes?: Partial<PlayerAttributes> }>;
  captains?: Array<{ id: string; teamId: string; name: string; rosterPlayerIds?: string[] }>;
  director?: { id?: string; name?: string; shotClockDurationSeconds?: number };
  venueOperator?: { id?: string; name?: string };
  spectatorCount?: number;
  startVirtualTime?: number;
  maxCascadeDepth?: number;
  snapshotTimelineCapacity?: number;
}

export interface SwarmSimulationInstance {
  readonly context: SimulationContext;
  readonly router: ReturnType<typeof createVenueRouter>;
  readonly adapter: SimulationLeagueAdapter;
  readonly venues: ReadonlyMap<string, VenueEnvironment>;
  readonly agents: ReadonlyMap<string, BaseAgent>;
  readonly timeline: SnapshotTimeline;
  readonly config: Readonly<SwarmSimulationConfig>;
  createStepRunner(options?: Omit<StepRunnerConfig, 'context'>): StepRunner;
  createRealtimeRunner(options?: Omit<RealtimeRunnerConfig, 'context'>): RealtimeRunner;
  createMonteCarloRunner(options?: Partial<MonteCarloConfig>): MonteCarloRunner;
  reset(): void;
}

const DEFAULT_PLAYERS = [
  { id: 'p1', name: 'Alex Pagulayan', attributes: { fargoRating: 720 } }, { id: 'p2', name: 'Shane Van Boening', attributes: { fargoRating: 780 } },
  { id: 'p3', name: 'Joshua Filler', attributes: { fargoRating: 790 } }, { id: 'p4', name: 'Jayson Shaw', attributes: { fargoRating: 750 } },
  { id: 'p5', name: 'Earl Strickland', attributes: { fargoRating: 680 } }, { id: 'p6', name: 'Efren Reyes', attributes: { fargoRating: 740 } },
  { id: 'p7', name: 'Thorsten Hohmann', attributes: { fargoRating: 710 } }, { id: 'p8', name: 'Darren Appleton', attributes: { fargoRating: 700 } },
];

/**
 * Creates and initializes a complete turnkey Swarm Simulation session.
 *
 * @param config - Declarative simulation configuration options
 * @returns Fully assembled SwarmSimulationInstance
 */
export function createSwarmSimulation(config: SwarmSimulationConfig = {}): SwarmSimulationInstance {
  registerAllCanonicalAdapters();

  const seed = config.seed ?? 42;
  const startVirtualTime = config.startVirtualTime ?? 0;
  const format = config.format ?? 'single_elimination';

  const context = createSimulationContext({
    seed, startVirtualTime, maxCascadeDepth: config.maxCascadeDepth ?? 2000,
  });

  // 1. Build Physical Venues & Tables
  const venuesMap = new Map<string, VenueEnvironment>();
  const allTables: ReturnType<typeof createTableEntity>[] = [];
  const rawVenues = config.venues && config.venues.length > 0
    ? config.venues
    : [{ id: 'venue-champs', name: "Champ's Billiards", tableCount: 4, tableSize: '9ft' as TableSize }];

  for (const vCfg of rawVenues) {
    const tableCount = vCfg.tableCount ?? 4;
    const tableSize = vCfg.tableSize ?? '9ft';
    const venueTables: ReturnType<typeof createTableEntity>[] = [];

    for (let i = 1; i <= tableCount; i++) {
      const tbl = createTableEntity({
        id: `${vCfg.id}_tbl_${i}`, venueId: vCfg.id, tableNumber: i, size: tableSize,
      });
      context.registerTable(tbl);
      venueTables.push(tbl);
      allTables.push(tbl);
    }

    const venue = createVenueEnvironment({
      id: vCfg.id, name: vCfg.name, tables: venueTables,
      baseNoiseDb: vCfg.baseNoiseDb, peakNoiseDb: vCfg.peakNoiseDb,
    });
    context.registerVenue(venue);
    venuesMap.set(vCfg.id, venue);
  }

  const router = createVenueRouter();

  // 2. Build Agent Swarm
  const director = createDirectorAgent({
    id: config.director?.id ?? 'agent-director-1',
    name: config.director?.name ?? 'Head Tournament Director',
    tournamentId: `sim_${format}_${seed}`,
    defaultShotClockSec: config.director?.shotClockDurationSeconds ?? 30,
  });
  context.registerAgent(director);

  const venueOp = createVenueOperatorAgent({
    id: config.venueOperator?.id ?? 'agent-operator-1',
    name: config.venueOperator?.name ?? 'Venue Floor Manager',
    venueId: rawVenues[0]?.id ?? 'venue-champs',
  });
  context.registerAgent(venueOp);

  const rawPlayers = config.players && config.players.length > 0 ? config.players : DEFAULT_PLAYERS;
  for (const p of rawPlayers) {
    context.registerAgent(createPlayerAgent(p.id, p.name, p.attributes));
  }

  if (config.captains) {
    for (const c of config.captains) {
      context.registerAgent(createCaptainAgent({ id: c.id, name: c.name, teamId: c.teamId }));
    }
  }

  const specCount = config.spectatorCount ?? 0;
  for (let i = 1; i <= specCount; i++) {
    context.registerAgent(createSpectatorAgent({ id: `spectator_${i}`, name: `Fan #${i}` }));
  }

  // 3. Adapter Binding
  const leagueId = `sim_${format}_${seed}`;
  const adapter = createLeagueAdapter(format, {
    ...config.leagueConfig,
    leagueId,
  } as Partial<LeagueConfig>);
  context.registerLeague(leagueId, adapter);

  // 4. Snapshot Timeline
  const timeline = new SnapshotTimeline(context, config.snapshotTimelineCapacity ?? 50);
  timeline.capture('Baseline Initial State (Tick 0)');

  // 5. Initial Event Kickoff
  context.scheduleAt(
    'TOURNAMENT_SCHEDULE_ANNOUNCED',
    director.id,
    startVirtualTime,
    { format, seed, tableCount: allTables.length },
    director.id
  );

  return {
    context, router, adapter,
    venues: venuesMap, agents: context.agents, timeline, config,
    createStepRunner: (opts = {}) => new StepRunner({ context, ...opts }),
    createRealtimeRunner: (opts = {}) => new RealtimeRunner({ context, timeline, ...opts }),
    createMonteCarloRunner: (opts = {}) => new MonteCarloRunner(opts.rootSeed ?? seed),
    reset: () => {
      const baseline = timeline.list[0];
      if (baseline) timeline.restore(baseline.id);
    },
  };
}
