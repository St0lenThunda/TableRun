/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/m6ChallengerStress.test.ts
 * Description: Empirical challenger stress suite for Milestone 6 interactive runtime behavior and store synchronization.
 *
 * Covers:
 * 1. Rapid speed cycling (0.25x to 100x) during active playback with clock monotonicity.
 * 2. High-frequency discrete stepping (hundreds of steps) ensuring state continuity.
 * 3. Monte Carlo batch sweeps (100 and 1,000 iterations) verifying duration curves, win distributions, and purse chop allocations.
 * 4. Inline reset confirmation timing (3.5s timeout auto-revert vs double-tap execution).
 * 5. Reactive synchronization between SwarmFloorVisualizer table selection and SwarmStatsInspector drawer open/tabs,
 *    plus empirical exposure of attribute-mapping flaw in activeAgents.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSwarmStore, type InspectorTab } from '../../../stores/swarmStore';
import { VALID_SPEED_MULTIPLIERS, type ValidSpeedMultiplier } from '../../../engine/swarm/runners';
import { createSimulationContext } from '../../../engine/swarm/core/simulationContext';
import { createTableEntity } from '../../../engine/swarm/environment/tableEntity';
import { createPlayerAgent } from '../../../engine/swarm/agents';
import type { PRNG } from '../../../engine/swarm/core/types';

