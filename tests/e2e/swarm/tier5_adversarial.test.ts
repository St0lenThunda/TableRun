/**
 * @file tier5_adversarial.test.ts
 * @description Tier 5 — Adversarial Hardening Suite for the TableRun Swarm Simulation Engine.
 *
 * Unlike Tiers 1-4 (which run against reference harness implementations), this tier targets the
 * REAL engine in `src/engine/swarm/core` and proves it holds up under hostile input.
 *
 * Verified invariants:
 * - Out-of-order event injection is always executed in non-decreasing virtual time with FIFO ties.
 * - Malformed events (null, empty id/type, NaN/negative/infinite timestamps) are rejected atomically.
 * - Invalid state transitions (past scheduling, backward time travel, bad snapshots,
 *   re-entrant step, duplicate registration, zero-delay cascades) throw and never corrupt state.
 * - Long runs do not leak: queue drains, history is bounded, listeners unsubscribe cleanly.
 * - Bit-exact deterministic replay: same seed => identical event log; snapshot/restore and
 *   serialize/parse round-trips replay identically; different seeds diverge.
 *
 * Mocked Dependencies: none (pure in-memory engine).
 */

import { describe, it, expect } from 'vitest';
import {
  SwarmSimulationContext,
  MinHeapEventQueue,
  CascadeLoopDetectedError,
  serializeSnapshot,
  parseSnapshot,
} from '../../../src/engine/swarm/core';
import type { BaseAgent, SimulationEvent } from '../../../src/engine/swarm/core';

/** Builds a minimal valid event for queue-level tests. */
function evt(id: string, timestamp: number, type = 'SIM_TICK', targetId = 'none'): SimulationEvent {
  return { id, timestamp, type, targetId, payload: {} } as SimulationEvent;
}

/** Builds a minimal agent whose handler is supplied by the test. */
function makeAgent(
  id: string,
  handler: (event: SimulationEvent) => SimulationEvent[],
): BaseAgent {
  return {
    id,
    role: 'PLAYER',
    name: id,
    handleEvent: (event: SimulationEvent) => handler(event),
    getStateSnapshot: () => ({ id, role: 'PLAYER', name: id, status: 'ACTIVE', attributes: {} }),
  } as unknown as BaseAgent;
}

/**
 * Builds a self-perpetuating "shot chain" world: the agent re-schedules itself with a
 * PRNG-driven delay until `limit` events have executed. Used for replay and leak tests.
 */
function buildChainWorld(seed: number, limit: number) {
  const ctx = new SwarmSimulationContext({ seed });
  let executed = 0;
  const agent = makeAgent('chain', (event) => {
    executed++;
    // Derive the chain position from the event itself (not closure state) so that
    // snapshot restores replay identically.
    const n = ((event.payload as { n?: number }).n ?? 0) + 1;
    if (n >= limit) return [];
    const delay = ctx.getPrng('chain-delay').nextInt(1, 500);
    return [
      {
        id: `chain-${n}-${ctx.getPrng('chain-id').nextInt(0, 1_000_000)}`,
        timestamp: event.timestamp + delay,
        type: 'SHOT',
        targetId: 'chain',
        payload: { n },
      } as SimulationEvent,
    ];
  });
  ctx.registerAgent(agent);
  ctx.scheduleEvent(evt('chain-start', 1, 'SHOT', 'chain'));
  return { ctx, getExecuted: () => executed };
}

/** Runs the context to completion and returns the ordered `id@timestamp` execution log. */
function runToLog(ctx: SwarmSimulationContext, maxEvents = 200_000): string[] {
  const log: string[] = [];
  let guard = 0;
  while (!ctx.eventQueue.isEmpty() && guard++ < maxEvents) {
    const res = ctx.step();
    if (res.event) log.push(`${res.event.id}@${res.event.timestamp}`);
  }
  return log;
}

