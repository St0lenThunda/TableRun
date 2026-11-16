/**
 * @file clockCascade.challenger.test.ts
 * @description Adversarial empirical stress harness challenging virtual clock monotonicity,
 * chunked time advancement with backpressure, and zero-delay circular cascade loop guards.
 *
 * Requirements Challenged:
 * 1. advanceTimeTo with high-density events (t=10, 20, 30...) and low maxEvents ceilings:
 *    - Guarantees currentTimestamp NEVER jumps ahead of pending earlier events.
 *    - Guarantees subsequent step() invocations strictly preserve monotonic chronological order.
 * 2. Mutual zero-delay ping-pong cascade loops (Agent A <-> Agent B at dt=0):
 *    - Verifies CascadeLoopDetectedError halts runaway cycles cleanly without thread freeze.
 *    - Verifies context re-entrancy flags and step invariants remain uncorrupted.
 * 3. Multi-agent ring cascade loops (A -> B -> C -> A at dt=0).
 * 4. High-volume legitimate concurrent events below maxCascadeDepth ceiling.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SwarmSimulationContext } from '../simulationContext';
import { CascadeLoopDetectedError } from '../types';
import type { BaseAgent, SimulationEvent, AgentRole, AgentStateSnapshot } from '../types';

/**
 * Concrete test agent capable of mutual ping-pong or ring cascade event emission.
 */
class AdversarialCascadeAgent implements BaseAgent {
  public readonly id: string;
  public readonly role: AgentRole = 'PLAYER';
  public readonly name: string;
  public nextHopTargetId: string | null;
  public emitEventType: string;
  public delayMs: number;
  public executionCount: number = 0;

  constructor(
    id: string,
    name: string,
    nextHopTargetId: string | null = null,
    emitEventType: string = 'PING',
    delayMs: number = 0
  ) {
    this.id = id;
    this.name = name;
    this.nextHopTargetId = nextHopTargetId;
    this.emitEventType = emitEventType;
    this.delayMs = delayMs;
  }

  public handleEvent(event: SimulationEvent, context: SwarmSimulationContext): SimulationEvent[] {
    this.executionCount++;
    if (!this.nextHopTargetId) return [];

    // Emit subsequent event to the next hop agent with configured delay
    return [
      {
        id: `evt_cascade_${this.id}_${this.executionCount}`,
        timestamp: context.currentTimestamp + this.delayMs,
        type: this.emitEventType as SimulationEvent['type'],
        targetId: this.nextHopTargetId,
        sourceId: this.id,
        payload: { sourceEventId: event.id, hopCount: this.executionCount },
      },
    ];
  }

  public getStateSnapshot(): AgentStateSnapshot {
    return {
      id: this.id,
      role: this.role,
      name: this.name,
      status: 'ACTIVE',
      attributes: { executionCount: this.executionCount },
    };
  }
}

