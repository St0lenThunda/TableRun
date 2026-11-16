/**
 * @file realtimeRunner.test.ts
 * @description Unit tests for RealtimeRunner wall-clock pacing and dynamic speed scaling.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RealtimeRunner } from '../realtimeRunner';
import { SnapshotTimeline } from '../../core/snapshotTimeline';
import type { SimulationEvent } from '../../core/types';
import { createTestSimulationContext, enqueueStaggeredEvents } from './testHarness';

describe('RealtimeRunner Paced Simulation Suite', () => {
  let ctx: ReturnType<typeof createTestSimulationContext>;

  beforeEach(() => {
    vi.useFakeTimers();
    ctx = createTestSimulationContext(42);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Playback State Transitions', () => {
    it('manages 5-state lifecycle transitions cleanly', () => {
      enqueueStaggeredEvents(ctx, 5, 1000);
      const runner = new RealtimeRunner({ context: ctx });

      expect(runner.state).toBe('IDLE');
      expect(runner.isRunning).toBe(false);

      runner.play();
      expect(runner.state).toBe('RUNNING');
      expect(runner.isRunning).toBe(true);

      runner.pause();
      expect(runner.state).toBe('PAUSED');
      expect(runner.isPaused).toBe(true);

      runner.resume();
      expect(runner.state).toBe('RUNNING');

      runner.stop();
      expect(runner.state).toBe('IDLE');
      expect(runner.isRunning).toBe(false);

      runner.destroy();
    });

    it('transitions to COMPLETED when event queue is exhausted', () => {
      enqueueStaggeredEvents(ctx, 2, 100); // 100, 200
      const runner = new RealtimeRunner({ context: ctx });

      runner.play();
      expect(runner.state).toBe('RUNNING');

      // Advance fake timers by 300ms
      vi.advanceTimersByTime(350);

      expect(ctx.eventQueue.isEmpty()).toBe(true);
      expect(runner.state).toBe('COMPLETED');
      expect(runner.isCompleted).toBe(true);

      runner.destroy();
    });

    it('sets state to COMPLETED immediately if play is called on empty queue', () => {
      const runner = new RealtimeRunner({ context: ctx });
      runner.play();
      expect(runner.state).toBe('COMPLETED');
      runner.destroy();
    });
  });

  describe('Speed Multipliers & Wall-Clock Pacing', () => {
    it('advances virtual time at 1x speed matching wall-clock duration', () => {
      enqueueStaggeredEvents(ctx, 10, 500); // 500, 1000, 1500, ...
      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 1.0 });

      runner.play();
      vi.advanceTimersByTime(1000);

      expect(ctx.currentTimestamp).toBeCloseTo(1000, -2);
      expect(runner.speedMultiplier).toBe(1.0);
      runner.destroy();
    });

    it('advances virtual time 5x faster when speedMultiplier is 5.0', () => {
      enqueueStaggeredEvents(ctx, 20, 500);
      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 5.0 });

      runner.play();
      vi.advanceTimersByTime(1000); // 1000ms wall-clock -> 5000ms virtual

      expect(ctx.currentTimestamp).toBeCloseTo(5000, -2);
      expect(runner.speedMultiplier).toBe(5.0);
      runner.destroy();
    });

    it('advances virtual time at half-speed when speedMultiplier is 0.5', () => {
      enqueueStaggeredEvents(ctx, 10, 500);
      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 0.5 });

      runner.play();
      vi.advanceTimersByTime(1000); // 1000ms wall-clock -> 500ms virtual

      expect(ctx.currentTimestamp).toBeCloseTo(500, -2);
      runner.destroy();
    });

    it('dynamically scales speed mid-run without clock regression', () => {
      enqueueStaggeredEvents(ctx, 30, 200);
      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 1.0 });

      runner.play();
      vi.advanceTimersByTime(500); // at 1x: ~500ms
      const t1 = ctx.currentTimestamp;

      runner.setSpeed(10.0);
      vi.advanceTimersByTime(500); // at 10x: ~5000ms
      const t2 = ctx.currentTimestamp;

      expect(t2).toBeGreaterThan(t1);
      expect(t2 - t1).toBeGreaterThan(4000);
      runner.destroy();
    });

    it('throws RangeError if invalid speed multiplier is provided', () => {
      const runner = new RealtimeRunner({ context: ctx });
      expect(() => runner.setSpeed(0)).toThrow(RangeError);
      expect(() => runner.setSpeed(-2)).toThrow(RangeError);
      expect(() => runner.setSpeed(NaN)).toThrow(RangeError);
      runner.destroy();
    });
  });

  describe('Reactive Subscriptions & Telemetry', () => {
    it('dispatches periodic frame tick updates to onTick listeners', () => {
      enqueueStaggeredEvents(ctx, 5, 200);
      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 1.0 });
      const ticks: number[] = [];

      const unsub = runner.onTick((tick) => {
        ticks.push(tick.virtualTimestamp);
        expect(tick.speedMultiplier).toBe(1.0);
        expect(tick.playbackState).toBe('RUNNING');
      });

      runner.play();
      vi.advanceTimersByTime(100);

      expect(ticks.length).toBeGreaterThan(0);
      unsub();

      const countBefore = ticks.length;
      vi.advanceTimersByTime(50);
      expect(ticks.length).toBe(countBefore); // No more ticks after unsub

      runner.destroy();
    });

    it('dispatches executed discrete events to onEvent listeners', () => {
      enqueueStaggeredEvents(ctx, 3, 100); // 100, 200, 300
      const runner = new RealtimeRunner({ context: ctx });
      const receivedEvents: SimulationEvent[] = [];

      runner.onEvent((evt) => {
        receivedEvents.push(evt);
      });

      runner.play();
      vi.advanceTimersByTime(250);

      expect(receivedEvents.length).toBe(2);
      expect(receivedEvents[0]?.timestamp).toBe(100);
      expect(receivedEvents[1]?.timestamp).toBe(200);

      runner.destroy();
    });

    it('dispatches state change updates to onStateChange listeners', () => {
      enqueueStaggeredEvents(ctx, 2, 100);
      const runner = new RealtimeRunner({ context: ctx });
      const stateHistory: string[] = [];

      runner.onStateChange((state) => {
        stateHistory.push(state);
      });

      runner.play();
      runner.pause();
      runner.resume();
      runner.stop();

      expect(stateHistory).toEqual(['RUNNING', 'PAUSED', 'RUNNING', 'IDLE']);
      runner.destroy();
    });
  });

  describe('Bidirectional Seeking & Snapshot Integration', () => {
    it('seeks forward advancing simulation clock and processing intermediate events', () => {
      enqueueStaggeredEvents(ctx, 5, 100); // 100, 200, 300, 400, 500
      const runner = new RealtimeRunner({ context: ctx });

      runner.seek(250);
      expect(ctx.currentTimestamp).toBe(250);
      expect(ctx.eventQueue.peekTimestamp()).toBe(300);

      runner.destroy();
    });

    it('seeks backward restoring snapshot from timeline when available', () => {
      const timeline = new SnapshotTimeline(ctx, 20);
      timeline.capture('baseline_0');

      enqueueStaggeredEvents(ctx, 5, 100);
      const runner = new RealtimeRunner({ context: ctx, timeline });

      runner.seek(300);
      timeline.capture('save_300');
      runner.seek(500);

      expect(ctx.currentTimestamp).toBe(500);

      // Seek backward to 300
      runner.seek(300);
      expect(ctx.currentTimestamp).toBe(300);

      runner.destroy();
    });
  });

  describe('Clean Teardown & Anti-Leak Lifecycle', () => {
    it('clears all active timers and event listener sets on destroy', () => {
      enqueueStaggeredEvents(ctx, 10, 100);
      const runner = new RealtimeRunner({ context: ctx });
      let tickCalled = false;

      runner.onTick(() => {
        tickCalled = true;
      });

      runner.play();
      runner.destroy();

      expect(runner.state).toBe('IDLE');
      vi.advanceTimersByTime(500);
      expect(tickCalled).toBe(false);
    });
  });
});