describe('Milestone 6 Challenger Empirical Stress Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  describe('1. Rapid Speed Cycling Under Active Playback', () => {
    it('survives 300 rapid speed transitions across all multipliers without crashing or clock regression', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 4 });

      // Enqueue 2,000 staggered events to provide sustained playback
      for (let i = 1; i <= 2000; i++) {
        store.context?.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', i * 200, { index: i }, 'p1');
      }

      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');

      let previousClock = store.virtualClock;

      // Cycle rapidly through all 9 multipliers back and forth 300 times
      for (let cycle = 0; cycle < 300; cycle++) {
        const mult = VALID_SPEED_MULTIPLIERS[cycle % VALID_SPEED_MULTIPLIERS.length] as ValidSpeedMultiplier;
        store.setSpeed(mult);

        expect(store.speedMultiplier).toBe(mult);
        expect(store.realtimeRunner?.speedMultiplier).toBe(mult);

        // Advance runner slightly if real time is ticking
        const currentClock = store.virtualClock;
        expect(currentClock).toBeGreaterThanOrEqual(previousClock);
        previousClock = currentClock;
      }

      // Pause and resume across extreme multiplier boundary (100x -> 0.25x)
      store.setSpeed(100);
      expect(store.speedMultiplier).toBe(100);
      store.pause();
      expect(store.playbackState).toBe('PAUSED');

      store.setSpeed(0.25);
      expect(store.speedMultiplier).toBe(0.25);
      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');

      store.pause();
      expect(store.virtualClock).toBeGreaterThanOrEqual(0);
      expect(store.formattedVirtualClock).not.toBe('NaN:NaN:NaN.NaN');
    });
  });

  describe('2. High-Frequency Discrete Stepping & Monotonicity', () => {
    it('executes 600 discrete steps across mixed step sizes maintaining strict virtual clock monotonicity', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 101, tableCount: 4 });

      const totalEvents = 600;
      for (let i = 1; i <= totalEvents; i++) {
        store.context?.scheduleAt('RACK_COMPLETED', `tbl-${(i % 4) + 1}`, i * 50, { rackIndex: i }, 'p1');
      }

      expect(store.context?.eventQueue.size()).toBe(totalEvents + 1); // + initial seed event

      const stepBatchSizes = [1, 2, 5, 10, 25, 50];
      let previousClock = 0;
      let totalExecuted = 0;

      for (let stepIdx = 0; stepIdx < 50; stepIdx++) {
        if (!store.context || store.context.eventQueue.isEmpty()) break;
        const batchSize = stepBatchSizes[stepIdx % stepBatchSizes.length]!;
        const res = store.step(batchSize);

        expect(res).not.toBeNull();
        expect(store.virtualClock).toBeGreaterThanOrEqual(previousClock);
        previousClock = store.virtualClock;

        totalExecuted += batchSize;
        expect(store.eventHistory.length).toBeGreaterThan(0);
      }

      // Step until queue drains completely
      while (store.context && !store.context.eventQueue.isEmpty()) {
        store.step(10);
      }

      expect(store.playbackState).toBe('COMPLETED');
      expect(store.virtualClock).toBeGreaterThanOrEqual(previousClock);

      // Calling step on empty queue does not throw and preserves state
      const emptyRes = store.step(1);
      expect(emptyRes?.event).toBeNull();
      expect(store.playbackState).toBe('COMPLETED');
    });

    it('automatically pauses running playback when step is called during active playback', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 202, tableCount: 2 });

      for (let i = 1; i <= 50; i++) {
        store.context?.scheduleAt('BALL_POTTED', 'tbl-1', i * 100, { ball: i });
      }

      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');

      // Stepping while running must automatically pause
      store.step(2);
      expect(store.playbackState).toBe('PAUSED');
      expect(store.eventHistory.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('3. Monte Carlo Batch Sweeps (100 and 1,000 Iterations)', () => {
    function createCompetitiveContext(iterationIndex: number, seed: number, prng: PRNG) {
      const ctx = createSimulationContext({ seed, startVirtualTime: 0 });
      for (let i = 1; i <= 2; i++) {
        ctx.registerTable(createTableEntity({ id: `tbl-${i}`, venueId: 'v-1', tableNumber: i, size: '9ft' }));
      }
      ctx.registerAgent(createPlayerAgent('p1', 'Player 1', { fargoRating: 720 }));
      ctx.registerAgent(createPlayerAgent('p2', 'Player 2', { fargoRating: 620 }));

      const roll = prng.next();
      // Fargo 720 vs 620 gives ~64% win probability to p1
      const winnerId = roll > 0.36 ? 'p1' : 'p2';
      const runnerUpId = winnerId === 'p1' ? 'p2' : 'p1';
      const isUpset = winnerId === 'p2';
      const isChop = iterationIndex % 10 === 0; // 10% late-night chop rate

      for (let r = 1; r <= 3; r++) {
        ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', r * 300000, { rackNumber: r }, winnerId);
      }

      if (isChop) {
        ctx.scheduleAt('CHOP_ACCEPTED', 'tbl-1', 1000000, {
          chopType: 'ICM',
          payouts: { p1: 550, p2: 450 },
        }, 'director');
      } else {
        ctx.scheduleAt('PRIZE_PAYOUT_DISBURSED', 'tbl-1', 1100000, {
          playerId: winnerId,
          amount: 700,
        }, 'director');
        ctx.scheduleAt('PRIZE_PAYOUT_DISBURSED', 'tbl-1', 1100000, {
          playerId: runnerUpId,
          amount: 300,
        }, 'director');
      }

      ctx.scheduleAt('TOURNAMENT_COMPLETED', 'tbl-1', 1200000, {
        winnerId,
        runnerUpId,
        isUpset,
      }, 'director');

      return ctx;
    }

    it('executes 100-iteration Monte Carlo batch sweep verifying duration curves, win distributions, and purse chop allocations', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 777 });

      const summary = await store.runMonteCarlo({
        iterations: 100,
        rootSeed: 777,
        setupContext: (idx, seed, prng) => createCompetitiveContext(idx, seed, prng),
      });

      expect(summary).not.toBeNull();
      if (!summary) return;

      expect(summary.totalIterations).toBe(100);
      expect(summary.successfulIterations).toBe(100);
      expect(summary.failedIterations).toBe(0);

      // Duration curve verification
      const dur = summary.durationCurves.totalDurationMs;
      expect(dur.min).toBeLessThanOrEqual(dur.mean);
      expect(dur.mean).toBeLessThanOrEqual(dur.max);
      expect(dur.median).toBeGreaterThanOrEqual(dur.min);
      expect(dur.p90).toBeLessThanOrEqual(dur.p95);
      expect(dur.p95).toBeLessThanOrEqual(dur.max);
      expect(dur.stdDev).toBeGreaterThanOrEqual(0);

      // Win distributions: Higher Fargo (720) must beat lower Fargo (620)
      const p1Titles = summary.titleDistribution['p1']?.championships ?? 0;
      const p2Titles = summary.titleDistribution['p2']?.championships ?? 0;
      expect(p1Titles + p2Titles).toBe(100);
      expect(p1Titles).toBeGreaterThan(p2Titles);

      // Purse chop allocations
      expect(summary.chopDistribution.totalChops).toBe(10); // 10 out of 100 iterations
      expect(summary.chopDistribution.chopFrequency).toBeCloseTo(0.10, 2);
      expect(summary.chopDistribution.byType['ICM']).toBe(10);

      // Payouts consistency: total payouts for each match sum to $1,000
      const p1Total = summary.payoutSummary['p1']?.totalPayoutUsd ?? 0;
      const p2Total = summary.payoutSummary['p2']?.totalPayoutUsd ?? 0;
      expect(p1Total + p2Total).toBe(100000); // 100 matches * $1,000 = $100,000
    });

    it('executes 1,000-iteration large Monte Carlo batch sweep verifying statistical convergence and performance', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 888 });

      const startTime = performance.now();
      const summary = await store.runMonteCarlo({
        iterations: 1000,
        rootSeed: 888,
        setupContext: (idx, seed, prng) => createCompetitiveContext(idx, seed, prng),
      });
      const elapsedWallTime = performance.now() - startTime;

      expect(summary).not.toBeNull();
      if (!summary) return;

      expect(summary.totalIterations).toBe(1000);
      expect(summary.successfulIterations).toBe(1000);

      // 1,000 iterations should execute cleanly under 4,000ms
      expect(elapsedWallTime).toBeLessThan(4000);

      // Win rates should converge near theoretical 64% / 36%
      const p1WinRate = summary.winRates['p1']?.winRate ?? 0;
      const p2WinRate = summary.winRates['p2']?.winRate ?? 0;
      expect(p1WinRate).toBeGreaterThan(0.55);
      expect(p1WinRate).toBeLessThan(0.72);
      expect(p1WinRate + p2WinRate).toBeCloseTo(1.0, 2);

      // Upset frequency should match p2's win rate via upsetMetrics
      expect(summary.upsetMetrics.upsetFrequency).toBeCloseTo(p2WinRate, 2);
    });
  });

  describe('4. Inline Reset Confirmation Timing', () => {
    it('reverts confirming state after 3.5s timeout without resetting simulation', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useSwarmStore();
      await store.initSimulation({ seed: 999, format: 'rotation_9ball' });
      store.step(1);
      expect(store.virtualClock).toBe(1000);

      // Emulate the two-tap inline reset state machine used in SwarmControlDeck.vue
      let confirmingReset = false;
      let resetTimer: ReturnType<typeof setTimeout> | null = null;

      function handleRewindReset(): void {
        if (!confirmingReset) {
          confirmingReset = true;
          resetTimer = setTimeout(() => {
            confirmingReset = false;
          }, 3500);
          return;
        }
        if (resetTimer) clearTimeout(resetTimer);
        confirmingReset = false;
        store.resetSimulation();
        store.initSimulation({ seed: store.simulationSeed, format: store.simulationFormat });
      }

      // Tap 1: Enters confirmation
      handleRewindReset();
      expect(confirmingReset).toBe(true);

      // Advance by 3.4 seconds (still confirming)
      vi.advanceTimersByTime(3400);
      expect(confirmingReset).toBe(true);
      expect(store.virtualClock).toBe(1000); // Not reset

      // Advance past 3.5 seconds (auto-reverts)
      vi.advanceTimersByTime(200);
      expect(confirmingReset).toBe(false);
      expect(store.virtualClock).toBe(1000); // Still not reset
    });

    it('executes simulation reset and re-initialization on double-tap within 3.5s window', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useSwarmStore();
      await store.initSimulation({ seed: 555, format: 'champs_8ball' });
      store.step(1);
      expect(store.virtualClock).toBe(1000);

      let confirmingReset = false;
      let resetTimer: ReturnType<typeof setTimeout> | null = null;

      function handleRewindReset(): void {
        if (!confirmingReset) {
          confirmingReset = true;
          resetTimer = setTimeout(() => {
            confirmingReset = false;
          }, 3500);
          return;
        }
        if (resetTimer) clearTimeout(resetTimer);
        confirmingReset = false;
        const currentSeed = store.simulationSeed;
        const currentFormat = store.simulationFormat;
        store.resetSimulation();
        store.initSimulation({ seed: currentSeed, format: currentFormat });
      }

      // Tap 1 at t=0
      handleRewindReset();
      expect(confirmingReset).toBe(true);

      // Wait 800ms
      vi.advanceTimersByTime(800);
      expect(confirmingReset).toBe(true);

      // Tap 2 at t=800ms (within 3.5s window)
      handleRewindReset();
      expect(confirmingReset).toBe(false);

      // Verify simulation state has been cleanly reset and re-initialized
      expect(store.simulationSeed).toBe(555);
      expect(store.simulationFormat).toBe('champs_8ball');
      expect(store.virtualClock).toBe(0);
      expect(store.eventHistory).toHaveLength(0);
    });
  });

  describe('5. Reactive Synchronization & Attribute Mapping Audit', () => {
    it('synchronizes table selection from floor visualizer to stats inspector drawer open and tabs', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 4 });

      expect(store.isInspectorOpen).toBe(false);
      expect(store.selectedEntityId).toBeNull();

      // Emulate SwarmPlaygroundView handleInspectTable('tbl-3')
      store.openInspector('TABLE', 'tbl-3');

      expect(store.isInspectorOpen).toBe(true);
      expect(store.selectedInspectorTab).toBe('TABLE');
      expect(store.selectedEntityId).toBe('tbl-3');

      // Verify computed active table matches
      const targetTable = store.activeTables.find((t) => t.id === 'tbl-3');
      expect(targetTable).toBeDefined();
      expect(targetTable?.tableNumber).toBe(3);

      // Switch tab to AGENT
      store.selectedInspectorTab = 'AGENT';
      store.selectedEntityId = 'p1';
      expect(store.selectedInspectorTab).toBe('AGENT');
      expect(store.isInspectorOpen).toBe(true);

      // Remediation Verified: Fixed in swarmStore.ts:194-195 & SwarmStatsInspector.vue:87-88:
      // Worker passed { fargoRate: 700 } and { fargoRate: 650 }.
      // Validates that player agents receive their genuine Fargo ratings rather than default 500.
      const p1Agent = store.activeAgents.find((a) => a.id === 'p1');
      expect(p1Agent).toBeDefined();
      expect(p1Agent?.name).toBe('Player 1');
      expect(p1Agent?.fargoRate).toBe(700); // Verified: correctly initialized to 700

      const p2Agent = store.activeAgents.find((a) => a.id === 'p2');
      expect(p2Agent).toBeDefined();
      expect(p2Agent?.name).toBe('Player 2');
      expect(p2Agent?.fargoRate).toBe(650); // Verified: correctly initialized to 650

      // Switch tab to FORMAT and MONTE_CARLO
      const tabs: InspectorTab[] = ['FORMAT', 'MONTE_CARLO', 'TABLE', 'AGENT'];
      for (const tab of tabs) {
        store.selectedInspectorTab = tab;
        expect(store.selectedInspectorTab).toBe(tab);
        expect(store.isInspectorOpen).toBe(true);
      }

      // Close inspector
      store.closeInspector();
      expect(store.isInspectorOpen).toBe(false);
    });
  });
});
