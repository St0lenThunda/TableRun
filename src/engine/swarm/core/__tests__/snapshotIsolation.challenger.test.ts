/**
 * @file snapshotIsolation.challenger.test.ts
 * @description Empirical Challenger 2 Stress Test Suite:
 * Adversarial Snapshot Deep Isolation & PRNG Stream Pruning.
 *
 * Tests:
 * 1. Deep payload cloning mutation resistance (nested arrays, objects, maps, sets, dates).
 * 2. Multi-stage rewind and repeat restore immunity.
 * 3. Fallback cloner resilience under structuredClone-incompatible payloads (functions, cycles).
 * 4. Snapshot schema validation guards.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MinHeapEventQueue, deepClonePayload } from '../eventQueue';
import type { SimulationEvent, EventQueueSnapshot } from '../types';

describe('Challenger 2: EventQueue Snapshot Deep Isolation Harness', () => {
  let queue: MinHeapEventQueue;

  beforeEach(() => {
    queue = new MinHeapEventQueue();
  });

  describe('Deep Isolation of Complex Payloads (Dispatch Requirement 1)', () => {
    it('guarantees 100% pristine snapshot data after in-place nested object & array mutations', () => {
      // Dispatch specified structure: { score: [1, 2], meta: { deeper: { key: 'original' } } }
      const originalPayload = {
        score: [1, 2],
        meta: {
          deeper: {
            key: 'original',
          },
        },
      };

      const event: SimulationEvent = {
        id: 'evt-complex-1',
        type: 'MATCH_SCORE_UPDATE',
        targetId: 'match-1',
        timestamp: 1000,
        payload: originalPayload,
      };

      queue.push(event);

      // 1. Capture snapshot
      const snapshot = queue.getSnapshot();

      // 2. Pop event from queue and mutate ALL nested values in place
      const popped = queue.pop();
      expect(popped).toBeDefined();

      const poppedPayload = popped!.payload as typeof originalPayload;
      poppedPayload.score.push(999);
      poppedPayload.score[0] = -100;
      poppedPayload.meta.deeper.key = 'MUTATED_IN_PLACE';

      // Also mutate the original variable outside the queue
      originalPayload.score.push(888);
      originalPayload.meta.deeper.key = 'MUTATED_EXTERNAL';

      // Verify the snapshot object itself is completely unaffected
      const snapItem = snapshot.items[0]!.event.payload as typeof originalPayload;
      expect(snapItem.score).toEqual([1, 2]);
      expect(snapItem.meta.deeper.key).toBe('original');

      // 3. Restore snapshot into the queue
      queue.restoreSnapshot(snapshot);

      // Verify restored queue content
      expect(queue.size()).toBe(1);
      const restoredEvent = queue.peek()!;
      expect(restoredEvent.id).toBe('evt-complex-1');

      const restoredPayload = restoredEvent.payload as typeof originalPayload;
      expect(restoredPayload.score).toEqual([1, 2]);
      expect(restoredPayload.meta.deeper.key).toBe('original');

      // 4. Mutate restored event after pop
      const poppedAgain = queue.pop()!;
      (poppedAgain.payload as typeof originalPayload).score.push(777);
      (poppedAgain.payload as typeof originalPayload).meta.deeper.key = 'SECOND_MUTATION';

      // 5. Restore snapshot AGAIN to prove repeatability (no snapshot poisoning)
      queue.restoreSnapshot(snapshot);
      const secondRestored = queue.peek()!;
      const secondPayload = secondRestored.payload as typeof originalPayload;
      expect(secondPayload.score).toEqual([1, 2]);
      expect(secondPayload.meta.deeper.key).toBe('original');
    });

    it('isolates deep Date, Map, and Set objects within event payloads', () => {
      const originalDate = new Date('2026-11-06T20:00:00.000Z');
      const originalMap = new Map<string, { count: number }>([
        ['teamA', { count: 10 }],
        ['teamB', { count: 20 }],
      ]);
      const originalSet = new Set(['venue-1', 'venue-2']);

      const event: SimulationEvent = {
        id: 'evt-collections',
        type: 'VENUE_STATE_CHANGE',
        targetId: 'venue-1',
        timestamp: 500,
        payload: {
          scheduledAt: originalDate,
          teamStats: originalMap,
          activeVenues: originalSet,
        },
      };

      queue.push(event);
      const snapshot = queue.getSnapshot();

      // Mutate popped payload collections
      const popped = queue.pop()!;
      const payload = popped.payload as {
        scheduledAt: Date;
        teamStats: Map<string, { count: number }>;
        activeVenues: Set<string>;
      };

      payload.scheduledAt.setFullYear(1999);
      payload.teamStats.get('teamA')!.count = 9999;
      payload.teamStats.set('teamC', { count: 30 });
      payload.activeVenues.add('venue-999');
      payload.activeVenues.delete('venue-1');

      // Restore snapshot
      queue.restoreSnapshot(snapshot);

      const restored = queue.pop()!;
      const restoredPayload = restored.payload as {
        scheduledAt: Date;
        teamStats: Map<string, { count: number }>;
        activeVenues: Set<string>;
      };

      // Verify date is pristine
      expect(restoredPayload.scheduledAt.toISOString()).toBe('2026-11-06T20:00:00.000Z');

      // Verify Map is pristine
      expect(restoredPayload.teamStats.size).toBe(2);
      expect(restoredPayload.teamStats.get('teamA')).toEqual({ count: 10 });
      expect(restoredPayload.teamStats.has('teamC')).toBe(false);

      // Verify Set is pristine
      expect(restoredPayload.activeVenues.size).toBe(2);
      expect(restoredPayload.activeVenues.has('venue-1')).toBe(true);
      expect(restoredPayload.activeVenues.has('venue-999')).toBe(false);
    });

    it('isolates multi-dimensional arrays without type coercion into numeric objects', () => {
      const multiDim = [
        [1, 2, [3, 4]],
        [{ id: 'nested', tags: ['a', 'b', 'c'] }],
      ];

      queue.push({
        id: 'evt-multidim',
        type: 'SHOT_EXECUTION',
        targetId: 'table-1',
        timestamp: 250,
        payload: { matrix: multiDim },
      });

      const snapshot = queue.getSnapshot();
      queue.pop();
      queue.restoreSnapshot(snapshot);

      const restored = queue.peek()!;
      const restoredMatrix = (restored.payload as { matrix: unknown[] }).matrix;

      expect(Array.isArray(restoredMatrix)).toBe(true);
      expect(Array.isArray((restoredMatrix as unknown[][])[0])).toBe(true);
      expect(Array.isArray((restoredMatrix as unknown[][][])[0]![2])).toBe(true);
      expect((restoredMatrix as unknown[][][])[0]![2]).toEqual([3, 4]);
    });
  });

  describe('Adversarial Payload Edge Cases (Fallback & Circular References)', () => {
    it('safely clones payloads with cyclic references without crashing or stack overflowing', () => {
      const cyclicObj: Record<string, unknown> = {
        name: 'cyclic-root',
        child: { depth: 1 },
      };
      cyclicObj.self = cyclicObj;
      (cyclicObj.child as Record<string, unknown>).parent = cyclicObj;

      const cloned = deepClonePayload(cyclicObj);

      expect(cloned).not.toBe(cyclicObj);
      expect(cloned.name).toBe('cyclic-root');
      expect(cloned.self).toBe(cloned);
      expect((cloned.child as Record<string, unknown>).parent).toBe(cloned);
    });

    it('falls back to recursive cloning when structuredClone throws on non-serializable objects (functions)', () => {
      const nonSerializable = {
        label: 'action-button',
        action: () => 'EXECUTE',
        nested: {
          config: { enabled: true, count: 5 },
        },
      };

      const cloned = deepClonePayload(nonSerializable);

      expect(cloned).not.toBe(nonSerializable);
      expect(cloned.nested).not.toBe(nonSerializable.nested);
      expect(cloned.nested.config).toEqual({ enabled: true, count: 5 });
      expect(typeof cloned.action).toBe('function');
      expect(cloned.action()).toBe('EXECUTE');
    });

    it('handles primitive, null, and undefined edge cases', () => {
      expect(deepClonePayload(null)).toBeNull();
      expect(deepClonePayload(undefined)).toBeUndefined();
      expect(deepClonePayload(42)).toBe(42);
      expect(deepClonePayload('string')).toBe('string');
      expect(deepClonePayload(true)).toBe(true);
    });
  });

  describe('Snapshot Schema Validation & Rejection Guards', () => {
    it('throws TypeError on null or non-object snapshots', () => {
      expect(() => queue.restoreSnapshot(null as unknown as EventQueueSnapshot)).toThrow(TypeError);
      expect(() => queue.restoreSnapshot(undefined as unknown as EventQueueSnapshot)).toThrow(TypeError);
      expect(() => queue.restoreSnapshot('invalid' as unknown as EventQueueSnapshot)).toThrow(TypeError);
    });

    it('throws TypeError if snapshot.items is not an array', () => {
      expect(() =>
        queue.restoreSnapshot({ items: 'not-an-array', sequenceCounter: 10 } as unknown as EventQueueSnapshot)
      ).toThrow(TypeError);
    });

    it('throws TypeError if snapshot.sequenceCounter is not a number', () => {
      expect(() =>
        queue.restoreSnapshot({ items: [], sequenceCounter: 'NaN' } as unknown as EventQueueSnapshot)
      ).toThrow(TypeError);
    });
  });

  describe('Multi-Snapshot Interleaved Rewind Stress', () => {
    it('correctly rewinds across multiple chronologically distinct checkpoints', () => {
      // Checkpoint 1: 10 events
      for (let i = 0; i < 10; i++) {
        queue.push({
          id: `evt-${i}`,
          type: 'GENERIC',
          targetId: 'sys',
          timestamp: 100 + i * 10,
          payload: { step: i, data: [i] },
        });
      }
      const snap1 = queue.getSnapshot();
      expect(queue.size()).toBe(10);

      // Checkpoint 2: Add 10 more events
      for (let i = 10; i < 20; i++) {
        queue.push({
          id: `evt-${i}`,
          type: 'GENERIC',
          targetId: 'sys',
          timestamp: 100 + i * 10,
          payload: { step: i, data: [i] },
        });
      }
      const snap2 = queue.getSnapshot();
      expect(queue.size()).toBe(20);

      // Drain and mutate completely
      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        (evt.payload as { data: number[] }).data.push(999);
      }
      expect(queue.isEmpty()).toBe(true);

      // Restore to Snap 1
      queue.restoreSnapshot(snap1);
      expect(queue.size()).toBe(10);
      expect((queue.peek()!.payload as { data: number[] }).data).toEqual([0]);

      // Restore to Snap 2
      queue.restoreSnapshot(snap2);
      expect(queue.size()).toBe(20);
      expect((queue.peek()!.payload as { data: number[] }).data).toEqual([0]);
    });
  });
});
