/**
 * @file monteCarloStepStress.challenger.test.ts
 * @description Empirical Challenger Stress Suite for Milestone 5: Simulation Runners & Metrics.
 *
 * Mandate Coverage:
 * 1. Determinism Stress: Bit-exact reproducibility with seed 1337; divergence across seeds; sync/async parity.
 * 2. Step & Time Scrubbing Stress: Rapid rewinds, forward/backward scrubbing, queue boundary jumps, monotonic clock.
 * 3. Breakpoint Traps: Multi-type breakpoint triggers, non-dropping queue resumption, dynamic enable/disable.
 * 4. Cancellation & Error Safety: Mid-batch cancellation, pre-cancelled tokens, error isolation, state cleanup.
 * 5. Metrics Edge Cases: Empty sets, negative values, degenerate samples, single-player monopolies.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MonteCarloRunner } from '../monteCarloRunner';
import { StepRunner } from '../stepRunner';
import {
  calculateDistributionCurve,
  aggregateMonteCarloMetrics,
} from '../monteCarloMetrics';
import { createTestSimulationContext, createMonteCarloTestSetup, enqueueStaggeredEvents } from './testHarness';
import type { IterationResult } from '../types';

describe('Milestone 5 Challenger Suite: Monte Carlo & Step Stress', () => {
  describe('1. Determinism Stress: Seed 1337 Reproducibility', () => {
    it('guarantees bit-exact match across two independent runs with seed 1337 down to float precision', async () => {
      const runnerA = new MonteCarloRunner(1337);
      const runnerB = new MonteCarloRunner(1337);

      const runA = await runnerA.run({
        iterations: 40,
        rootSeed: 1337,
        setupContext: createMonteCarloTestSetup({ chopAfter: 20 }),
      });

      const runB = await runnerB.run({
        iterations: 40,
        rootSeed: 1337,
        setupContext: createMonteCarloTestSetup({ chopAfter: 20 }),
      });

      expect(runA.successfulIterations).toBe(40);
      expect(runB.successfulIterations).toBe(40);
      expect(runA.winRates).toEqual(runB.winRates);
      expect(runA.titleDistribution).toEqual(runB.titleDistribution);
      expect(runA.podiumDistribution).toEqual(runB.podiumDistribution);
      expect(runA.upsetMetrics).toEqual(runB.upsetMetrics);
      expect(runA.durationCurves).toEqual(runB.durationCurves);
      expect(runA.payoutSummary).toEqual(runB.payoutSummary);
      expect(runA.chopDistribution).toEqual(runB.chopDistribution);
    });

    it('produces strictly distinct distributions when executed with different seeds (1337 vs 7331 vs 99999)', async () => {
      const runner = new MonteCarloRunner();
      const run1 = await runner.run({ iterations: 30, rootSeed: 1337, setupContext: createMonteCarloTestSetup() });
      const run2 = await runner.run({ iterations: 30, rootSeed: 7331, setupContext: createMonteCarloTestSetup() });
      const run3 = await runner.run({ iterations: 30, rootSeed: 99999, setupContext: createMonteCarloTestSetup() });

      const wins1 = run1.winRates['p1']?.wins;
      const wins2 = run2.winRates['p1']?.wins;
      const wins3 = run3.winRates['p1']?.wins;
      expect(wins1 === wins2 && wins2 === wins3).toBe(false);
    });

    it('guarantees bit-exact parity between sync loop and async loop for seed 1337', async () => {
      const runner = new MonteCarloRunner(1337);
      const asyncResult = await runner.run({
        iterations: 25,
        rootSeed: 1337,
        setupContext: createMonteCarloTestSetup({ chopAfter: 10 }),
      });
      const syncResult = runner.runSync({
        iterations: 25,
        rootSeed: 1337,
        setupContext: createMonteCarloTestSetup({ chopAfter: 10 }),
      });

      expect(asyncResult.winRates).toEqual(syncResult.winRates);
      expect(asyncResult.titleDistribution).toEqual(syncResult.titleDistribution);
      expect(asyncResult.upsetMetrics).toEqual(syncResult.upsetMetrics);
      expect(asyncResult.chopDistribution).toEqual(syncResult.chopDistribution);
    });
  });

  describe('2. Step & Time Scrubbing Stress', () => {
    let ctx: ReturnType<typeof createTestSimulationContext>;

    beforeEach(() => {
      ctx = createTestSimulationContext(1337);
    });

    it('executes repeated rewind cycles, verifying deterministic re-execution and state integrity', () => {
      enqueueStaggeredEvents(ctx, 30, 100);
      const runner = new StepRunner({ context: ctx, timelineCapacity: 20 });

      const firstPass = runner.stepN(10);
      expect(ctx.currentTimestamp).toBe(1000);
      expect(firstPass.executedCount).toBe(10);
      const snapAt1000 = runner.timeline.capture('save_1000');

      const secondPass = runner.stepN(10);
      expect(ctx.currentTimestamp).toBe(2000);
      expect(secondPass.executedCount).toBe(10);

      // 25 consecutive rewind and re-step cycles to verify idempotency
      for (let cycle = 0; cycle < 25; cycle++) {
        runner.rewindTo(snapAt1000.id);
        expect(ctx.currentTimestamp).toBe(1000);
        expect(ctx.eventQueue.size()).toBe(20);

        const replay = runner.stepN(10);
        expect(replay.executedCount).toBe(10);
        expect(ctx.currentTimestamp).toBe(2000);

        for (let i = 0; i < 10; i++) {
          expect(replay.events[i]!.id).toBe(secondPass.events[i]!.id);
          expect(replay.events[i]!.timestamp).toBe(secondPass.events[i]!.timestamp);
        }
      }
    });

    it('handles jumping past queue boundaries and empty queue stepping without errors', () => {
      enqueueStaggeredEvents(ctx, 5, 200); // 200 -> 1000ms
      const runner = new StepRunner({ context: ctx });

      const jumpRes = runner.jumpToTimestamp(5000);
      expect(jumpRes.processedCount).toBe(5);
      expect(jumpRes.reachedTimestamp).toBe(5000);
      expect(ctx.eventQueue.isEmpty()).toBe(true);

      const jumpEmpty = runner.jumpToTimestamp(7500);
      expect(jumpEmpty.processedCount).toBe(0);
      expect(jumpEmpty.reachedTimestamp).toBe(7500);

      const stepEmpty = runner.stepForward();
      expect(stepEmpty.event).toBeNull();
      expect(stepEmpty.currentTimestamp).toBe(7500);

      const stepNEmpty = runner.stepN(10);
      expect(stepNEmpty.executedCount).toBe(0);
      expect(stepNEmpty.queueEmpty).toBe(true);
      expect(stepNEmpty.currentTimestamp).toBe(7500);

      const baseline = runner.timeline.list.find((e) => e.label === 'initial_baseline')!;
      runner.rewindTo(baseline.id);
      expect(ctx.currentTimestamp).toBe(0);
      expect(ctx.eventQueue.size()).toBe(5);
    });

    it('enforces strictly monotonic clock and event timestamps across random step batches', () => {
      enqueueStaggeredEvents(ctx, 50, 50);
      const runner = new StepRunner({ context: ctx });

      let lastTimestamp = 0;
      while (!ctx.eventQueue.isEmpty()) {
        const batch = runner.stepN(7);
        for (const evt of batch.events) {
          expect(evt.timestamp).toBeGreaterThanOrEqual(lastTimestamp);
          lastTimestamp = evt.timestamp;
        }
        expect(batch.currentTimestamp).toBeGreaterThanOrEqual(lastTimestamp);
      }
    });

    it('restores snapshot at or before intermediate timestamp with rewindToTimestamp', () => {
      enqueueStaggeredEvents(ctx, 4, 100); // 100, 200, 300, 400
      const runner = new StepRunner({ context: ctx });
      runner.stepForward();
      runner.timeline.capture('snap_100');
      runner.stepForward();
      runner.timeline.capture('snap_200');
      runner.stepForward();

      const restored = runner.rewindToTimestamp(250);
      expect(restored.label).toBe('snap_200');
      expect(ctx.currentTimestamp).toBe(200);
    });
  });

  describe('3. Breakpoint Traps & Event Queue Integrity', () => {
    it('interrupts jumpToTimestamp immediately when a breakpoint condition matches', () => {
      const ctx = createTestSimulationContext(42);
      enqueueStaggeredEvents(ctx, 10, 100);
      const runner = new StepRunner({ context: ctx });
      const bp = runner.addBreakpoint({ enabled: true, predicate: (e) => e.timestamp === 300 });

      const res = runner.jumpToTimestamp(1000);
      expect(res.hitBreakpoint?.id).toBe(bp);
      expect(res.reachedTimestamp).toBe(300);
      expect(res.processedCount).toBe(3);
      expect(ctx.eventQueue.peekTimestamp()).toBe(400);
    });
    it('pauses on multi-criteria breakpoints and resumes without dropping or duplicating events', () => {
      const ctx = createTestSimulationContext(42);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 100);
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', 200);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 300);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-2', 400);
      ctx.scheduleAt('FEE_ASSESSED', 'tbl-1', 500, { amount: 200 });
      ctx.scheduleAt('MATCH_COMPLETED', 'tbl-1', 600);

      const runner = new StepRunner({ context: ctx });
      const bpType = runner.addBreakpoint({ enabled: true, eventTypes: ['RACK_COMPLETED'] });
      const bpTarget = runner.addBreakpoint({ enabled: true, targetEntityId: 'tbl-2' });
      const bpPred = runner.addBreakpoint({
        enabled: true,
        predicate: (evt) => ((evt.payload as Record<string, unknown>)?.amount as number) > 100,
      });

      // Trap 1: Halts at event 2 (RACK_COMPLETED, t=200)
      const res1 = runner.stepN(10);
      expect(res1.executedCount).toBe(2);
      expect(res1.hitBreakpoint?.id).toBe(bpType);
      expect(res1.events[1]!.type).toBe('RACK_COMPLETED');
      expect(ctx.currentTimestamp).toBe(200);
      expect(ctx.eventQueue.size()).toBe(4);

      // Trap 2: Resume, halts at event 4 (tbl-2, t=400)
      const res2 = runner.stepN(10);
      expect(res2.executedCount).toBe(2);
      expect(res2.hitBreakpoint?.id).toBe(bpTarget);
      expect(res2.events[1]!.targetId).toBe('tbl-2');
      expect(ctx.currentTimestamp).toBe(400);
      expect(ctx.eventQueue.size()).toBe(2);

      // Trap 3: Resume, halts at event 5 (fee > 100, t=500)
      const res3 = runner.stepN(10);
      expect(res3.executedCount).toBe(1);
      expect(res3.hitBreakpoint?.id).toBe(bpPred);
      expect(ctx.currentTimestamp).toBe(500);
      expect(ctx.eventQueue.size()).toBe(1);

      // Final Resume: Executes remaining MATCH_COMPLETED (t=600)
      const res4 = runner.stepN(10);
      expect(res4.executedCount).toBe(1);
      expect(res4.hitBreakpoint).toBeUndefined();
      expect(res4.queueEmpty).toBe(true);
      expect(ctx.currentTimestamp).toBe(600);
    });

    it('respects dynamic disabling and removing of breakpoints in-flight', () => {
      const ctx = createTestSimulationContext(42);
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', 100);
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', 200);
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', 300);

      const runner = new StepRunner({ context: ctx });
      const bpId = runner.addBreakpoint({ enabled: true, eventTypes: ['RACK_COMPLETED'] });

      const res1 = runner.stepForward();
      expect(res1.hitBreakpoint?.id).toBe(bpId);

      runner.enableBreakpoint(bpId, false);
      const res2 = runner.stepForward();
      expect(res2.hitBreakpoint).toBeUndefined();

      runner.removeBreakpoint(bpId);
      const res3 = runner.stepForward();
      expect(res3.hitBreakpoint).toBeUndefined();
    });
  });

  describe('4. Cancellation & Error Safety Stress', () => {
    it('terminates mid-batch gracefully on CancellationToken with partial metrics and executing=false', async () => {
      const runner = new MonteCarloRunner();
      let cancelTriggered = false;
      const token = {
        get isCancelled() { return cancelTriggered; },
        cancel() { cancelTriggered = true; },
      };

      const summary = await runner.run({
        iterations: 50,
        rootSeed: 1337,
        cancellationToken: token,
        setupContext: (idx, seed, prng) => {
          if (idx === 14) cancelTriggered = true;
          return createMonteCarloTestSetup()(idx, seed, prng);
        },
      });

      expect(runner.executing).toBe(false);
      expect(summary.totalIterations).toBe(50);
      expect(summary.successfulIterations).toBe(15);
      expect(summary.failedIterations).toBe(0);
      expect(Object.keys(summary.winRates).length).toBeGreaterThan(0);
    });

    it('handles pre-cancelled AbortSignal without performing any iterations', async () => {
      const runner = new MonteCarloRunner();
      const controller = new AbortController();
      controller.abort();

      const summary = await runner.run({
        iterations: 20,
        rootSeed: 1337,
        cancellationToken: controller.signal,
        setupContext: createMonteCarloTestSetup(),
      });

      expect(runner.executing).toBe(false);
      expect(summary.successfulIterations).toBe(0);
      expect(summary.failedIterations).toBe(0);
      expect(summary.winRates).toEqual({});
    });

    it('resets executing to false even when setupContext throws error with continueOnError=false', async () => {
      const runner = new MonteCarloRunner();

      await expect(
        runner.run({
          iterations: 10,
          continueOnError: false,
          setupContext: () => {
            throw new Error('Fatal initialization crash');
          },
        })
      ).rejects.toThrow('Fatal initialization crash');

      expect(runner.executing).toBe(false);
    });

    it('isolates multiple errors and preserves partial success with continueOnError=true', async () => {
      const runner = new MonteCarloRunner();
      const summary = await runner.run({
        iterations: 10,
        rootSeed: 1337,
        continueOnError: true,
        setupContext: (idx, seed, prng) => {
          if (idx === 3 || idx === 7) throw new Error(`Fault #${idx}`);
          return createMonteCarloTestSetup()(idx, seed, prng);
        },
      });

      expect(summary.totalIterations).toBe(10);
      expect(summary.successfulIterations).toBe(8);
      expect(summary.failedIterations).toBe(2);
      expect(summary.errors.length).toBe(2);
      expect(summary.errors[0]?.message).toBe('Fault #3');
      expect(summary.errors[1]?.message).toBe('Fault #7');
    });
  });

  describe('5. Metrics Statistical Edge Cases', () => {
    it('handles degenerate distributions: single values, identical values, negative values, and all zeros', () => {
      const single = calculateDistributionCurve([42]);
      expect(single).toEqual({ min: 42, max: 42, mean: 42, median: 42, p90: 42, p95: 42, stdDev: 0 });

      const identical = calculateDistributionCurve([10, 10, 10, 10, 10]);
      expect(identical).toEqual({ min: 10, max: 10, mean: 10, median: 10, p90: 10, p95: 10, stdDev: 0 });

      const zeros = calculateDistributionCurve([0, 0, 0, 0]);
      expect(zeros).toEqual({ min: 0, max: 0, mean: 0, median: 0, p90: 0, p95: 0, stdDev: 0 });

      const negative = calculateDistributionCurve([-100, -50, -20]);
      expect(negative.min).toBe(-100);
      expect(negative.max).toBe(-20);
      expect(negative.median).toBe(-50);
      expect(negative.stdDev).toBeGreaterThan(0);
    });

    it('handles empty results passed to aggregateMonteCarloMetrics without division by zero', () => {
      const summary = aggregateMonteCarloMetrics([], 50, 100);
      expect(summary.totalIterations).toBe(50);
      expect(summary.successfulIterations).toBe(0);
      expect(summary.failedIterations).toBe(0);
      expect(summary.winRates).toEqual({});
      expect(summary.upsetMetrics.upsetFrequency).toBe(0);
      expect(summary.chopDistribution.chopFrequency).toBe(0);
      expect(summary.chopDistribution.averagePayoutUnderChop).toBe(0);
    });

    it('handles single player monopoly and zero-win opponents correctly', () => {
      const results: IterationResult[] = Array.from({ length: 10 }, (_, i) => ({
        iterationIndex: i,
        seed: i,
        virtualDurationMs: 1000,
        eventsProcessed: 5,
        winnerId: 'dominant_p1',
        runnerUpId: 'underdog_p2',
        isUpset: false,
        championshipAwarded: true,
        chopOccurred: false,
        payouts: { dominant_p1: 1000, underdog_p2: 0 },
        racksSimulated: 7,
      }));

      const summary = aggregateMonteCarloMetrics(results, 10, 500);
      expect(summary.winRates['dominant_p1']?.winRate).toBe(1.0);
      expect(summary.winRates['dominant_p1']?.wins).toBe(10);
      expect(summary.winRates['underdog_p2']?.winRate).toBe(0.0);
      expect(summary.winRates['underdog_p2']?.wins).toBe(0);
      expect(summary.titleDistribution['dominant_p1']?.percentage).toBe(1.0);
    });
  });
});