describe('Tier 5: Adversarial Hardening — Swarm Simulation Engine', () => {
  // ==========================================================================
  // 5.1 OUT-OF-ORDER EVENT INJECTION
  // ==========================================================================
  describe('Out-of-order DES event injection', () => {
    it('5.1 executes 2,000 randomly ordered events in non-decreasing virtual time', () => {
      const ctx = new SwarmSimulationContext({ seed: 0xdecaf });
      const rng = ctx.getPrng('inject');
      for (let i = 0; i < 2000; i++) {
        ctx.scheduleEvent(evt(`e-${i}`, rng.nextInt(0, 100_000)));
      }
      const timestamps: number[] = [];
      while (!ctx.eventQueue.isEmpty()) {
        const res = ctx.step();
        timestamps.push(res.event!.timestamp);
      }
      expect(timestamps).toHaveLength(2000);
      for (let i = 1; i < timestamps.length; i++) {
        expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i - 1]);
      }
    });

    it('5.2 breaks timestamp ties with strict FIFO insertion order', () => {
      const queue = new MinHeapEventQueue();
      for (let i = 0; i < 50; i++) queue.push(evt(`tie-${i}`, 777));
      const order: string[] = [];
      while (!queue.isEmpty()) order.push(queue.pop()!.id);
      expect(order).toEqual(Array.from({ length: 50 }, (_, i) => `tie-${i}`));
    });

    it('5.3 interleaves late-arriving earlier events ahead of already-queued later events', () => {
      const queue = new MinHeapEventQueue();
      queue.push(evt('late', 1000));
      queue.push(evt('mid', 500));
      queue.push(evt('early', 10));
      queue.push(evt('earliest', 1));
      expect(queue.pop()!.id).toBe('earliest');
      queue.push(evt('injected-between', 5));
      expect(queue.pop()!.id).toBe('injected-between');
      expect(queue.pop()!.id).toBe('early');
      expect(queue.pop()!.id).toBe('mid');
      expect(queue.pop()!.id).toBe('late');
      expect(queue.pop()).toBeUndefined();
    });
  });

  // ==========================================================================
  // 5.4 MALFORMED EVENTS & INVALID STATE TRANSITIONS
  // ==========================================================================
  describe('Invalid events and illegal state transitions', () => {
    it('5.4 rejects malformed events atomically without mutating the queue', () => {
      const queue = new MinHeapEventQueue();
      queue.push(evt('ok', 10));

      expect(() => queue.push(null as unknown as SimulationEvent)).toThrow(TypeError);
      expect(() => queue.push(evt('', 5))).toThrow(TypeError);
      expect(() => queue.push({ ...evt('x', 5), type: '' })).toThrow(TypeError);
      expect(() => queue.push(evt('nan', Number.NaN))).toThrow(RangeError);
      expect(() => queue.push(evt('neg', -1))).toThrow(RangeError);
      expect(() => queue.push(evt('inf', Number.POSITIVE_INFINITY))).toThrow(RangeError);
      expect(() => queue.pushAll('nope' as unknown as SimulationEvent[])).toThrow(TypeError);

      expect(queue.size()).toBe(1);
      expect(queue.pop()!.id).toBe('ok');
    });

    it('5.5 refuses to schedule into the past and to advance the clock backward', () => {
      const ctx = new SwarmSimulationContext({ seed: 1, startVirtualTime: 1000 });
      expect(() => ctx.scheduleEvent(evt('past', 999))).toThrow(RangeError);
      ctx.scheduleEvent(evt('now', 1000));
      ctx.step();
      expect(() => ctx.advanceTimeTo(500)).toThrow(RangeError);
      expect(ctx.currentTimestamp).toBe(1000);
    });

    it('5.6 rejects invalid snapshots and leaves world state untouched', () => {
      const ctx = new SwarmSimulationContext({ seed: 2 });
      ctx.scheduleEvent(evt('pending', 50));
      const before = ctx.eventQueue.size();

      expect(() => ctx.restoreSnapshot(null as never)).toThrow(TypeError);
      expect(() => ctx.restoreSnapshot({ version: 99, eventQueue: {} } as never)).toThrow(TypeError);
      expect(() => ctx.restoreSnapshot({ version: 1 } as never)).toThrow(TypeError);
      expect(ctx.eventQueue.size()).toBe(before);
      expect(ctx.currentTimestamp).toBe(0);
    });

    it('5.7 blocks re-entrant step() and recovers for subsequent legal steps', () => {
      const ctx = new SwarmSimulationContext({ seed: 3 });
      ctx.registerAgent(
        makeAgent('reentrant', () => {
          ctx.step();
          return [];
        }),
      );
      ctx.scheduleEvent(evt('boom', 10, 'SHOT', 'reentrant'));
      ctx.scheduleEvent(evt('after', 20, 'SIM_TICK', 'none'));
      ctx.scheduleEvent(evt('guard-victim', 15, 'SIM_TICK', 'none'));

      expect(() => ctx.step()).toThrow(/Re-entrant/);
      // The failed step popped 'boom'; the guard must have been released so the sim can continue.
      const next = ctx.step();
      expect(next.event?.id).toBe('guard-victim');
    });

    it('5.8 throws CascadeLoopDetectedError on runaway zero-delay cascades', () => {
      const ctx = new SwarmSimulationContext({ seed: 4, maxCascadeDepth: 50 });
      let n = 0;
      ctx.registerAgent(
        makeAgent('looper', (event) => [
          { id: `loop-${++n}`, timestamp: event.timestamp, type: 'SHOT', targetId: 'looper', payload: {} } as SimulationEvent,
        ]),
      );
      ctx.scheduleEvent(evt('loop-0', 5, 'SHOT', 'looper'));
      expect(() => runToLog(ctx, 10_000)).toThrow(CascadeLoopDetectedError);
      expect(n).toBeLessThan(100);
    });

    it('5.9 rejects duplicate agent registration and invalid agents', () => {
      const ctx = new SwarmSimulationContext({ seed: 5 });
      ctx.registerAgent(makeAgent('dup', () => []));
      expect(() => ctx.registerAgent(makeAgent('dup', () => []))).toThrow(/already registered/);
      expect(() => ctx.registerAgent(null as unknown as BaseAgent)).toThrow(TypeError);
      expect(ctx.unregisterAgent('dup')).toBe(true);
      expect(ctx.unregisterAgent('dup')).toBe(false);
    });

    it('5.10 ignores events addressed to unknown targets without crashing', () => {
      const ctx = new SwarmSimulationContext({ seed: 6 });
      ctx.scheduleEvent(evt('orphan', 10, 'SHOT', 'ghost-entity'));
      const res = ctx.step();
      expect(res.event?.id).toBe('orphan');
      expect(res.spawnedEvents).toHaveLength(0);
      expect(ctx.step().event).toBeNull();
    });
  });

  // ==========================================================================
  // 5.11 MEMORY & LEAK CHECKS
  // ==========================================================================
  describe('Memory leak and resource lifecycle checks', () => {
    it('5.11 drains a 20,000-event chain with a bounded history buffer and empty queue', () => {
      const { ctx, getExecuted } = buildChainWorld(0x5eed, 20_000);
      const log = runToLog(ctx);
      expect(log.length).toBe(20_000);
      expect(getExecuted()).toBe(20_000);
      expect(ctx.eventQueue.isEmpty()).toBe(true);
      expect(ctx.getRecentHistory(10_000).length).toBeLessThanOrEqual(500);
    });

    it('5.12 stops delivering events to unsubscribed listeners', () => {
      const { ctx } = buildChainWorld(7, 100);
      let delivered = 0;
      const unsubscribe = ctx.subscribe(() => {
        delivered++;
      });
      for (let i = 0; i < 10; i++) ctx.step();
      expect(delivered).toBe(10);
      unsubscribe();
      for (let i = 0; i < 10; i++) ctx.step();
      expect(delivered).toBe(10);
    });

    it('5.13 cancelEvents removes matching events and keeps the heap valid', () => {
      const ctx = new SwarmSimulationContext({ seed: 8 });
      for (let i = 0; i < 100; i++) ctx.scheduleEvent(evt(`c-${i}`, i + 1, i % 2 ? 'SHOT' : 'MATCH'));
      const cancelled = ctx.cancelEvents((e) => e.type === 'SHOT');
      expect(cancelled).toBe(50);
      expect(ctx.eventQueue.size()).toBe(50);
      let last = 0;
      while (!ctx.eventQueue.isEmpty()) {
        const e = ctx.step().event!;
        expect(e.type).toBe('MATCH');
        expect(e.timestamp).toBeGreaterThanOrEqual(last);
        last = e.timestamp;
      }
    });

    it('5.14 queue clear/drain/removeById leave a consistent empty state', () => {
      const queue = new MinHeapEventQueue();
      for (let i = 0; i < 10; i++) queue.push(evt(`q-${i}`, 10 - i));
      expect(queue.removeById('q-3')).toBe(true);
      expect(queue.removeById('missing')).toBe(false);
      expect(queue.size()).toBe(9);
      const drained = queue.drain();
      expect(drained).toHaveLength(9);
      expect(queue.isEmpty()).toBe(true);
      queue.push(evt('again', 1));
      queue.clear();
      expect(queue.size()).toBe(0);
      expect(queue.peek()).toBeUndefined();
    });
  });

  // ==========================================================================
  // 5.15 BIT-EXACT DETERMINISTIC REPLAY
  // ==========================================================================
  describe('Bit-exact deterministic replay', () => {
    it('5.15 same seed produces an identical 2,000-event log; different seeds diverge', () => {
      const a = runToLog(buildChainWorld(0xabc123, 2000).ctx);
      const b = runToLog(buildChainWorld(0xabc123, 2000).ctx);
      const c = runToLog(buildChainWorld(0xabc124, 2000).ctx);
      expect(a).toEqual(b);
      expect(a).not.toEqual(c);
    });

    it('5.16 restoring a mid-run snapshot replays the remaining timeline bit-exactly', () => {
      const { ctx } = buildChainWorld(0xfeed, 1500);
      for (let i = 0; i < 400; i++) ctx.step();
      const snapshot = ctx.createSnapshot({ label: 'mid-run' });

      const firstTail = runToLog(ctx);
      expect(firstTail.length).toBeGreaterThan(0);

      ctx.restoreSnapshot(snapshot);
      expect(ctx.currentTimestamp).toBe(snapshot.timestamp);
      const secondTail = runToLog(ctx);
      expect(secondTail).toEqual(firstTail);
    });

    it('5.17 serialize/parse snapshot round-trip preserves the exact replay timeline', () => {
      const { ctx } = buildChainWorld(0xc0ffee, 800);
      for (let i = 0; i < 150; i++) ctx.step();
      const snapshot = ctx.createSnapshot();
      const text = serializeSnapshot(snapshot, 'adversarial-roundtrip');

      const baseline = runToLog(ctx);

      const envelope = parseSnapshot(text);
      ctx.restoreSnapshot(envelope.snapshot);
      const replay = runToLog(ctx);
      expect(replay).toEqual(baseline);
    });

    it('5.18 rejects corrupted snapshot text instead of restoring garbage', () => {
      expect(() => parseSnapshot('{not json')).toThrow();
      expect(() => parseSnapshot(JSON.stringify({ format: 'wrong', version: 1 }))).toThrow();
    });
  });
});
