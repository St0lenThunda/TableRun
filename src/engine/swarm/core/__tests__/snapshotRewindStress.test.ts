/**
 * @file snapshotRewindStress.test.ts
 * @description Adversarial Time-Travel & Snapshot Rewind Stress Harness for SwarmSimulationContext.
 *
 * Verifies under high-throughput discrete-event simulation:
 * - 1,000 steps initialization -> checkpoint snapshot -> 500 steps forward execution
 * - Snapshot restore -> 500 steps replay -> bit-exact identical event trace and metrics
 * - Multi-rewind idempotency: multiple consecutive restores produce identical replays
 * - Stream PRNG state preservation across rewind
 * - Nested snapshot ladder (jumping non-linearly between checkpoints)
 * - State isolation: verifies that post-snapshot agent mutations do not leak into snapshot
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (< 500 lines)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit typing)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SwarmSimulationContext } from '../simulationContext';
import type {
  BaseAgent,
  SimulationEvent,
  AgentStateSnapshot,
  SimulationMetrics,
  VenueEnvironment,
  TableEntity,
} from '../types';

/**
 * High-activity simulation agent that updates internal state,
 * draws from namespaced PRNG streams, and spawns downstream simulation events.
 */
class ReactiveTestAgent implements BaseAgent {
  public readonly id: string;
  public readonly role = 'PLAYER' as const;
  public readonly name: string;
  public stamina: number = 1.0;
  public tilt: number = 0.0;
  public actionCount: number = 0;

  constructor(id: string, name: string) {
    this.id = id;
    this.name = name;
  }

  public handleEvent(
    _event: SimulationEvent,
    context: SwarmSimulationContext
  ): SimulationEvent[] {
    this.actionCount++;
    const prng = context.getPrngStream('agent', this.id);
    const roll = prng.next();

    // Mutate internal agent state deterministically
    this.stamina = Math.max(0, this.stamina - 0.001);
    if (roll < 0.1) {
      this.tilt = Math.min(1.0, this.tilt + 0.05);
    }

    // Spawn 1 to 2 subsequent events with deterministic delays
    const spawned: SimulationEvent[] = [];
    const delay = 10 + Math.floor(roll * 90); // 10..99ms

    spawned.push({
      id: `spawn_${this.id}_${this.actionCount}_1`,
      timestamp: context.currentTimestamp + delay,
      type: 'SHOT_EXECUTED',
      targetId: this.id,
      sourceId: this.id,
      payload: { roll, actionCount: this.actionCount },
    });

    if (roll > 0.8) {
      spawned.push({
        id: `spawn_${this.id}_${this.actionCount}_2`,
        timestamp: context.currentTimestamp + delay + 25,
        type: 'BALL_POCKETED',
        targetId: 'tbl_1',
        sourceId: this.id,
        payload: { ball: Math.floor(roll * 15) + 1 },
      });
    }

    return spawned;
  }

  public getStateSnapshot(): AgentStateSnapshot {
    return {
      id: this.id,
      role: this.role,
      name: this.name,
      stamina: this.stamina,
      tilt: this.tilt,
      attributes: { actionCount: this.actionCount },
    };
  }

  public restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    this.stamina = snapshot.stamina ?? 1.0;
    this.tilt = snapshot.tilt ?? 0.0;
    this.actionCount = (snapshot.attributes?.actionCount as number) ?? 0;
  }
}

