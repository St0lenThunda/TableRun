/**
 * @file types.ts
 * @description Shared contracts, configurations, and results for TableRun Swarm Simulation Runners.
 *
 * Defines the standard operational interfaces for:
 * 1. Monte Carlo batch sweeps and statistical distributions
 * 2. Step-by-step deterministic debugging and breakpoints
 * 3. Real-time wall-clock paced simulation loops
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationContext, SimulationEvent, SimulationEventType, PRNG } from '../core/types';
import type { SnapshotTimeline } from '../core/snapshotTimeline';

/* ==========================================================================
   1. PLAYBACK & PACING TYPES
   ========================================================================== */

/** Playback state for interactive and paced simulation execution. */
export type PlaybackState = 'IDLE' | 'RUNNING' | 'PAUSED' | 'STEPPING' | 'COMPLETED';

/** Standard validated playback speed multipliers. */
export const VALID_SPEED_MULTIPLIERS = [0.25, 0.5, 1, 2, 5, 10, 25, 50, 100] as const;
export type ValidSpeedMultiplier = (typeof VALID_SPEED_MULTIPLIERS)[number];

/** Lightweight cancellation token protocol. */
export interface CancellationToken {
  readonly isCancelled: boolean;
  cancel(): void;
}

/* ==========================================================================
   2. MONTE CARLO BATCH RUNNER TYPES
   ========================================================================== */

/** Statistical curve distribution summary for numerical metrics. */
export interface DistributionCurve {
  readonly min: number;
  readonly max: number;
  readonly mean: number;
  readonly median: number;
  readonly p90: number;
  readonly p95: number;
  readonly stdDev: number;
}

/** Individual completed iteration telemetry record. */
export interface IterationResult {
  readonly iterationIndex: number;
  readonly seed: number;
  readonly virtualDurationMs: number;
  readonly eventsProcessed: number;
  readonly winnerId: string | null;
  readonly runnerUpId: string | null;
  readonly isUpset: boolean;
  readonly championshipAwarded: boolean;
  readonly chopOccurred: boolean;
  readonly chopType?: string;
  readonly payouts: Record<string, number>;
  readonly racksSimulated: number;
  readonly error?: Error;
}

/** Batch progress telemetry dispatched to observers. */
export interface MonteCarloProgress {
  readonly completedIterations: number;
  readonly totalIterations: number;
  readonly percent: number;
  readonly elapsedWallClockMs: number;
  readonly estimatedTimeRemainingMs: number;
}

/** Configuration options for Monte Carlo batch execution. */
export interface MonteCarloConfig {
  /** Total number of simulation iterations to execute (must be >= 1). */
  iterations: number;
  /** Root master PRNG seed (default: 42). */
  rootSeed?: number;
  /** Safety ceiling on discrete events per iteration to prevent infinite loops (default: 50,000). */
  maxEventsPerIteration?: number;
  /** Factory hook initializing a fresh simulation context for iteration i with seed. */
  setupContext: (iterationIndex: number, iterationSeed: number, prng: PRNG) => SimulationContext;
  /** Optional custom predicate determining when an iteration is complete. */
  isIterationComplete?: (event: SimulationEvent, context: SimulationContext) => boolean;
  /** Periodic progress callback. */
  onProgress?: (progress: MonteCarloProgress) => void;
  /** Minimum interval in milliseconds between progress callback invocations (default: 50ms). */
  progressIntervalMs?: number;
  /** Cancellation token or AbortSignal to abort batch execution. */
  cancellationToken?: CancellationToken | AbortSignal;
  /** Continue remaining iterations if an individual iteration throws (default: false). */
  continueOnError?: boolean;
  /** Fargo rating difference threshold for qualifying an upset (default: 50). */
  upsetFargoThreshold?: number;
}

/** Comprehensive aggregated statistical report returned by Monte Carlo Runner. */
export interface MonteCarloSummary {
  readonly totalIterations: number;
  readonly successfulIterations: number;
  readonly failedIterations: number;
  readonly wallClockDurationMs: number;
  readonly winRates: Record<string, { wins: number; matches: number; winRate: number }>;
  readonly titleDistribution: Record<string, { championships: number; percentage: number }>;
  readonly podiumDistribution: Record<string, { runnerUp: number; thirdPlace: number }>;
  readonly upsetMetrics: { totalMatches: number; upsets: number; upsetFrequency: number };
  readonly durationCurves: {
    matchDurationMs: DistributionCurve;
    totalDurationMs: DistributionCurve;
    racksPerMatch: DistributionCurve;
  };
  readonly payoutSummary: Record<
    string,
    {
      totalPayoutUsd: number;
      averagePayoutUsd: number;
      minPayoutUsd: number;
      maxPayoutUsd: number;
    }
  >;
  readonly chopDistribution: {
    totalChops: number;
    chopFrequency: number;
    byType: Record<string, number>;
    averagePayoutUnderChop: number;
  };
  readonly errors: Array<{ iteration: number; message: string }>;
}

/* ==========================================================================
   3. STEP RUNNER TYPES
   ========================================================================== */

/** Breakpoint predicate function evaluating event and simulation context. */
export type BreakpointPredicate = (event: SimulationEvent, context: SimulationContext) => boolean;

/** Breakpoint definition for discrete step debugging. */
export interface Breakpoint {
  readonly id: string;
  readonly label?: string;
  enabled: boolean;
  readonly eventTypes?: SimulationEventType[];
  readonly targetEntityId?: string;
  readonly predicate?: BreakpointPredicate;
  hitCount: number;
}

/** Configuration options for StepRunner. */
export interface StepRunnerConfig {
  /** The simulation context instance to step through. */
  context: SimulationContext;
  /** Capacity of the snapshot timeline ring-buffer (default: 50). */
  timelineCapacity?: number;
  /** Optional automatic snapshot capture interval in executed events (0 = disabled). */
  autoSnapshotIntervalEvents?: number;
}

/** Result returned after executing multiple discrete steps. */
export interface StepNResult {
  readonly executedCount: number;
  readonly requestedCount: number;
  readonly events: SimulationEvent[];
  readonly queueEmpty: boolean;
  readonly hitBreakpoint?: Breakpoint;
  readonly currentTimestamp: number;
}

/* ==========================================================================
   4. REALTIME RUNNER TYPES
   ========================================================================== */

/** Configuration options for RealtimeRunner. */
export interface RealtimeRunnerConfig {
  /** The simulation context instance to pace. */
  context: SimulationContext;
  /** Initial speed multiplier (default: 1.0). */
  initialSpeed?: number;
  /** Maximum discrete events allowed to execute within a single frame tick (default: 250). */
  maxEventsPerTick?: number;
  /** Maximum wall-clock time budget in ms per tick before yielding (default: 12ms). */
  maxTickBudgetMs?: number;
  /** Optional snapshot timeline instance for bidirectional scrubbing. */
  timeline?: SnapshotTimeline;
}

/** Frame telemetry dispatched to tick observers. */
export interface RealtimeTickInfo {
  readonly virtualTimestamp: number;
  readonly formattedTime: string;
  readonly wallClockElapsedMs: number;
  readonly speedMultiplier: number;
  readonly eventsProcessedInTick: number;
  readonly queueSize: number;
  readonly playbackState: PlaybackState;
}
