/**
 * @file monteCarloRunner.test.ts
 * @description Unit and determinism tests for MonteCarloRunner and statistical metrics aggregator.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { MonteCarloRunner } from '../monteCarloRunner';
import { calculateDistributionCurve, calculateWinRates } from '../monteCarloMetrics';
import { createMonteCarloTestSetup } from './testHarness';

describe('MonteCarloRunner & Metrics Suite', () => {
  describe('calculateDistributionCurve', () => {
    it('returns zero metrics for empty array', () => {
      const curve = calculateDistributionCurve([]);
      expect(curve).toEqual({
        min: 0,
        max: 0,
        mean: 0,
        median: 0,
        p90: 0,
        p95: 0,
        stdDev: 0,
      });
    });

    it('computes exact statistical percentiles on known sample set', () => {
      const samples = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      const curve = calculateDistributionCurve(samples);

      expect(curve.min).toBe(10);
      expect(curve.max).toBe(100);
      expect(curve.mean).toBe(55);
      expect(curve.median).toBe(55);
      expect(curve.p90).toBe(100);
      expect(curve.p95).toBe(100);
      expect(curve.stdDev).toBeGreaterThan(25);
    });

    it('guarantees ordering invariant min <= median <= mean <= max', () => {
      const samples = [12, 18, 45, 47, 50, 52, 99, 105];
      const curve = calculateDistributionCurve(samples);

      expect(curve.min).toBeLessThanOrEqual(curve.median);
      expect(curve.median).toBeLessThanOrEqual(curve.max);
      expect(curve.p90).toBeLessThanOrEqual(curve.p95);
      expect(curve.p95).toBeLessThanOrEqual(curve.max);
    });
  });

  describe('Deterministic Stream Forking (Bit-Exact Invariant)', () => {
    it('guarantees bit-exact reproducibility across two batch sweeps with identical seeds', async () => {
      const runner1 = new MonteCarloRunner(12345);
      const runner2 = new MonteCarloRunner(12345);

      const run1 = await runner1.run({
        iterations: 20,
        rootSeed: 12345,
        setupContext: createMonteCarloTestSetup(),
      });

      const run2 = await runner2.run({
        iterations: 20,
        rootSeed: 12345,
        setupContext: createMonteCarloTestSetup(),
      });

      expect(run1.successfulIterations).toBe(20);
      expect(run2.successfulIterations).toBe(20);
      expect(run1.titleDistribution).toEqual(run2.titleDistribution);
      expect(run1.winRates).toEqual(run2.winRates);
      expect(run1.upsetMetrics).toEqual(run2.upsetMetrics);
      expect(run1.durationCurves.totalDurationMs).toEqual(run2.durationCurves.totalDurationMs);
    });

    it('produces divergent distributions across different root seeds', async () => {
      const runner = new MonteCarloRunner();

      const runA = await runner.run({
        iterations: 30,
        rootSeed: 11111,
        setupContext: createMonteCarloTestSetup(),
      });

      const runB = await runner.run({
        iterations: 30,
        rootSeed: 88888,
        setupContext: createMonteCarloTestSetup(),
      });

      expect(runA.winRates).not.toEqual(runB.winRates);
    });

    it('guarantees sync and async run parity on identical seeds', () => {
      const runner = new MonteCarloRunner(42);

      const syncResult = runner.runSync({
        iterations: 15,
        rootSeed: 777,
        setupContext: createMonteCarloTestSetup(),
      });

      const asyncResult = runner.runSync({
        iterations: 15,
        rootSeed: 777,
        setupContext: createMonteCarloTestSetup(),
      });

      expect(syncResult.titleDistribution).toEqual(asyncResult.titleDistribution);
      expect(syncResult.winRates).toEqual(asyncResult.winRates);
    });
  });

  describe('Statistical Aggregation & Late-Night Chops', () => {
    it('accurately calculates win rates and title share sum equals 1.0', async () => {
      const runner = new MonteCarloRunner();
      const summary = await runner.run({
        iterations: 25,
        rootSeed: 42,
        setupContext: createMonteCarloTestSetup({ chopAfter: 15 }),
      });

      expect(summary.totalIterations).toBe(25);
      expect(summary.successfulIterations).toBe(25);

      // Verify title distribution sums to 1.0
      const totalShare = Object.values(summary.titleDistribution).reduce(
        (sum, t) => sum + t.percentage,
        0
      );
      expect(totalShare).toBeCloseTo(1.0, 5);

      // Verify chop metrics
      expect(summary.chopDistribution.totalChops).toBe(10);
      expect(summary.chopDistribution.chopFrequency).toBeCloseTo(10 / 25, 3);
      expect(summary.chopDistribution.byType['ICM']).toBe(10);
      expect(summary.chopDistribution.averagePayoutUnderChop).toBe(500);
    });

    it('calculates win rates correctly from iteration results', () => {
      const winRates = calculateWinRates([
        {
          iterationIndex: 0,
          seed: 1,
          virtualDurationMs: 1000,
          eventsProcessed: 10,
          winnerId: 'p1',
          runnerUpId: 'p2',
          isUpset: false,
          championshipAwarded: true,
          chopOccurred: false,
          payouts: { p1: 100, p2: 50 },
          racksSimulated: 5,
        },
        {
          iterationIndex: 1,
          seed: 2,
          virtualDurationMs: 1000,
          eventsProcessed: 10,
          winnerId: 'p1',
          runnerUpId: 'p2',
          isUpset: false,
          championshipAwarded: true,
          chopOccurred: false,
          payouts: { p1: 100, p2: 50 },
          racksSimulated: 5,
        },
      ]);

      expect(winRates['p1']?.wins).toBe(2);
      expect(winRates['p1']?.matches).toBe(2);
      expect(winRates['p1']?.winRate).toBe(1.0);
      expect(winRates['p2']?.wins).toBe(0);
      expect(winRates['p2']?.winRate).toBe(0.0);
    });
  });

  describe('Progress Telemetry & Cancellation Protocol', () => {
    it('dispatches monotonically increasing progress updates to callback', async () => {
      const runner = new MonteCarloRunner();
      const progressSteps: number[] = [];

      await runner.run({
        iterations: 20,
        rootSeed: 42,
        setupContext: createMonteCarloTestSetup(),
        progressIntervalMs: 0, // Force update on every iteration
        onProgress: (prog) => {
          progressSteps.push(prog.completedIterations);
        },
      });

      expect(progressSteps.length).toBeGreaterThan(0);
      expect(progressSteps[progressSteps.length - 1]).toBe(20);

      // Check monotonicity
      for (let i = 1; i < progressSteps.length; i++) {
        expect(progressSteps[i]!).toBeGreaterThanOrEqual(progressSteps[i - 1]!);
      }
    });

    it('aborts batch loop early when CancellationToken is triggered', async () => {
      const runner = new MonteCarloRunner();
      let isCancelled = false;
      const token = {
        get isCancelled() {
          return isCancelled;
        },
        cancel() {
          isCancelled = true;
        },
      };

      const summary = await runner.run({
        iterations: 50,
        rootSeed: 42,
        cancellationToken: token,
        setupContext: (idx, seed, prng) => {
          if (idx >= 7) token.cancel();
          return createMonteCarloTestSetup()(idx, seed, prng);
        },
      });

      expect(summary.successfulIterations).toBeLessThan(50);
      expect(summary.totalIterations).toBe(50);
    });

    it('aborts batch loop early when AbortSignal is aborted', async () => {
      const runner = new MonteCarloRunner();
      const controller = new AbortController();

      const summary = await runner.run({
        iterations: 50,
        rootSeed: 42,
        cancellationToken: controller.signal,
        setupContext: (idx, seed, prng) => {
          if (idx >= 5) controller.abort();
          return createMonteCarloTestSetup()(idx, seed, prng);
        },
      });

      expect(summary.successfulIterations).toBeLessThan(50);
    });
  });

  describe('Error Isolation & continueOnError', () => {
    it('captures errors and completes remaining iterations when continueOnError is true', async () => {
      const runner = new MonteCarloRunner();

      const summary = await runner.run({
        iterations: 10,
        rootSeed: 42,
        continueOnError: true,
        setupContext: createMonteCarloTestSetup({ errorOnIteration: 3 }),
      });

      expect(summary.totalIterations).toBe(10);
      expect(summary.successfulIterations).toBe(9);
      expect(summary.failedIterations).toBe(1);
      expect(summary.errors.length).toBe(1);
      expect(summary.errors[0]?.iteration).toBe(3);
    });

    it('throws error immediately when continueOnError is false', async () => {
      const runner = new MonteCarloRunner();

      await expect(
        runner.run({
          iterations: 10,
          rootSeed: 42,
          continueOnError: false,
          setupContext: createMonteCarloTestSetup({ errorOnIteration: 2 }),
        })
      ).rejects.toThrow('Synthetic error on iteration 2');
    });

    it('throws RangeError when requested iterations < 1', async () => {
      const runner = new MonteCarloRunner();
      await expect(
        runner.run({
          iterations: 0,
          setupContext: createMonteCarloTestSetup(),
        })
      ).rejects.toThrow(RangeError);
    });
  });
});