describe('SwarmSimulationContext Deep Snapshot Rewind Stress Harness', () => {
  let context: SwarmSimulationContext;
  let playerA: ReactiveTestAgent;
  let playerB: ReactiveTestAgent;

  beforeEach(() => {
    context = new SwarmSimulationContext({
      seed: 88888,
      startVirtualTime: 0,
      maxHistoryLength: 2000,
    });

    playerA = new ReactiveTestAgent('p_alpha', 'Alpha Shooter');
    playerB = new ReactiveTestAgent('p_beta', 'Beta Master');
    context.registerAgent(playerA);
    context.registerAgent(playerB);

    // Register test venue and table
    const table: TableEntity = {
      id: 'tbl_1',
      venueId: 'ven_1',
      tableNumber: 1,
      size: '9ft',
      status: 'AVAILABLE',
      currentMatchId: null,
    };

    const venue: VenueEnvironment = {
      id: 'ven_1',
      name: 'The Pool Palace',
      tables: [table],
      capacity: 100,
      getAvailableTables: () => [table],
      occupyTable: () => {},
      liberateTable: () => {},
    };

    context.registerVenue(venue);
  });

  /* ========================================================================
     1. DEEP SNAPSHOT REWIND: 1000 STEPS -> SNAPSHOT -> 500 STEPS -> RESTORE -> 500 STEPS
     ======================================================================== */

  describe('Deep Time-Travel Rewind Fidelity (1,000 -> 500 -> Restore -> 500)', () => {
    it('produces bit-exact identical event traces and telemetry metrics across deep snapshot rewind', () => {
      // 1. Seed initial events to prime the reactive simulation loop
      for (let i = 0; i < 50; i++) {
        context.scheduleAt('SHOT_CALL', i % 2 === 0 ? 'p_alpha' : 'p_beta', i * 15, { initial: true });
      }

      // 2. Step 1,000 discrete events
      const WARMUP_STEPS = 1000;
      for (let stepIdx = 0; stepIdx < WARMUP_STEPS; stepIdx++) {
        const res = context.step();
        if (!res.event) {
          throw new Error(`Simulation queue starved prematurely at warmup step ${stepIdx}`);
        }
      }

      expect(context.metrics.eventsProcessed).toBe(WARMUP_STEPS);
      const checkpointTime = context.currentTimestamp;
      const checkpointPrngState = context.rootPrng.getState();
      const checkpointAlphaPrng = context.getPrngStream('agent', 'p_alpha').getState();
      const checkpointBetaPrng = context.getPrngStream('agent', 'p_beta').getState();
      const checkpointQueueSize = context.eventQueue.size();

      // 3. Take Deep Snapshot S_checkpoint
      const snapshot = context.createSnapshot({ reason: 'deep_stress_checkpoint' });

      // 4. Step 500 events forward (Forward Trace)
      const REWIND_STEPS = 500;
      interface TraceRecord {
        step: number;
        eventId: string;
        timestamp: number;
        type: string;
        targetId: string;
        spawnedCount: number;
        currentTimestamp: number;
        metricsProcessed: number;
      }

      const forwardTrace: TraceRecord[] = [];
      const forwardMetricsSnapshots: SimulationMetrics[] = [];

      for (let i = 0; i < REWIND_STEPS; i++) {
        const res = context.step();
        if (!res.event) throw new Error(`Queue starved at forward step ${i}`);

        forwardTrace.push({
          step: i,
          eventId: res.event.id,
          timestamp: res.event.timestamp,
          type: res.event.type,
          targetId: res.event.targetId,
          spawnedCount: res.spawnedEvents.length,
          currentTimestamp: res.currentTimestamp,
          metricsProcessed: context.metrics.eventsProcessed,
        });

        if (i % 100 === 0 || i === REWIND_STEPS - 1) {
          forwardMetricsSnapshots.push({ ...context.metrics });
        }
      }

      const forwardFinalTimestamp = context.currentTimestamp;
      const forwardFinalRootPrng = context.rootPrng.getState();
      const forwardFinalAlphaState = playerA.getStateSnapshot();

      expect(forwardTrace.length).toBe(REWIND_STEPS);
      expect(context.metrics.eventsProcessed).toBe(WARMUP_STEPS + REWIND_STEPS);

      // 5. Restore Snapshot S_checkpoint
      context.restoreSnapshot(snapshot);

      // Assert world state was strictly restored to checkpoint
      expect(context.currentTimestamp).toBe(checkpointTime);
      expect(context.rootPrng.getState()).toBe(checkpointPrngState);
      expect(context.getPrngStream('agent', 'p_alpha').getState()).toBe(checkpointAlphaPrng);
      expect(context.getPrngStream('agent', 'p_beta').getState()).toBe(checkpointBetaPrng);
      expect(context.eventQueue.size()).toBe(checkpointQueueSize);
      expect(context.metrics.eventsProcessed).toBe(WARMUP_STEPS);

      // 6. Step 500 events again (Replay Trace)
      const replayTrace: TraceRecord[] = [];
      const replayMetricsSnapshots: SimulationMetrics[] = [];

      for (let i = 0; i < REWIND_STEPS; i++) {
        const res = context.step();
        if (!res.event) throw new Error(`Queue starved at replay step ${i}`);

        replayTrace.push({
          step: i,
          eventId: res.event.id,
          timestamp: res.event.timestamp,
          type: res.event.type,
          targetId: res.event.targetId,
          spawnedCount: res.spawnedEvents.length,
          currentTimestamp: res.currentTimestamp,
          metricsProcessed: context.metrics.eventsProcessed,
        });

        if (i % 100 === 0 || i === REWIND_STEPS - 1) {
          replayMetricsSnapshots.push({ ...context.metrics });
        }
      }

      // 7. Verify bit-exact equivalence between Forward and Replay traces
      expect(replayTrace.length).toBe(forwardTrace.length);
      for (let i = 0; i < REWIND_STEPS; i++) {
        expect(replayTrace[i]).toEqual(forwardTrace[i]);
      }

      // Verify metrics match at every checkpoint
      expect(replayMetricsSnapshots).toEqual(forwardMetricsSnapshots);
      expect(context.currentTimestamp).toBe(forwardFinalTimestamp);
      expect(context.rootPrng.getState()).toBe(forwardFinalRootPrng);
      expect(playerA.getStateSnapshot()).toEqual(forwardFinalAlphaState);

      // 8. Step 500 additional events to prove engine viability post-rewind
      for (let i = 0; i < 500; i++) {
        const res = context.step();
        expect(res.event).toBeDefined();
      }
      expect(context.metrics.eventsProcessed).toBe(WARMUP_STEPS + REWIND_STEPS + 500);
    });

    it('exhibits idempotent multi-rewind repeatability over 3 consecutive rewinds', () => {
      // Seed 20 initial events
      for (let i = 0; i < 20; i++) {
        context.scheduleAt('SHOT_CALL', 'p_alpha', i * 20, {});
      }

      // Advance 200 steps
      for (let i = 0; i < 200; i++) context.step();

      const checkpoint = context.createSnapshot();

      // Collect traces for 3 successive rewinds of 100 steps each
      const traces: string[][] = [];

      for (let rewind = 0; rewind < 3; rewind++) {
        context.restoreSnapshot(checkpoint);
        const trace: string[] = [];

        for (let s = 0; s < 100; s++) {
          const res = context.step();
          trace.push(`${res.event?.id}:${res.event?.timestamp}:${res.event?.type}`);
        }
        traces.push(trace);
      }

      // Traces 0, 1, and 2 must be bit-exact identical
      expect(traces[0]).toEqual(traces[1]);
      expect(traces[1]).toEqual(traces[2]);
    });
  });

  /* ========================================================================
     2. NESTED SNAPSHOT LADDER (NON-LINEAR TIME-TRAVEL)
     ======================================================================== */

  describe('Nested Snapshot Ladder & State Isolation', () => {
    it('supports jumping non-linearly across nested checkpoints (S1 -> S2 -> S3 -> S1 -> S2)', () => {
      for (let i = 0; i < 20; i++) {
        context.scheduleAt('SIM_TICK', 'p_alpha', i * 10, {});
      }

      // Reach Checkpoint 1 (100 steps)
      for (let i = 0; i < 100; i++) context.step();
      const s1 = context.createSnapshot({ name: 'checkpoint_1' });
      const t1 = context.currentTimestamp;

      // Reach Checkpoint 2 (200 steps)
      for (let i = 0; i < 100; i++) context.step();
      const s2 = context.createSnapshot({ name: 'checkpoint_2' });
      const t2 = context.currentTimestamp;

      // Reach Checkpoint 3 (300 steps)
      for (let i = 0; i < 100; i++) context.step();
      const s3 = context.createSnapshot({ name: 'checkpoint_3' });
      const t3 = context.currentTimestamp;

      expect(t1).toBeLessThan(t2);
      expect(t2).toBeLessThan(t3);

      // Jump back to S1
      context.restoreSnapshot(s1);
      expect(context.currentTimestamp).toBe(t1);
      expect(context.metrics.eventsProcessed).toBe(100);

      // Jump forward to S3
      context.restoreSnapshot(s3);
      expect(context.currentTimestamp).toBe(t3);
      expect(context.metrics.eventsProcessed).toBe(300);

      // Jump back to S2
      context.restoreSnapshot(s2);
      expect(context.currentTimestamp).toBe(t2);
      expect(context.metrics.eventsProcessed).toBe(200);
    });

    it('isolates snapshot state from subsequent mutable object modifications', () => {
      context.scheduleAt('SIM_START', 'p_alpha', 10, { count: 1 });
      context.step();

      playerA.stamina = 0.75;
      playerA.tilt = 0.25;

      const snapshot = context.createSnapshot();

      // Mutate agent state significantly in subsequent forward steps
      playerA.stamina = 0.10;
      playerA.tilt = 0.95;

      // Restore snapshot
      context.restoreSnapshot(snapshot);

      // Player state must be restored to 0.75 and 0.25, not 0.10 and 0.95
      expect(playerA.stamina).toBeCloseTo(0.75);
      expect(playerA.tilt).toBeCloseTo(0.25);
    });
  });
});
