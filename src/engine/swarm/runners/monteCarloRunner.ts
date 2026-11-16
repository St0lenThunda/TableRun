/**
 * @file monteCarloRunner.ts
 * @description Headless batch Monte Carlo runner with deterministic PRNG stream forking.
 *
 * Implements:
 * - Independent PRNG stream forking per iteration (`rootPrng.fork('mc_run_${i}')`)
 * - Dual execution modes: Non-blocking async loop (`run`) and fast sync loop (`runSync`)
 * - Cancellation token and AbortSignal support
 * - Periodic progress callbacks with ETA calculation
 * - Error isolation with continueOnError support
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { createPRNG } from '../core/prng';
import type { SimulationContext, PRNG } from '../core/types';
import { aggregateMonteCarloMetrics } from './monteCarloMetrics';
import type {
  IterationResult,
  MonteCarloConfig,
  MonteCarloSummary,
} from './types';

/**
 * Headless Monte Carlo batch execution runner for TableRun Swarm simulations.
 */
export class MonteCarloRunner {
  public readonly defaultSeed: number;
  private isExecuting: boolean = false;

  constructor(defaultSeed: number = 42) {
    this.defaultSeed = defaultSeed;
  }

  /** Whether the runner is currently executing iterations. */
  public get executing(): boolean {
    return this.isExecuting;
  }

  /**
   * Checks whether a cancellation token or AbortSignal has been triggered.
   */
  private isCancelled(token?: MonteCarloConfig['cancellationToken']): boolean {
    if (!token) return false;
    if ('isCancelled' in token) return token.isCancelled;
    if ('aborted' in token) return token.aborted;
    return false;
  }

  /**
   * Executes a single simulation iteration using an isolated PRNG stream.
   */
  private executeSingleIteration(
    iterationIndex: number,
    iterationSeed: number,
    iterationPrng: PRNG,
    config: MonteCarloConfig
  ): IterationResult {
    const maxEvents = config.maxEventsPerIteration ?? 50000;
    const upsetThreshold = config.upsetFargoThreshold ?? 50;

    let context: SimulationContext;
    try {
      context = config.setupContext(iterationIndex, iterationSeed, iterationPrng);
    } catch (err) {
      if (!config.continueOnError) throw err;
      return {
        iterationIndex,
        seed: iterationSeed,
        virtualDurationMs: 0,
        eventsProcessed: 0,
        winnerId: null,
        runnerUpId: null,
        isUpset: false,
        championshipAwarded: false,
        chopOccurred: false,
        payouts: {},
        racksSimulated: 0,
        error: err instanceof Error ? err : new Error(String(err)),
      };
    }

    let eventsProcessed = 0;

    try {
      while (!context.eventQueue.isEmpty() && eventsProcessed < maxEvents) {
        const stepRes = context.step();
        if (stepRes.event) {
          eventsProcessed++;
          if (config.isIterationComplete && config.isIterationComplete(stepRes.event, context)) {
            break;
          }
        } else {
          break;
        }
      }
    } catch (err) {
      if (!config.continueOnError) throw err;
      return {
        iterationIndex,
        seed: iterationSeed,
        virtualDurationMs: context.currentTimestamp - context.startTimestamp,
        eventsProcessed,
        winnerId: null,
        runnerUpId: null,
        isUpset: false,
        championshipAwarded: false,
        chopOccurred: false,
        payouts: {},
        racksSimulated: context.metrics.racksSimulated,
        error: err instanceof Error ? err : new Error(String(err)),
      };
    }

    // Extract iteration outcome
    let winnerId: string | null = null;
    let runnerUpId: string | null = null;
    let isUpset = false;
    let championshipAwarded = false;
    let chopOccurred = false;
    let chopType: string | undefined;
    const payouts: Record<string, number> = {};

    const history = context.getRecentHistory(500);
    for (const evt of history) {
      const p = evt.payload as Record<string, unknown> | undefined;
      if (!p) continue;

      if (evt.type === 'TOURNAMENT_COMPLETED' || evt.type === 'MATCH_COMPLETED') {
        if (typeof p.winnerId === 'string' && !winnerId) {
          winnerId = p.winnerId;
          championshipAwarded = true;
        }
        if (typeof p.runnerUpId === 'string' && !runnerUpId) {
          runnerUpId = p.runnerUpId;
        }
        if (p.isUpset === true) {
          isUpset = true;
        }
      }

      if (evt.type === 'PRIZE_PAYOUT_DISBURSED' || evt.type === 'FEE_ASSESSED') {
        if (typeof p.playerId === 'string' && typeof p.amount === 'number') {
          payouts[p.playerId] = (payouts[p.playerId] ?? 0) + p.amount;
        }
      }

      if (evt.type === 'PRIZE_CHOP_EXECUTED' || evt.type === 'CHOP_ACCEPTED') {
        chopOccurred = true;
        if (typeof p.chopType === 'string') chopType = p.chopType;
        if (p.payouts && typeof p.payouts === 'object') {
          for (const [k, v] of Object.entries(p.payouts as Record<string, number>)) {
            payouts[k] = (payouts[k] ?? 0) + v;
          }
        }
      }
    }

    // Fallback: check adapter state for winner if history was empty
    if (!winnerId && context.leagues.size > 0) {
      for (const adapter of context.leagues.values()) {
        const snap = adapter.getStateSnapshot?.() as Record<string, unknown> | undefined;
        if (snap && typeof snap.winnerId === 'string') {
          winnerId = snap.winnerId;
          championshipAwarded = true;
        }
        if (snap && typeof snap.runnerUpId === 'string') {
          runnerUpId = snap.runnerUpId;
        }
      }
    }

    // Upset check via Fargo ratings if available
    if (winnerId && runnerUpId) {
      const winnerAgent = context.getAgent(winnerId) as Record<string, unknown> | undefined;
      const runnerUpAgent = context.getAgent(runnerUpId) as Record<string, unknown> | undefined;
      const winnerFargo = (winnerAgent?.attributes as { fargoRating?: number } | undefined)?.fargoRating;
      const runnerUpFargo = (runnerUpAgent?.attributes as { fargoRating?: number } | undefined)?.fargoRating;
      if (winnerFargo && runnerUpFargo && runnerUpFargo - winnerFargo >= upsetThreshold) {
        isUpset = true;
      }
    }

    return {
      iterationIndex,
      seed: iterationSeed,
      virtualDurationMs: context.currentTimestamp - context.startTimestamp,
      eventsProcessed,
      winnerId,
      runnerUpId,
      isUpset,
      championshipAwarded,
      chopOccurred,
      chopType,
      payouts,
      racksSimulated: context.metrics.racksSimulated,
    };
  }

