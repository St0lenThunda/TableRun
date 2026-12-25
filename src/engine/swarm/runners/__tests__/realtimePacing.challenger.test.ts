/**
 * @file realtimePacing.challenger.test.ts
 * @description Empirical Challenger Stress Suite for Realtime Runner Pacing, Timers & SSOT Bridge.
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { reactive, ref } from 'vue';
import { RealtimeRunner } from '../realtimeRunner';
import { SnapshotTimeline } from '../../core/snapshotTimeline';
import { createSimulationContext } from '../../core/simulationContext';
import { createTableEntity } from '../../environment/tableEntity';
import { useSwarmStore } from '../../../../stores/swarmStore';
import {
  persistSimulation, fetchSimulation, listAllSimulations, deleteSimulation,
  persistSnapshot, fetchSnapshot, listSnapshots, clearInMemoryStorage, sanitizeForStorage,
} from '../../../../stores/swarmPersistence';
import { db } from '../../../../db';
import { createTestSimulationContext } from './testHarness';

describe('Milestone 5 Challenger Suite: Realtime Pacing, Timers & SSOT Resilience', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    clearInMemoryStorage();
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /* ==========================================================================
     1. Pacing & Time Multiplier Fidelity
     ========================================================================== */
  describe('1. Pacing & Multiplier Fidelity (0.25x to 100x)', () => {
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

    const multipliers = [0.25, 0.5, 1.0, 2.0, 5.0, 10.0, 25.0, 50.0, 100.0] as const;

    for (const speed of multipliers) {
      it(`advances virtual clock proportionally for multiplier ${speed}x over 1,000ms wall-clock`, () => {
        const ctx = createTestSimulationContext(100 + speed * 10);
        ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 200_000);

        const runner = new RealtimeRunner({ context: ctx, initialSpeed: speed });
        runner.play();

        // Advance wall-clock by 1,000ms (at 60fps = 62.5 ticks of 16ms = 992ms)
        vi.advanceTimersByTime(1000);

        const expectedVirtualTime = 1000 * speed;
        // Discrete frame tick jitter is bounded by 1 frame (16ms * speed)
        const jitterTolerance = Math.max(16, 16 * speed);
        expect(Math.abs(ctx.currentTimestamp - expectedVirtualTime)).toBeLessThanOrEqual(jitterTolerance);
        expect(runner.speedMultiplier).toBe(speed);
        expect(runner.isRunning).toBe(true);

        runner.destroy();
      });
    }

    it('dynamically switches multipliers mid-flight across 3 orders of magnitude with zero regression', () => {
      const ctx = createTestSimulationContext(555);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 500_000);

      const runner = new RealtimeRunner({ context: ctx, initialSpeed: 1.0 });
      runner.play();

      // Phase 1: 500ms @ 1x -> ~500ms virtual
      vi.advanceTimersByTime(500);
      const t1 = ctx.currentTimestamp;
      expect(Math.abs(t1 - 500)).toBeLessThanOrEqual(16);

      // Phase 2: 500ms @ 50x -> ~25,000ms virtual advance
      runner.setSpeed(50.0);
      vi.advanceTimersByTime(500);
      const t2 = ctx.currentTimestamp;
      expect(Math.abs((t2 - t1) - 25_000)).toBeLessThanOrEqual(800);

      // Phase 3: 500ms @ 0.25x -> ~125ms virtual advance
      runner.setSpeed(0.25);
      vi.advanceTimersByTime(500);
      const t3 = ctx.currentTimestamp;
      expect(Math.abs((t3 - t2) - 125)).toBeLessThanOrEqual(16);

      expect(t3).toBeGreaterThan(t2);
      expect(t2).toBeGreaterThan(t1);

      runner.destroy();
    });

    it('rejects invalid or non-finite speed multipliers with descriptive RangeError', () => {
      const ctx = createTestSimulationContext(42);
      const runner = new RealtimeRunner({ context: ctx });

      expect(() => runner.setSpeed(0)).toThrow(RangeError);
      expect(() => runner.setSpeed(-1)).toThrow(RangeError);
      expect(() => runner.setSpeed(Number.NaN)).toThrow(RangeError);
      expect(() => runner.setSpeed(Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(() => runner.setSpeed(Number.NEGATIVE_INFINITY)).toThrow(RangeError);

      runner.destroy();
    });
  });

  /* ==========================================================================
     2. Tick Budget Throttling (Frame Yielding under Bursts)
     ========================================================================== */
  describe('2. Tick Budget Throttling & Burst Resilience', () => {
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

    it('throttles execution of a 5,000-event burst at same millisecond to frame budget and yields', () => {
      // Configure context with maxCascadeDepth: 10,000 to allow high-concurrency burst
      const ctx = createSimulationContext({ seed: 777, maxCascadeDepth: 10000 });
      ctx.registerTable(createTableEntity({ id: 'tbl-1', venueId: 'v-1', tableNumber: 1, size: '9ft' }));

      const BURST_COUNT = 5000;
      const FRAME_BUDGET = 1000;

      for (let i = 1; i <= BURST_COUNT; i++) {
        ctx.scheduleAt('BALL_POTTED', 'tbl-1', 50, { ballNumber: (i % 15) + 1 });
      }
      ctx.scheduleAt('TOURNAMENT_SCHEDULE_ANNOUNCED', 'tbl-1', 100_000);

      const runner = new RealtimeRunner({
        context: ctx,
        initialSpeed: 10.0,
        maxEventsPerTick: FRAME_BUDGET,
      });

      const tickBatches: number[] = [];
      runner.onTick((tick) => {
        tickBatches.push(tick.eventsProcessedInTick);
      });

      runner.play();

      // Advance 1 frame (16ms)
      vi.advanceTimersByTime(16);
      expect(tickBatches.length).toBeGreaterThanOrEqual(1);
      expect(tickBatches[0]).toBe(FRAME_BUDGET);

      // Drain remaining frames across discrete 16ms ticks
      for (let f = 0; f < 5; f++) {
        vi.advanceTimersByTime(16);
      }

      const totalBurstProcessed = tickBatches.reduce((sum, count) => sum + count, 0);
      expect(totalBurstProcessed).toBeGreaterThanOrEqual(BURST_COUNT);
      expect(runner.isRunning).toBe(true);

      runner.destroy();
    });

    it('safely traps cascade loop and pauses without hanging if maxCascadeDepth is exceeded', () => {
      const ctx = createSimulationContext({ seed: 888, maxCascadeDepth: 2000 });
      ctx.registerTable(createTableEntity({ id: 'tbl-1', venueId: 'v-1', tableNumber: 1, size: '9ft' }));

      for (let i = 1; i <= 3000; i++) {
        ctx.scheduleAt('BALL_POTTED', 'tbl-1', 10, { ballIndex: i });
      }

      const runner = new RealtimeRunner({ context: ctx, maxEventsPerTick: 1000 });
      let caughtError: Error | null = null;
      runner.onError((err) => { caughtError = err; });

      runner.play();
      // Tick 1: 1000 events, Tick 2: 1000 events, Tick 3: reaches event 2001 -> CascadeLoopDetectedError
      vi.advanceTimersByTime(48);

      expect(runner.state).toBe('PAUSED');
      expect(caughtError).not.toBeNull();
      expect((caughtError as Error | null)?.name).toBe('CascadeLoopDetectedError');

      runner.destroy();
    });
  });

  /* ==========================================================================
     3. Rapid State Transitions & Chaotic Permutations
     ========================================================================== */
  describe('3. Playback State Machine Chaotic Stress', () => {
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

    it('executes chaotic sequence start -> pause -> speed -> seek -> step -> resume -> destroy', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ id: 'chaotic-sim', seed: 42 });

      // Enqueue extra staggered events so queue remains non-empty across steps
      store.context?.scheduleAt('BALL_POTTED', 'tbl-1', 1500);
      store.context?.scheduleAt('BALL_POTTED', 'tbl-1', 2500);
      await store.saveSnapshot('baseline');

      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');

      store.pause();
      expect(store.playbackState).toBe('PAUSED');

      store.setSpeed(100);
      expect(store.speedMultiplier).toBe(100);

      store.realtimeRunner?.seek(500);
      expect(store.context?.currentTimestamp).toBe(500);

      // Step forward 1 event
      store.step(1);
      expect(store.playbackState).toBe('PAUSED');

      // Resume
      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');

      // Reset
      store.resetSimulation();
      expect(store.playbackState).toBe('IDLE');
      expect(store.realtimeRunner).toBeNull();
    });

    it('survives 100 rapid chaotic state transitions without unhandled errors or invalid state', () => {
      const ctx = createTestSimulationContext(888);
      for (let i = 1; i <= 500; i++) {
        ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', i * 20);
      }
      const timeline = new SnapshotTimeline(ctx, 20);
      timeline.capture('init');

      const runner = new RealtimeRunner({ context: ctx, timeline, initialSpeed: 5.0 });
      const validStates = new Set(['IDLE', 'RUNNING', 'PAUSED', 'COMPLETED']);

      for (let i = 0; i < 100; i++) {
        const action = i % 7;
        switch (action) {
          case 0: runner.play(); break;
          case 1: runner.pause(); break;
          case 2: runner.setSpeed(((i % 10) + 1) * 2); break;
          case 3: runner.seek(i * 10); break;
          case 4: runner.resume(); break;
          case 5: vi.advanceTimersByTime(16); break;
          case 6: runner.stop(); break;
        }
        expect(validStates.has(runner.state)).toBe(true);
      }

      runner.destroy();
      expect(runner.state).toBe('IDLE');
    });
  });

  /* ==========================================================================
     4. Memory Leak & Teardown Verification
     ========================================================================== */
  describe('4. Memory Leak & Clean Teardown Verification', () => {
    beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
    afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

    it('completely detaches all listeners and active timers upon destroy()', () => {
      const ctx = createTestSimulationContext(999);
      for (let i = 1; i <= 20; i++) {
        ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', i * 50);
      }

      const runner = new RealtimeRunner({ context: ctx });
      let ticksFired = 0;
      let eventsFired = 0;
      let stateChangesFired = 0;

      runner.onTick(() => { ticksFired++; });
      runner.onEvent(() => { eventsFired++; });
      runner.onStateChange(() => { stateChangesFired++; });

      runner.play();
      vi.advanceTimersByTime(50);
      expect(ticksFired).toBeGreaterThan(0);

      const ticksSnapshot = ticksFired;
      const eventsSnapshot = eventsFired;
      const stateSnapshot = stateChangesFired;

      runner.destroy();
      expect(runner.state).toBe('IDLE');

      // Advance time further — zero callbacks must fire
      vi.advanceTimersByTime(200);
      expect(ticksFired).toBe(ticksSnapshot);
      expect(eventsFired).toBe(eventsSnapshot);
      expect(stateChangesFired).toBe(stateSnapshot);
    });

    it('isolates listener errors via onError without aborting the runner frame loop', () => {
      const ctx = createTestSimulationContext(333);
      for (let i = 1; i <= 10; i++) {
        ctx.scheduleAt('BALL_POTTED', 'tbl-1', i * 20);
      }

      const runner = new RealtimeRunner({ context: ctx });
      const capturedErrors: Error[] = [];

      runner.onError((err) => { capturedErrors.push(err); });
      runner.onEvent(() => { throw new Error('Exploding event listener'); });

      runner.play();
      vi.advanceTimersByTime(50);

      expect(capturedErrors.length).toBeGreaterThan(0);
      expect(capturedErrors[0]?.message).toBe('Exploding event listener');

      runner.destroy();
    });

    it('cycles store initSimulation and resetSimulation 50 times with zero listener leakage', async () => {
      const store = useSwarmStore();

      for (let cycle = 0; cycle < 50; cycle++) {
        await store.initSimulation({ id: `cycle-sim-${cycle}`, seed: cycle });
        store.startRealtime();
        vi.advanceTimersByTime(16);
        store.pause();
        store.resetSimulation();

        expect(store.playbackState).toBe('IDLE');
        expect(store.currentSimulationId).toBeNull();
        expect(store.realtimeRunner).toBeNull();
      }
    });
  });

  /* ==========================================================================
     5. Dexie Persistence Resilience & In-Memory Fallback
     ========================================================================== */
  describe('5. Dexie Persistence Resilience & In-Memory Fallback', () => {
    it('maintains full CRUD capability in memory when Dexie throws QuotaExceededError', async () => {
      if (db.simulations) {
        vi.spyOn(db.simulations, 'put').mockRejectedValue(new Error('QuotaExceededError'));
        vi.spyOn(db.simulations, 'get').mockRejectedValue(new Error('QuotaExceededError'));
        vi.spyOn(db.simulations, 'delete').mockRejectedValue(new Error('QuotaExceededError'));
      }

      await persistSimulation({
        id: 'sim-quota-1', name: 'Quota Resilient Session', format: 'single_elimination',
        seed: 42, status: 'IDLE', virtualClock: 0, config: {},
        metrics: {
          eventsProcessed: 0, racksSimulated: 0, matchesCompleted: 0,
          shotClockFouls: 0, disputesArbitrated: 0, duesCollectedUsd: 0,
          calcuttaPurseUsd: 0, wallClockStartedAt: 0, virtualElapsedMs: 0,
        },
        createdAt: 1000, updatedAt: 2000,
      });

      const fetched = await fetchSimulation('sim-quota-1');
      expect(fetched?.name).toBe('Quota Resilient Session');

      const list = await listAllSimulations();
      expect(list.some((s) => s.id === 'sim-quota-1')).toBe(true);

      await deleteSimulation('sim-quota-1');
      const afterDelete = await fetchSimulation('sim-quota-1');
      expect(afterDelete).toBeNull();
    });

    it('persists and lists snapshots in memory when Dexie snapshots table is rejected', async () => {
      if (db.simulationSnapshots) {
        vi.spyOn(db.simulationSnapshots, 'put').mockRejectedValue(new Error('DexieSnapshotWriteError'));
        vi.spyOn(db.simulationSnapshots, 'get').mockRejectedValue(new Error('DexieSnapshotReadError'));
      }

      await persistSnapshot({
        id: 'snap-res-1', simulationId: 'sim-res-1', snapshotId: 'snap-uuid-1',
        label: 'Break Shot', virtualTimestamp: 1500,
        snapshot: { snapshotId: 'snap-uuid-1', timestamp: 1500 } as any, createdAt: 5000,
      });

      const snap = await fetchSnapshot('snap-res-1');
      expect(snap?.label).toBe('Break Shot');

      const snaps = await listSnapshots('sim-res-1');
      expect(snaps.length).toBe(1);
      expect(snaps[0]?.virtualTimestamp).toBe(1500);
    });

    it('sanitizes Vue 3 reactive proxies and ref wrappers preventing DataCloneError', () => {
      const reactiveState = reactive({
        simId: 'vue-sim-1',
        count: ref(42),
        nested: { status: 'RUNNING', tags: ['break', 'run'] },
      });

      const sanitized = sanitizeForStorage(reactiveState);
      expect(sanitized).toEqual({
        simId: 'vue-sim-1', count: 42, nested: { status: 'RUNNING', tags: ['break', 'run'] },
      });
      expect(Object.isExtensible(sanitized)).toBe(true);
    });
  });
});
