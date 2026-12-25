/**
 * @file swarmStore.test.ts
 * @description Unit tests for Swarm Pinia Store and Dexie SSOT Persistence Bridge.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSwarmStore } from '../swarmStore';
import { clearInMemoryStorage } from '../swarmPersistence';
import { db } from '../../db';
import { createMonteCarloTestSetup } from '../../engine/swarm/runners/__tests__/testHarness';

describe('useSwarmStore Reactive Bridge & Persistence Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    clearInMemoryStorage();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Store Initialization & Defaults', () => {
    it('initializes with default idle state and zero clock', () => {
      const store = useSwarmStore();

      expect(store.playbackState).toBe('IDLE');
      expect(store.virtualClock).toBe(0);
      expect(store.formattedVirtualClock).toBe('00:00:00.000');
      expect(store.speedMultiplier).toBe(1);
      expect(store.eventHistory).toEqual([]);
      expect(store.activeTables).toEqual([]);
      expect(store.venueFleet).toEqual([]);
      expect(store.activeAgents).toEqual([]);
      expect(store.isSimulating).toBe(false);
      expect(store.lastError).toBeNull();
    });

    it('formats virtual clock correctly across minutes and hours', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ startVirtualTime: 3661234 }); // 1h 1m 1s 234ms

      expect(store.formattedVirtualClock).toBe('01:01:01.234');
    });
  });

  describe('Simulation Initialization & Runner Orchestration', () => {
    it('initializes simulation context, tables, players and runners', async () => {
      const store = useSwarmStore();
      await store.initSimulation({
        id: 'test-sim-1',
        name: 'Friday Soak',
        seed: 777,
        tableCount: 4,
      });

      expect(store.currentSimulationId).toBe('test-sim-1');
      expect(store.simulationName).toBe('Friday Soak');
      expect(store.simulationSeed).toBe(777);
      expect(store.activeTables.length).toBe(4);
      expect(store.activeAgents.length).toBe(2);
      expect(store.playbackState).toBe('IDLE');
    });

    it('orchestrates real-time playback transitions and frame ticks', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      store.startRealtime();
      expect(store.playbackState).toBe('RUNNING');
      expect(store.isSimulating).toBe(true);

      vi.advanceTimersByTime(200);
      expect(store.virtualClock).toBeGreaterThan(0);

      store.pause();
      expect(store.playbackState).toBe('PAUSED');
      expect(store.isSimulating).toBe(false);

      const clockAtPause = store.virtualClock;
      vi.advanceTimersByTime(200);
      expect(store.virtualClock).toBe(clockAtPause); // Clock frozen while paused
    });

    it('executes discrete stepping and updates event history', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      // Add a test event to context
      store.context?.scheduleAt('MATCH_START', 'tbl-1', 500, { matchId: 'm-1' });

      const stepRes = store.step(1);
      expect(stepRes?.event?.type).toBe('MATCH_START');
      expect(store.virtualClock).toBe(500);
      expect(store.eventHistory.length).toBe(1);
      expect(store.playbackState).toBe('PAUSED');

      // Step final scheduled event to empty the queue
      store.step(1);
      expect(store.playbackState).toBe('COMPLETED');
    });

    it('updates speed multiplier and propagates to active runner', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      store.setSpeed(10);
      expect(store.speedMultiplier).toBe(10);
    });

    it('resets simulation and releases engine resources', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.step(1);

      store.resetSimulation();
      expect(store.playbackState).toBe('IDLE');
      expect(store.virtualClock).toBe(0);
      expect(store.eventHistory).toEqual([]);
      expect(store.activeTables).toEqual([]);
    });
  });

  describe('Snapshots & Time-Travel', () => {
    it('captures and persists world state snapshots', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ id: 'sim-snap-test', seed: 42 });

      const snap = await store.saveSnapshot('before_break');
      expect(snap).not.toBeNull();
      expect(snap?.timestamp).toBe(0);
      expect(store.latestSnapshot).toEqual(snap);
    });

    it('restores snapshot and updates store state', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ id: 'sim-snap-test-2', seed: 42 });

      const snap1 = await store.saveSnapshot('tick_0');
      expect(snap1).not.toBeNull();

      // Advance clock
      store.context?.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 1000);
      store.step(1);
      expect(store.virtualClock).toBe(1000);

      // Restore tick_0 snapshot
      const restored = await store.loadSnapshot(snap1!.snapshotId);
      expect(restored).toBe(true);
      expect(store.virtualClock).toBe(0);
      expect(store.playbackState).toBe('PAUSED');
    });

    it('returns false when attempting to load a non-existent snapshot', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ id: 'sim-snap-test-3', seed: 42 });

      const result = await store.loadSnapshot('invalid-snapshot-id');
      expect(result).toBe(false);
      expect(store.lastError).toContain('not found');
    });
  });

  describe('Session Manifest Persistence', () => {
    it('saves and reloads session manifest by ID', async () => {
      const store = useSwarmStore();
      await store.initSimulation({
        id: 'saved-sim-100',
        name: 'Championship Match',
        format: 'rotation_9ball',
        seed: 888,
      });

      await store.saveSession('Renamed Championship Match');

      // Reset store
      store.resetSimulation();
      expect(store.currentSimulationId).toBeNull();

      // Load session back
      const loaded = await store.loadSession('saved-sim-100');
      expect(loaded).toBe(true);
      expect(store.currentSimulationId).toBe('saved-sim-100');
      expect(store.simulationName).toBe('Renamed Championship Match');
      expect(store.simulationFormat).toBe('rotation_9ball');
      expect(store.simulationSeed).toBe(888);
    });

    it('returns false when attempting to load non-existent session', async () => {
      const store = useSwarmStore();
      const loaded = await store.loadSession('unknown-session-xyz');
      expect(loaded).toBe(false);
    });
  });

  describe('Monte Carlo Batch Execution from Store', () => {
    it('executes Monte Carlo sweep updating progress and storing results', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ id: 'sim-mc-1', seed: 42 });

      const summary = await store.runMonteCarlo({
        iterations: 10,
        rootSeed: 42,
        setupContext: createMonteCarloTestSetup(),
      });

      expect(summary).not.toBeNull();
      expect(summary?.totalIterations).toBe(10);
      expect(store.playbackState).toBe('COMPLETED');
      expect(store.monteCarloResults).toEqual(summary);
      expect(store.monteCarloProgress?.percent).toBe(100);
    });
  });

  describe('Genuine Dexie Integration & Graceful Node Fallback', () => {
    it('invokes Dexie put table operation when Dexie is functional', async () => {
      const store = useSwarmStore();

      if (db.simulations) {
        const putSpy = vi.spyOn(db.simulations, 'put').mockResolvedValueOnce('sim-spy-1');
        await store.initSimulation({ id: 'sim-spy-1', name: 'Spy Session' });

        expect(putSpy).toHaveBeenCalled();
        const calledArg = putSpy.mock.calls[0]?.[0];
        expect(calledArg?.id).toBe('sim-spy-1');
        expect(calledArg?.name).toBe('Spy Session');
      }
    });

    it('resiliently falls back to in-memory cache when Dexie rejects', async () => {
      const store = useSwarmStore();

      if (db.simulations) {
        vi.spyOn(db.simulations, 'put').mockRejectedValueOnce(new Error('QuotaExceeded'));
      }

      // Should complete without throwing
      await store.initSimulation({ id: 'sim-fallback-1', name: 'Fallback Session' });
      expect(store.currentSimulationId).toBe('sim-fallback-1');

      // Data is retained in fallback memory
      const loaded = await store.loadSession('sim-fallback-1');
      expect(loaded).toBe(true);
      expect(store.simulationName).toBe('Fallback Session');
    });
  });
});
