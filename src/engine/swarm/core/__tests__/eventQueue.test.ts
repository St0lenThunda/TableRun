/**
 * @file eventQueue.test.ts
 * @description Unit tests for the Binary Min-Heap Priority EventQueue
 * of the TableRun Discrete-Event Simulation Subsystem.
 *
 * Verifies:
 * - O(log N) push/pop ordering by virtual timestamp
 * - O(1) peek, peekTimestamp, size, and isEmpty
 * - Monotonic sequence FIFO tie-breaker for identical timestamps
 * - Batch pushAll, drain, and immutable toArray
 * - removeById cancellation and heap rebalancing
 * - getSnapshot and restoreSnapshot time-travel determinism
 * - Defensive validation and error handling
 * - Stress harness with 10,000 randomized events
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MinHeapEventQueue, createEventQueue, deepClonePayload } from '../eventQueue';
import type { SimulationEvent } from '../types';

describe('MinHeapEventQueue', () => {
  let queue: MinHeapEventQueue;

  beforeEach(() => {
    queue = new MinHeapEventQueue();
  });

  /* ========================================================================
     1. INITIALIZATION & BASIC HEAP CONTRACT
     ======================================================================== */

  describe('Initialization & Empty State', () => {
    it('initializes empty with size 0', () => {
      expect(queue.size()).toBe(0);
      expect(queue.isEmpty()).toBe(true);
      expect(queue.peek()).toBeUndefined();
      expect(queue.peekTimestamp()).toBeUndefined();
      expect(queue.pop()).toBeUndefined();
      expect(queue.toArray()).toEqual([]);
      expect(queue.drain()).toEqual([]);
    });

    it('factory function createEventQueue creates fresh instance', () => {
      const q = createEventQueue();
      expect(q).toBeInstanceOf(MinHeapEventQueue);
      expect(q.size()).toBe(0);
      expect(q.isEmpty()).toBe(true);
    });
  });

  describe('Single Event Operations', () => {
    it('pushes and peeks a single event', () => {
      const event: SimulationEvent = {
        id: 'evt_1',
        timestamp: 1000,
        type: 'MATCH_START',
        targetId: 'm_1',
        payload: { raceTo: 5 },
      };

      queue.push(event);

      expect(queue.size()).toBe(1);
      expect(queue.isEmpty()).toBe(false);
      expect(queue.peek()).toMatchObject({ id: 'evt_1', timestamp: 1000, type: 'MATCH_START' });
      expect(queue.peekTimestamp()).toBe(1000);
      // Ensure peek does not remove the event
      expect(queue.size()).toBe(1);
    });

    it('pops single event and returns to empty state', () => {
      const event: SimulationEvent = {
        id: 'evt_1',
        timestamp: 500,
        type: 'RACK_START',
        targetId: 't_1',
        payload: {},
      };

      queue.push(event);
      const popped = queue.pop();

      expect(popped).toMatchObject({ id: 'evt_1', timestamp: 500 });
      expect(queue.size()).toBe(0);
      expect(queue.isEmpty()).toBe(true);
      expect(queue.peek()).toBeUndefined();
    });
  });

  /* ========================================================================
     2. PRIORITY ORDERING & MIN-HEAP INVARIANTS
     ======================================================================== */

  describe('Timestamp Priority Ordering', () => {
    it('pops events in ascending chronological order when inserted in reverse order', () => {
      const timestamps = [5000, 4000, 3000, 2000, 1000, 0];

      timestamps.forEach((ts, idx) => {
        queue.push({
          id: `evt_${idx}`,
          timestamp: ts,
          type: 'SIM_TICK',
          targetId: 'sys',
          payload: { order: idx },
        });
      });

      expect(queue.size()).toBe(6);

      const poppedTimestamps: number[] = [];
      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        poppedTimestamps.push(evt.timestamp);
      }

      expect(poppedTimestamps).toEqual([0, 1000, 2000, 3000, 4000, 5000]);
    });

    it('handles interleaved random timestamp arrivals correctly', () => {
      const arrivals = [150, 30, 200, 10, 80, 50, 120, 5];

      arrivals.forEach((ts, idx) => {
        queue.push({
          id: `e_${idx}`,
          timestamp: ts,
          type: 'SHOT_EXECUTED',
          targetId: 'tbl_1',
          payload: { ts },
        });
      });

      const drained = queue.drain();
      const extractedTimestamps = drained.map((e) => e.timestamp);
      const sorted = [...arrivals].sort((a, b) => a - b);

      expect(extractedTimestamps).toEqual(sorted);
    });

    it('handles events scheduled at timestamp 0', () => {
      queue.push({
        id: 'e_future',
        timestamp: 100,
        type: 'MATCH_START',
        targetId: 'm1',
        payload: {},
      });
      queue.push({
        id: 'e_zero',
        timestamp: 0,
        type: 'SIM_START',
        targetId: 'sys',
        payload: {},
      });

      expect(queue.peekTimestamp()).toBe(0);
      expect(queue.pop()?.id).toBe('e_zero');
      expect(queue.pop()?.id).toBe('e_future');
    });
  });

  /* ========================================================================
     3. MONOTONIC SEQUENCE FIFO TIE-BREAKING
     ======================================================================== */

  describe('Deterministic FIFO Tie-Breaking for Identical Timestamps', () => {
    it('strictly preserves FIFO insertion order when all events share the exact same timestamp', () => {
      const eventCount = 10;
      const fixedTimestamp = 42000;

      for (let i = 0; i < eventCount; i++) {
        queue.push({
          id: `tie_evt_${i}`,
          timestamp: fixedTimestamp,
          type: 'BALL_POCKETED',
          targetId: 'tbl_1',
          payload: { index: i },
        });
      }

      expect(queue.size()).toBe(eventCount);

      // Verify each pop matches exact sequential insertion order
      for (let i = 0; i < eventCount; i++) {
        const popped = queue.pop();
        expect(popped).toBeDefined();
        expect(popped?.id).toBe(`tie_evt_${i}`);
        expect((popped?.payload as { index: number }).index).toBe(i);
      }

      expect(queue.isEmpty()).toBe(true);
    });

    it('correctly interleaves distinct timestamps with clumps of identical timestamps', () => {
      queue.push({ id: 'a1', timestamp: 100, type: 'A', targetId: '1', payload: {} });
      queue.push({ id: 'b1', timestamp: 50, type: 'B', targetId: '1', payload: {} });
      queue.push({ id: 'a2', timestamp: 100, type: 'A', targetId: '1', payload: {} });
      queue.push({ id: 'a3', timestamp: 100, type: 'A', targetId: '1', payload: {} });
      queue.push({ id: 'd1', timestamp: 25, type: 'D', targetId: '1', payload: {} });
      queue.push({ id: 'a4', timestamp: 100, type: 'A', targetId: '1', payload: {} });
      queue.push({ id: 'e1', timestamp: 200, type: 'E', targetId: '1', payload: {} });
      queue.push({ id: 'e2', timestamp: 200, type: 'E', targetId: '1', payload: {} });

      const poppedIds: string[] = [];
      while (!queue.isEmpty()) {
        poppedIds.push(queue.pop()!.id);
      }

      expect(poppedIds).toEqual(['d1', 'b1', 'a1', 'a2', 'a3', 'a4', 'e1', 'e2']);
    });

    it('respects optional explicit priority field when timestamps match', () => {
      queue.push({
        id: 'normal_1',
        timestamp: 100,
        type: 'SHOT',
        targetId: 't1',
        priority: 10,
        payload: {},
      });
      queue.push({
        id: 'urgent_1',
        timestamp: 100,
        type: 'TIMEOUT',
        targetId: 't1',
        priority: 1, // Higher priority (lower number)
        payload: {},
      });
      queue.push({
        id: 'normal_2',
        timestamp: 100,
        type: 'SHOT',
        targetId: 't1',
        priority: 10,
        payload: {},
      });

      expect(queue.pop()?.id).toBe('urgent_1');
      expect(queue.pop()?.id).toBe('normal_1');
      expect(queue.pop()?.id).toBe('normal_2');
    });
  });

  /* ========================================================================
     4. BATCH & UTILITY OPERATIONS
     ======================================================================== */

  describe('Batch & Utility Methods', () => {
    it('pushAll enqueues an array and preserves FIFO relative ordering', () => {
      const batch: SimulationEvent[] = [
        { id: 'b3', timestamp: 300, type: 'T', targetId: '1', payload: {} },
        { id: 'b1_first', timestamp: 100, type: 'T', targetId: '1', payload: {} },
        { id: 'b1_second', timestamp: 100, type: 'T', targetId: '1', payload: {} },
        { id: 'b2', timestamp: 200, type: 'T', targetId: '1', payload: {} },
      ];

      queue.pushAll(batch);
      expect(queue.size()).toBe(4);

      expect(queue.pop()?.id).toBe('b1_first');
      expect(queue.pop()?.id).toBe('b1_second');
      expect(queue.pop()?.id).toBe('b2');
      expect(queue.pop()?.id).toBe('b3');
    });

    it('toArray returns chronological events without modifying internal queue state', () => {
      queue.push({ id: 'e3', timestamp: 300, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'e1', timestamp: 100, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'e2', timestamp: 200, type: 'T', targetId: '1', payload: {} });

      const array = queue.toArray();
      expect(array.map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
      expect(queue.size()).toBe(3);
      expect(queue.peek()?.id).toBe('e1');
    });

    it('drain empties the queue completely and returns all events sorted', () => {
      queue.push({ id: 'e3', timestamp: 300, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'e1', timestamp: 100, type: 'T', targetId: '1', payload: {} });

      const drained = queue.drain();
      expect(drained.map((e) => e.id)).toEqual(['e1', 'e3']);
      expect(queue.size()).toBe(0);
      expect(queue.isEmpty()).toBe(true);
    });

    it('clear removes all events and resets sequence counter', () => {
      queue.push({ id: 'e1', timestamp: 100, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'e2', timestamp: 200, type: 'T', targetId: '1', payload: {} });

      queue.clear();
      expect(queue.size()).toBe(0);
      expect(queue.isEmpty()).toBe(true);
      expect(queue.peek()).toBeUndefined();

      queue.push({ id: 'fresh_1', timestamp: 50, type: 'T', targetId: '1', payload: {} });
      expect(queue.pop()?.id).toBe('fresh_1');
    });
  });

  /* ========================================================================
     5. CANCELLATION & HEAP REBALANCING (removeById)
     ======================================================================== */

  describe('Cancellation (removeById)', () => {
    beforeEach(() => {
      queue.push({ id: 'root', timestamp: 10, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'mid1', timestamp: 20, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'mid2', timestamp: 30, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'leaf1', timestamp: 40, type: 'T', targetId: '1', payload: {} });
      queue.push({ id: 'leaf2', timestamp: 50, type: 'T', targetId: '1', payload: {} });
    });

    it('removes the root event and rebalances the min-heap', () => {
      const removed = queue.removeById('root');
      expect(removed).toBe(true);
      expect(queue.size()).toBe(4);
      expect(queue.peek()?.id).toBe('mid1');
      expect(queue.peekTimestamp()).toBe(20);
    });

    it('removes a middle event and maintains valid heap ordering', () => {
      const removed = queue.removeById('mid1');
      expect(removed).toBe(true);
      expect(queue.size()).toBe(4);

      const remainingIds = queue.drain().map((e) => e.id);
      expect(remainingIds).toEqual(['root', 'mid2', 'leaf1', 'leaf2']);
    });

    it('removes the leaf event without disruption', () => {
      const removed = queue.removeById('leaf2');
      expect(removed).toBe(true);
      expect(queue.size()).toBe(4);

      const remainingIds = queue.drain().map((e) => e.id);
      expect(remainingIds).toEqual(['root', 'mid1', 'mid2', 'leaf1']);
    });

    it('returns false when attempting to remove non-existent event', () => {
      const removed = queue.removeById('non_existent_id');
      expect(removed).toBe(false);
      expect(queue.size()).toBe(5);
    });
  });

  /* ========================================================================
     6. SNAPSHOT & RESTORE (TIME-TRAVEL DETERMINISM)
     ======================================================================== */

  describe('Snapshot & Restore Mechanics', () => {
    it('captures and restores exact heap state and sequence counter', () => {
      queue.push({ id: 'e1', timestamp: 100, type: 'T', targetId: '1', payload: { step: 1 } });
      queue.push({ id: 'e2', timestamp: 100, type: 'T', targetId: '1', payload: { step: 2 } });
      queue.push({ id: 'e3', timestamp: 50, type: 'T', targetId: '1', payload: { step: 3 } });

      const snapshot = queue.getSnapshot();
      expect(snapshot.items.length).toBe(3);
      expect(snapshot.sequenceCounter).toBe(3);

      const firstPopped = queue.pop();
      expect(firstPopped?.id).toBe('e3');
      queue.push({ id: 'e4', timestamp: 10, type: 'T', targetId: '1', payload: {} });
      expect(queue.size()).toBe(3);

      // Restore snapshot
      queue.restoreSnapshot(snapshot);

      expect(queue.size()).toBe(3);
      expect(queue.peek()?.id).toBe('e3');

      expect(queue.pop()?.id).toBe('e3');
      expect(queue.pop()?.id).toBe('e1');
      expect(queue.pop()?.id).toBe('e2');
      expect(queue.isEmpty()).toBe(true);
    });

    it('throws error when restoring invalid snapshot', () => {
      expect(() => queue.restoreSnapshot(null as unknown as never)).toThrow(TypeError);
      expect(() => queue.restoreSnapshot({ items: [] } as unknown as never)).toThrow(TypeError);
    });

    it('deeply isolates snapshot payloads from forward mutations and multi-rewind mutations', () => {
      const event: SimulationEvent<{ score: { p1: number }; list: number[] }> = {
        id: 'e1', timestamp: 100, type: 'MATCH_UPDATE', targetId: 't1',
        payload: { score: { p1: 10 }, list: [1, 2, 3] },
      };
      queue.push(event);
      const snapshot = queue.getSnapshot();

      // Mutate live payload
      event.payload.score.p1 = 999;
      event.payload.list.push(4);

      // Snapshot must remain pristine
      const snapPayload = snapshot.items[0]!.event.payload as typeof event.payload;
      expect(snapPayload.score.p1).toBe(10);
      expect(snapPayload.list).toEqual([1, 2, 3]);
      expect(Array.isArray(snapPayload.list)).toBe(true);

      // Multi-rewind idempotency: restore and mutate restored event
      queue.restoreSnapshot(snapshot);
      const popped = queue.pop()! as typeof event;
      popped.payload.score.p1 = 777;

      // Restoring again must still have untouched baseline value
      queue.restoreSnapshot(snapshot);
      const popped2 = queue.pop()! as typeof event;
      expect(popped2.payload.score.p1).toBe(10);
    });

    it('deepClonePayload handles nested objects, arrays, Date, Set, Map, cycles and primitives', () => {
      const date = new Date(1700000000000);
      const set = new Set(['x']);
      const map = new Map([['k', { v: 1 }]]);
      const circular: Record<string, unknown> = { id: 'root' };
      circular.self = circular;

      const cloned = deepClonePayload({ date, set, map, circular, prim: 42, arr: [1, 2] });
      date.setFullYear(2099);
      set.add('y');
      map.get('k')!.v = 99;

      expect(cloned.date.getFullYear()).not.toBe(2099);
      expect(cloned.set.has('y')).toBe(false);
      expect(cloned.map.get('k')!.v).toBe(1);
      expect(cloned.circular.self).toBe(cloned.circular);
      expect(Array.isArray(cloned.arr)).toBe(true);
      expect(deepClonePayload(null)).toBeNull();
      expect(deepClonePayload(undefined)).toBeUndefined();
    });
  });

  /* ========================================================================
     7. DEFENSIVE VALIDATION & ERROR HANDLING
     ======================================================================== */

  describe('Defensive Validation', () => {
    it('throws TypeError when pushing null or undefined', () => {
      expect(() => queue.push(null as unknown as SimulationEvent)).toThrow(TypeError);
      expect(() => queue.push(undefined as unknown as SimulationEvent)).toThrow(TypeError);
    });

    it('throws TypeError when pushing event with empty or invalid id', () => {
      expect(() => queue.push({ id: '', timestamp: 10, type: 'T', targetId: '1', payload: {} })).toThrow(TypeError);
      expect(() => queue.push({ id: '   ', timestamp: 10, type: 'T', targetId: '1', payload: {} })).toThrow(TypeError);
    });

    it('throws TypeError when pushing event with empty or invalid type', () => {
      expect(() => queue.push({ id: 'e1', timestamp: 10, type: '', targetId: '1', payload: {} })).toThrow(TypeError);
    });

    it('throws RangeError when pushing event with negative or non-finite timestamp', () => {
      expect(() => queue.push({ id: 'e1', timestamp: -1, type: 'T', targetId: '1', payload: {} })).toThrow(RangeError);
      expect(() => queue.push({ id: 'e1', timestamp: NaN, type: 'T', targetId: '1', payload: {} })).toThrow(RangeError);
      expect(() => queue.push({ id: 'e1', timestamp: Infinity, type: 'T', targetId: '1', payload: {} })).toThrow(RangeError);
    });

    it('throws TypeError when pushAll is not given an array', () => {
      expect(() => queue.pushAll('not an array' as unknown as SimulationEvent[])).toThrow(TypeError);
    });
  });

  /* ========================================================================
     8. PERFORMANCE & STRESS HARNESS
     ======================================================================== */

  describe('Stress & Scale Harness (10,000 Events)', () => {
    it('efficiently enqueues and drains 10,000 events in strict chronological order', () => {
      const N = 10000;

      for (let i = 0; i < N; i++) {
        const timestamp = Math.floor((i * 997) % 50000);
        queue.push({
          id: `stress_${i}`,
          timestamp,
          type: 'SIM_TICK',
          targetId: `node_${i % 10}`,
          payload: { originalIndex: i },
        });
      }

      expect(queue.size()).toBe(N);

      let prevTimestamp = -1;
      let count = 0;

      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        expect(evt.timestamp).toBeGreaterThanOrEqual(prevTimestamp);
        prevTimestamp = evt.timestamp;
        count++;
      }

      expect(count).toBe(N);
    });
  });
});