  /**
   * Dispatches periodic progress telemetry to registered callback.
   */
  private emitProgress(
    config: MonteCarloConfig,
    completed: number,
    startTime: number,
    lastProgressTime: number
  ): number {
    const now = performance.now();
    const interval = config.progressIntervalMs ?? 50;
    if (config.onProgress && (completed === config.iterations || now - lastProgressTime >= interval)) {
      const elapsedWallClockMs = now - startTime;
      const percent = Math.min(100, Math.round((completed / config.iterations) * 100));
      const rate = completed > 0 ? elapsedWallClockMs / completed : 0;
      const estimatedTimeRemainingMs = rate * (config.iterations - completed);

      config.onProgress({
        completedIterations: completed,
        totalIterations: config.iterations,
        percent,
        elapsedWallClockMs,
        estimatedTimeRemainingMs,
      });
      return now;
    }
    return lastProgressTime;
  }

  /**
   * Runs an asynchronous Monte Carlo batch sweep, periodically yielding to the event loop.
   *
   * @param config - Batch configuration options
   * @returns Aggregated MonteCarloSummary
   */
  public async run(config: MonteCarloConfig): Promise<MonteCarloSummary> {
    if (config.iterations < 1) {
      throw new RangeError(`[MonteCarloRunner] iterations must be >= 1. Received: ${config.iterations}`);
    }

    this.isExecuting = true;
    const startTime = performance.now();
    let lastProgressTime = startTime;
    let lastYieldTime = startTime;
    const results: IterationResult[] = [];

    const rootPrng = createPRNG(config.rootSeed ?? this.defaultSeed, 'mc_root');

    try {
      for (let i = 0; i < config.iterations; i++) {
        if (this.isCancelled(config.cancellationToken)) {
          break;
        }

        const iterationPrng = rootPrng.fork(`mc_run_${i}`);
        const iterationSeed = iterationPrng.getState();

        const res = this.executeSingleIteration(i, iterationSeed, iterationPrng, config);
        results.push(res);

        lastProgressTime = this.emitProgress(config, results.length, startTime, lastProgressTime);

        // Periodically yield to event loop (every 50ms) to prevent UI thread lock
        const now = performance.now();
        if (now - lastYieldTime >= 50) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          lastYieldTime = performance.now();
        }
      }
    } finally {
      this.isExecuting = false;
    }

    const wallClockDurationMs = performance.now() - startTime;
    return aggregateMonteCarloMetrics(results, config.iterations, wallClockDurationMs);
  }

  /**
   * Runs a synchronous Monte Carlo batch sweep without yielding.
   * Ideal for sub-second CLI runs and fast unit test loops.
   *
   * @param config - Batch configuration options
   * @returns Aggregated MonteCarloSummary
   */
  public runSync(config: MonteCarloConfig): MonteCarloSummary {
    if (config.iterations < 1) {
      throw new RangeError(`[MonteCarloRunner] iterations must be >= 1. Received: ${config.iterations}`);
    }

    this.isExecuting = true;
    const startTime = performance.now();
    let lastProgressTime = startTime;
    const results: IterationResult[] = [];

    const rootPrng = createPRNG(config.rootSeed ?? this.defaultSeed, 'mc_root');

    try {
      for (let i = 0; i < config.iterations; i++) {
        if (this.isCancelled(config.cancellationToken)) {
          break;
        }

        const iterationPrng = rootPrng.fork(`mc_run_${i}`);
        const iterationSeed = iterationPrng.getState();

        const res = this.executeSingleIteration(i, iterationSeed, iterationPrng, config);
        results.push(res);

        lastProgressTime = this.emitProgress(config, results.length, startTime, lastProgressTime);
      }
    } finally {
      this.isExecuting = false;
    }

    const wallClockDurationMs = performance.now() - startTime;
    return aggregateMonteCarloMetrics(results, config.iterations, wallClockDurationMs);
  }
}