describe('Challenger 1 — Clock Monotonicity & Cascade Adversarial Stress Suite', () => {
  let context: SwarmSimulationContext;

  beforeEach(() => {
    context = new SwarmSimulationContext({ seed: 7777, startVirtualTime: 0 });
  });

  /* ========================================================================
     1. ADVANCETIMETO MONOTONICITY UNDER DENSE ARRIVALS & LOW MAXEVENTS
     ======================================================================== */

  describe('Challenge 1: High-Density Event Monotonicity Under Low maxEvents Ceilings', () => {
    it('never advances currentTimestamp ahead of pending earlier events when maxEvents terminates early', () => {
      // Schedule 10 events per timestamp bucket across 10 distinct timestamp buckets (100 events total)
      const timestamps = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      for (const t of timestamps) {
        for (let i = 0; i < 10; i++) {
          context.scheduleAt('DENSE_TICK', 'sys', t, { bucket: t, index: i });
        }
      }

      expect(context.eventQueue.size()).toBe(100);

      // We call advanceTimeTo toward target 100 with a tiny maxEvents ceiling of 5
      // This forces 20 micro-steps to process all 100 events
      let previousClock = 0;
      let iterations = 0;

      while (context.eventQueue.size() > 0 && iterations < 50) {
        iterations++;
        const res = context.advanceTimeTo(100, 5);

        // Core Invariant A: Reached timestamp must strictly match context.currentTimestamp
        expect(res.reachedTimestamp).toBe(context.currentTimestamp);

        // Core Invariant B: Virtual clock must be monotonically non-decreasing
        expect(context.currentTimestamp).toBeGreaterThanOrEqual(previousClock);

        // Core Invariant C: If events still remain, currentTimestamp must NOT exceed next pending timestamp
        const nextPendingTs = context.eventQueue.peekTimestamp();
        if (nextPendingTs !== undefined) {
          expect(context.currentTimestamp).toBeLessThanOrEqual(nextPendingTs);
        }

        previousClock = context.currentTimestamp;
      }

      // After all events are drained, clock must reach the target of 100
      expect(context.currentTimestamp).toBe(100);
      expect(context.eventQueue.size()).toBe(0);
      expect(context.metrics.eventsProcessed).toBe(100);
    });

    it('subsequent step() calls strictly preserve monotonic non-decreasing order after early advanceTimeTo halt', () => {
      // Schedule 5 events at t=20, 5 events at t=50, 5 events at t=80
      for (let i = 0; i < 5; i++) context.scheduleAt('BATCH_20', 'sys', 20);
      for (let i = 0; i < 5; i++) context.scheduleAt('BATCH_50', 'sys', 50);
      for (let i = 0; i < 5; i++) context.scheduleAt('BATCH_80', 'sys', 80);

      // Call advanceTimeTo toward 100 with maxEvents=7 (processes all 5 at t=20 and 2 at t=50)
      const res = context.advanceTimeTo(100, 7);
      expect(res.processedCount).toBe(7);
      expect(res.reachedTimestamp).toBe(50);
      expect(context.currentTimestamp).toBe(50);

      // Remaining queue must have 3 events at t=50, and 5 events at t=80
      expect(context.eventQueue.size()).toBe(8);
      expect(context.eventQueue.peekTimestamp()).toBe(50);

      // Now individually invoke step() for all remaining events and record timestamps
      const executedTimestamps: number[] = [context.currentTimestamp];
      while (!context.eventQueue.isEmpty()) {
        const stepRes = context.step();
        expect(stepRes.event).not.toBeNull();
        executedTimestamps.push(context.currentTimestamp);
      }

      // Verify every single step was monotonically non-decreasing
      for (let i = 1; i < executedTimestamps.length; i++) {
        const prev = executedTimestamps[i - 1]!;
        const curr = executedTimestamps[i]!;
        expect(curr).toBeGreaterThanOrEqual(prev);
      }

      expect(executedTimestamps).toEqual([50, 50, 50, 50, 80, 80, 80, 80, 80]);
      expect(context.currentTimestamp).toBe(80);
    });

    it('advances clock to targetTimestamp when all pending events <= targetTimestamp are fully processed', () => {
      // Schedule 3 events at t=25
      context.scheduleAt('EVT_A', 'sys', 25);
      context.scheduleAt('EVT_B', 'sys', 25);
      context.scheduleAt('EVT_C', 'sys', 25);

      // Schedule 1 future event at t=120 (strictly greater than target of 100)
      context.scheduleAt('EVT_FUTURE', 'sys', 120);

      // Advance to 100 with maxEvents=10 (enough to clear all events at t=25)
      const res = context.advanceTimeTo(100, 10);
      expect(res.processedCount).toBe(3);
      // Because next pending event is at 120 (> 100), clock must advance to exactly targetTimestamp 100
      expect(res.reachedTimestamp).toBe(100);
      expect(context.currentTimestamp).toBe(100);
      expect(context.eventQueue.size()).toBe(1);
      expect(context.eventQueue.peekTimestamp()).toBe(120);

      // Next step must execute future event at 120 without invariant violation
      const stepRes = context.step();
      expect(stepRes.event?.timestamp).toBe(120);
      expect(context.currentTimestamp).toBe(120);
    });

    it('single-event micro-stepping (maxEvents=1) through dense clusters preserves monotonicity', () => {
      // Clustered schedule: 3 events at t=10, 3 at t=20, 3 at t=30
      for (let i = 0; i < 3; i++) context.scheduleAt('C10', 'sys', 10);
      for (let i = 0; i < 3; i++) context.scheduleAt('C20', 'sys', 20);
      for (let i = 0; i < 3; i++) context.scheduleAt('C30', 'sys', 30);

      const clockHistory: number[] = [context.currentTimestamp];
      while (!context.eventQueue.isEmpty()) {
        const res = context.advanceTimeTo(50, 1);
        expect(res.processedCount).toBe(1);
        clockHistory.push(context.currentTimestamp);
      }

      // Check strictly non-decreasing clock progression
      for (let i = 1; i < clockHistory.length; i++) {
        expect(clockHistory[i]!).toBeGreaterThanOrEqual(clockHistory[i - 1]!);
      }

      // Queue is empty; one more advanceTimeTo(50) advances to target 50
      context.advanceTimeTo(50, 10);
      expect(context.currentTimestamp).toBe(50);
    });
  });

  /* ========================================================================
     2. ZERO-DELAY CASCADE LOOP GUARDS
     ======================================================================== */

  describe('Challenge 2: Zero-Delay Cascade Loop Detection & Halting', () => {
    it('detects mutual ping-pong 0-delay loop between two agents and throws CascadeLoopDetectedError', () => {
      const cascadeContext = new SwarmSimulationContext({
        seed: 42,
        startVirtualTime: 100,
        maxCascadeDepth: 50,
      });

      // Agent Alpha emits PONG to Beta at delay 0
      const agentAlpha = new AdversarialCascadeAgent('agent_alpha', 'Alpha', 'agent_beta', 'PONG', 0);
      // Agent Beta emits PING to Alpha at delay 0
      const agentBeta = new AdversarialCascadeAgent('agent_beta', 'Beta', 'agent_alpha', 'PING', 0);

      cascadeContext.registerAgent(agentAlpha);
      cascadeContext.registerAgent(agentBeta);

      // Prime the ping-pong loop at virtual timestamp 100
      cascadeContext.scheduleAt('PING', 'agent_alpha', 100);

      // Advance time — must detect infinite ping-pong cascade at t=100 and throw CascadeLoopDetectedError
      let caughtError: CascadeLoopDetectedError | null = null;
      try {
        cascadeContext.advanceTimeTo(500, 10000);
      } catch (err) {
        if (err instanceof CascadeLoopDetectedError) {
          caughtError = err;
        } else {
          throw err;
        }
      }

      expect(caughtError).not.toBeNull();
      expect(caughtError!.name).toBe('CascadeLoopDetectedError');
      expect(caughtError!.details.timestamp).toBe(100);
      expect(caughtError!.details.consecutiveCount).toBeGreaterThan(50);
      expect(['agent_alpha', 'agent_beta']).toContain(caughtError!.details.lastTargetId);
      expect(['PING', 'PONG']).toContain(caughtError!.details.lastEventType);

      // Verify context virtual clock did NOT jump or desync
      expect(cascadeContext.currentTimestamp).toBe(100);

      // Verify re-entrancy flag was cleanly reset (stepping does not throw re-entrancy error)
      expect(() => {
        // Clearing remaining queued cascade events
        cascadeContext.cancelEvents(() => true);
        // Step on empty queue returns null cleanly without re-entrancy crash
        const res = cascadeContext.step();
        expect(res.event).toBeNull();
      }).not.toThrow();
    });

    it('detects 3-agent circular ring cascade (A -> B -> C -> A at dt=0)', () => {
      const ringContext = new SwarmSimulationContext({
        seed: 1234,
        startVirtualTime: 500,
        maxCascadeDepth: 30,
      });

      const agentA = new AdversarialCascadeAgent('agent_a', 'Node A', 'agent_b', 'RING_PASS', 0);
      const agentB = new AdversarialCascadeAgent('agent_b', 'Node B', 'agent_c', 'RING_PASS', 0);
      const agentC = new AdversarialCascadeAgent('agent_c', 'Node C', 'agent_a', 'RING_PASS', 0);

      ringContext.registerAgent(agentA);
      ringContext.registerAgent(agentB);
      ringContext.registerAgent(agentC);

      ringContext.scheduleAt('RING_PASS', 'agent_a', 500);

      expect(() => ringContext.advanceTimeTo(1000, 5000)).toThrow(CascadeLoopDetectedError);
      expect(ringContext.currentTimestamp).toBe(500);
    });

    it('permits high volume of legitimate concurrent events below maxCascadeDepth without false positive', () => {
      // 500 independent events at the exact same virtual tick t=200
      const batchContext = new SwarmSimulationContext({
        seed: 9999,
        startVirtualTime: 0,
        maxCascadeDepth: 1000, // Ceiling set safely above 500
      });

      for (let i = 0; i < 500; i++) {
        batchContext.scheduleAt('CONCURRENT_SHOT', 'sys', 200, { rackIndex: i });
      }

      expect(batchContext.eventQueue.size()).toBe(500);

      // Processing all 500 events must succeed without throwing CascadeLoopDetectedError
      const res = batchContext.advanceTimeTo(200, 600);
      expect(res.processedCount).toBe(500);
      expect(res.reachedTimestamp).toBe(200);
      expect(batchContext.currentTimestamp).toBe(200);
      expect(batchContext.eventQueue.isEmpty()).toBe(true);
    });

    it('resets consecutive zero-delay counter when virtual time moves forward', () => {
      const resetContext = new SwarmSimulationContext({
        seed: 42,
        startVirtualTime: 0,
        maxCascadeDepth: 20,
      });

      // Schedule 15 events at t=10 (close to ceiling of 20, but not exceeding)
      for (let i = 0; i < 15; i++) resetContext.scheduleAt('BURST_1', 'sys', 10);
      // Schedule 15 events at t=20
      for (let i = 0; i < 15; i++) resetContext.scheduleAt('BURST_2', 'sys', 20);

      // Executing all 30 events must succeed because the transition from t=10 to t=20 resets the counter
      expect(() => resetContext.advanceTimeTo(30, 100)).not.toThrow();
      expect(resetContext.currentTimestamp).toBe(30);
      expect(resetContext.metrics.eventsProcessed).toBe(30);
    });
  });

  /* ========================================================================
     3. BOUNDARY AND INVARIANT HARDENING
     ======================================================================== */

  describe('Challenge 3: Boundary Conditions & Negative Invariants', () => {
    it('throws RangeError when targetTimestamp is in the past', () => {
      context.scheduleAt('TICK', 'sys', 100);
      context.advanceTimeTo(100);
      expect(context.currentTimestamp).toBe(100);

      expect(() => context.advanceTimeTo(99)).toThrow(RangeError);
      expect(() => context.scheduleAt('PAST', 'sys', 99)).toThrow(RangeError);
    });

    it('handles maxEvents=0 without advancing clock when events are pending before target', () => {
      context.scheduleAt('PENDING', 'sys', 50);
      const res = context.advanceTimeTo(100, 0);
      expect(res.processedCount).toBe(0);
      // Clock must NOT advance to 100 because pending event exists at t=50
      expect(res.reachedTimestamp).toBe(0);
      expect(context.currentTimestamp).toBe(0);
      expect(context.eventQueue.size()).toBe(1);
    });

    it('handles targetTimestamp === currentTimestamp safely', () => {
      context.scheduleAt('EVT_NOW_1', 'sys', 0);
      context.scheduleAt('EVT_NOW_2', 'sys', 0);

      const res = context.advanceTimeTo(0, 5);
      expect(res.processedCount).toBe(2);
      expect(res.reachedTimestamp).toBe(0);
      expect(context.currentTimestamp).toBe(0);
      expect(context.eventQueue.isEmpty()).toBe(true);
    });

    it('interleaved dynamic event scheduling between stepped chunks preserves monotonicity', () => {
      context.scheduleAt('E1', 'sys', 10);
      context.scheduleAt('E3', 'sys', 30);

      context.advanceTimeTo(10, 5);
      expect(context.currentTimestamp).toBe(10);

      // Dynamically schedule event at t=20 (between current clock 10 and future 30)
      context.scheduleAt('E2', 'sys', 20);

      const res = context.advanceTimeTo(40, 5);
      expect(res.processedCount).toBe(2);
      expect(res.reachedTimestamp).toBe(40);
      expect(context.currentTimestamp).toBe(40);
      expect(context.eventQueue.isEmpty()).toBe(true);
    });
  });
});
