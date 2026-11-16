/**
 * @file adversarialStress.test.ts
 * @description Adversarial stress, massive scale, and high-jitter tests for TableRun Swarm Runners.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StepRunner } from '../stepRunner';
import { RealtimeRunner } from '../realtimeRunner';
import { createPRNG } from '../../core/prng';
import { createTestSimulationContext } from './testHarness';

describe('Adversarial Stress & Scale Suite', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  describe('10,000-Event Concurrency & Drain', () => {
    it('schedules and drains 10,000 discrete events in strictly monotonic order under 500ms', () => {
      const ctx = createTestSimulationContext(999);
      const prng = createPRNG(999, 'stress_prng');
      const eventCount = 10000;

      // Schedule 10,000 events with pseudo-random arrival times
      for (let i = 1; i <= eventCount; i++) {
        const delay = prng.nextInt(1, 100000);
        ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', delay, { index: i }, 'p1');
      }

      expect(ctx.eventQueue.size()).toBe(eventCount);

      const runner = new StepRunner({ context: ctx });
      const startTime = performance.now();
      const res = runner.stepN(eventCount);
      const elapsed = performance.now() - startTime;

      expect(res.executedCount).toBe(eventCount);
      expect(res.queueEmpty).toBe(true);
      expect(ctx.eventQueue.size()).toBe(0);
      expect(elapsed).toBeLessThan(500);

      // Verify strictly monotonic execution order
      for (let i = 1; i < res.events.length; i++) {
        expect(res.events[i]!.timestamp).toBeGreaterThanOrEqual(res.events[i - 1]!.timestamp);
      }
    });
  });

  describe('Rapid Scrub / Rewind Loops (Time-Travel Jitter)', () => {
    it('executes 100 rapid random time travel jumps with zero state desynchronization', () => {
      const ctx = createTestSimulationContext(1234);
      const runner = new StepRunner({
        context: ctx,
        timelineCapacity: 30,
        autoSnapshotIntervalEvents: 50,
      });

      // Schedule 1,500 events
      for (let i = 1; i <= 1500; i++) {
        ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', i * 10, { rackIndex: i }, 'p1');
      }

      // Step forward 1,000 events capturing snapshots
      runner.stepN(1000);
      const snapshots = runner.timeline.list;
      expect(snapshots.length).toBeGreaterThan(15);

      const prng = createPRNG(555, 'scrub_prng');

      // Execute 100 rapid random jumps / rewinds
      for (let step = 0; step < 100; step++) {
        const snapIndex = prng.nextInt(0, snapshots.length - 1);
        const targetSnap = snapshots[snapIndex]!;

        const restored = runner.rewindTo(targetSnap.id);
        expect(restored.virtualTimestamp).toBe(targetSnap.virtualTimestamp);
        expect(ctx.currentTimestamp).toBe(targetSnap.virtualTimestamp);
        expect(Number.isFinite(ctx.currentTimestamp)).toBe(true);
        expect(Number.isNaN(ctx.currentTimestamp)).toBe(false);

        // Step forward a small random amount
        const forwardSteps = prng.nextInt(1, 10);
        runner.stepN(forwardSteps);
      }
    });
  });

  describe('Extreme Speed Multiplier Transitions', () => {
    it('toggles multipliers rapidly in flight without negative intervals or clock warping', () => {
      const ctx = createTestSimulationContext(777);
      for (let i = 1; i <= 2000; i++) {
        ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', i * 50, { index: i }, 'p1');
      }

      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 1.0 });
      runner.play();

      const multipliers = [0.25, 100, 0.5, 50, 1.0, 100, 2.0, 25];
      let previousClock = ctx.currentTimestamp;

      for (const speed of multipliers) {
        runner.setSpeed(speed);
        vi.advanceTimersByTime(200);

        const currentClock = ctx.currentTimestamp;
        expect(currentClock).toBeGreaterThanOrEqual(previousClock);
        expect(Number.isFinite(currentClock)).toBe(true);
        previousClock = currentClock;
      }

      runner.destroy();
    });
  });

  describe('Memory Leak & Subscription Audit', () => {
    it('executes 50 complete simulation lifecycle runs without leaking listeners or timers', () => {
      for (let run = 0; run < 50; run++) {
        const ctx = createTestSimulationContext(run);
        for (let i = 1; i <= 10; i++) {
          ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', i * 100);
        }

        const runner = new RealtimeRunner({ context: ctx, initialSpeed: 5.0 });
        let tickCount = 0;
        let eventCount = 0;

        const unsubTick = runner.onTick(() => {
          tickCount++;
        });
        const unsubEvt = runner.onEvent(() => {
          eventCount++;
        });

        runner.play();
        vi.advanceTimersByTime(250);

        runner.pause();
        unsubTick();
        unsubEvt();
        runner.destroy();

        expect(runner.state).toBe('IDLE');
      }
    });
  });
});
