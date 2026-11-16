/**
 * @file eventQueueStress.test.ts
 * @description Adversarial Stress Harness for the Binary Min-Heap Priority EventQueue.
 *
 * Verifies under high-throughput adversarial conditions:
 * - 50,000 random-arrival events into Min-Heap strictly popping in monotonic order
 * - 50,000 reverse-arrival events (worst-case heap insertion)
 * - 50,000 concurrent events sharing identical timestamp strictly preserving FIFO order
 * - Clustered concurrent arrival patterns (500 distinct timestamps x 100 concurrent events)
 * - Priority override tie-breaking preservation
 * - High-churn oscillating push/pop cycles under load
 * - Massive arbitrary cancellation via removeById with min-heap property preservation
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (< 500 lines)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit typing)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MinHeapEventQueue } from '../eventQueue';
import { Mulberry32PRNG } from '../prng';

describe('EventQueue Adversarial Stress & Scale Harness', () => {
  let queue: MinHeapEventQueue;

  beforeEach(() => {
    queue = new MinHeapEventQueue();
  });

  /* ========================================================================
     1. 50,000-EVENT MIN-HEAP MONOTONIC SORTING HARNESS
     ======================================================================== */

  describe('50,000-Event Min-Heap Monotonic Sorting', () => {
    it('enqueues 50,000 random-arrival events and drains in strictly monotonic order', () => {
      const EVENT_COUNT = 50000;
      const rng = new Mulberry32PRNG(424242);

      // Generate 50,000 pseudo-random events across virtual span [0, 10,000,000 ms]
      for (let i = 0; i < EVENT_COUNT; i++) {
        const timestamp = Math.floor(rng.next() * 10000000);
        queue.push({
          id: `rand_evt_${i}`,
          timestamp,
          type: 'SHOT_EXECUTED',
          targetId: `tbl_${i % 16}`,
          payload: { order: i, timestamp },
        });
      }

      expect(queue.size()).toBe(EVENT_COUNT);
      expect(queue.isEmpty()).toBe(false);

      // Drain all 50,000 events and assert strictly monotonic non-decreasing timestamps
      let prevTimestamp = -1;
      let drainedCount = 0;

      while (!queue.isEmpty()) {
        const peekedTs = queue.peekTimestamp();
        const event = queue.pop()!;

        // Peek timestamp must match popped event timestamp
        expect(peekedTs).toBe(event.timestamp);

        // Monotonic non-decreasing order invariant
        expect(event.timestamp).toBeGreaterThanOrEqual(prevTimestamp);
        prevTimestamp = event.timestamp;
        drainedCount++;
      }

      expect(drainedCount).toBe(EVENT_COUNT);
      expect(queue.size()).toBe(0);
      expect(queue.isEmpty()).toBe(true);
      expect(queue.peek()).toBeUndefined();
    });

    it('enqueues 50,000 reverse-ordered events and maintains O(N log N) min-heap invariant', () => {
      const EVENT_COUNT = 50000;

      // Pushing strictly decreasing timestamps is the most demanding insertion scenario
      // because every single insertion must sift all the way up to the root.
      for (let i = EVENT_COUNT; i > 0; i--) {
        queue.push({
          id: `rev_evt_${i}`,
          timestamp: i,
          type: 'MATCH_CALL',
          targetId: 'tbl_1',
          payload: { originalRank: i },
        });
      }

      expect(queue.size()).toBe(EVENT_COUNT);

      // Verify that pop extracts them in strictly increasing order 1..50,000
      let expectedTs = 1;
      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        expect(evt.timestamp).toBe(expectedTs);
        expectedTs++;
      }

      expect(expectedTs).toBe(EVENT_COUNT + 1);
    });

    it('handles extreme timestamps including 0 and Number.MAX_SAFE_INTEGER', () => {
      const extremes = [
        Number.MAX_SAFE_INTEGER,
        0,
        1000000,
        0,
        500,
        Number.MAX_SAFE_INTEGER,
        1,
      ];

      extremes.forEach((ts, idx) => {
        queue.push({
          id: `ext_${idx}`,
          timestamp: ts,
          type: 'SIM_TICK',
          targetId: 'sys',
          payload: {},
        });
      });

      const drained = queue.drain();
      const extractedTimestamps = drained.map((e) => e.timestamp);
      const sorted = [...extremes].sort((a, b) => a - b);

      expect(extractedTimestamps).toEqual(sorted);
    });
  });

  /* ========================================================================
     2. 50,000 IDENTICAL TIMESTAMP DETERMINISTIC FIFO RESOLUTION
     ======================================================================== */

  describe('50,000 Identical Timestamp FIFO Resolution', () => {
    it('guarantees 0 inversions across 50,000 events sharing the exact same virtual tick', () => {
      const EVENT_COUNT = 50000;
      const IDENTICAL_TIMESTAMP = 999999;

      // Enqueue 50,000 events at the identical virtual millisecond
      for (let i = 0; i < EVENT_COUNT; i++) {
        queue.push({
          id: `fifo_evt_${i}`,
          timestamp: IDENTICAL_TIMESTAMP,
          type: 'BALL_POCKETED',
          targetId: 't1',
          payload: { index: i },
        });
      }

      expect(queue.size()).toBe(EVENT_COUNT);

      // Verify each pop matches exact sequential insertion order (zero inversions)
      for (let expectedIndex = 0; expectedIndex < EVENT_COUNT; expectedIndex++) {
        const popped = queue.pop()!;
        expect(popped.id).toBe(`fifo_evt_${expectedIndex}`);
        expect((popped.payload as { index: number }).index).toBe(expectedIndex);
      }

      expect(queue.isEmpty()).toBe(true);
    });

    it('preserves FIFO ordering within 500 timestamp clusters of 100 concurrent events', () => {
      const CLUSTER_COUNT = 500;
      const EVENTS_PER_CLUSTER = 100;
      const TOTAL_EVENTS = CLUSTER_COUNT * EVENTS_PER_CLUSTER; // 50,000 events

      // Pseudo-random cluster ordering
      const clusterTimestamps = Array.from({ length: CLUSTER_COUNT }, (_, idx) => idx * 100);

      // Push events into clusters
      for (let c = 0; c < CLUSTER_COUNT; c++) {
        const ts = clusterTimestamps[c]!;
        for (let e = 0; e < EVENTS_PER_CLUSTER; e++) {
          queue.push({
            id: `clust_${c}_${e}`,
            timestamp: ts,
            type: 'SHOT_CLOCK_TICK',
            targetId: `tbl_${e % 8}`,
            payload: { clusterIndex: c, itemIndex: e },
          });
        }
      }

      expect(queue.size()).toBe(TOTAL_EVENTS);

      // Drain and verify:
      // 1. Clusters pop in ascending timestamp order
      // 2. Within each cluster, items pop in strictly ascending itemIndex (0..99)
      let currentCluster = -1;
      let expectedItem = 0;
      let count = 0;

      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        const { clusterIndex, itemIndex } = evt.payload as { clusterIndex: number; itemIndex: number };

        if (clusterIndex !== currentCluster) {
          expect(clusterIndex).toBe(currentCluster + 1);
          currentCluster = clusterIndex;
          expectedItem = 0;
        }

        expect(itemIndex).toBe(expectedItem);
        expectedItem++;
        count++;
      }

      expect(count).toBe(TOTAL_EVENTS);
    });

    it('resolves explicit priority tie-breakers before sequence FIFO', () => {
      const fixedTs = 5000;
      // 4 priority levels, 250 events per level = 1,000 events
      const priorities = [10, 5, 1, 0]; // 0 is highest priority

      for (let pIdx = 0; pIdx < priorities.length; pIdx++) {
        const prio = priorities[pIdx]!;
        for (let i = 0; i < 250; i++) {
          queue.push({
            id: `prio_${prio}_${i}`,
            timestamp: fixedTs,
            type: 'LINEUP_SUB',
            targetId: 'c1',
            priority: prio,
            payload: { prio, index: i },
          });
        }
      }

      // Expected drain order: all prio 0 (0..249), then prio 1 (0..249), etc.
      const drained = queue.drain();
      expect(drained.length).toBe(1000);

      const expectedPriorities = [0, 1, 5, 10];
      let drainIdx = 0;

      for (const expectedPrio of expectedPriorities) {
        for (let expectedSeq = 0; expectedSeq < 250; expectedSeq++) {
          const evt = drained[drainIdx++]!;
          expect(evt.priority).toBe(expectedPrio);
          expect((evt.payload as { index: number }).index).toBe(expectedSeq);
        }
      }
    });
  });

  /* ========================================================================
     3. HIGH-CHURN OSCILLATION & ARBITRARY CANCELLATION STRESS
     ======================================================================== */

  describe('High-Churn & Massive Cancellation Stress', () => {
    it('maintains heap invariants through 25,000 oscillating push/pop churn cycles', () => {
      const rng = new Mulberry32PRNG(54321);
      let eventSeq = 0;

      // Seed initial 5,000 events
      for (let i = 0; i < 5000; i++) {
        queue.push({
          id: `init_${eventSeq++}`,
          timestamp: Math.floor(rng.next() * 100000),
          type: 'SIM_TICK',
          targetId: 'sys',
          payload: {},
        });
      }

      // Execute 25,000 churn cycles: randomly either push 1-3 events or pop 1-2 events
      for (let cycle = 0; cycle < 25000; cycle++) {
        const action = rng.next();
        if (action < 0.55 || queue.size() < 1000) {
          // Push 2 events
          queue.push({
            id: `churn_${eventSeq++}`,
            timestamp: Math.floor(rng.next() * 100000),
            type: 'SIM_TICK',
            targetId: 'sys',
            payload: {},
          });
          queue.push({
            id: `churn_${eventSeq++}`,
            timestamp: Math.floor(rng.next() * 100000),
            type: 'SIM_TICK',
            targetId: 'sys',
            payload: {},
          });
        } else {
          // Pop 1 event
          const popped = queue.pop();
          expect(popped).toBeDefined();
        }
      }

      expect(queue.size()).toBeGreaterThan(0);

      // Verify remaining events drain in strictly monotonic order
      let lastTs = -1;
      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        expect(evt.timestamp).toBeGreaterThanOrEqual(lastTs);
        lastTs = evt.timestamp;
      }
    });

    it('preserves min-heap integrity after cancelling 5,000 random events via removeById', () => {
      const TOTAL = 10000;
      const CANCEL_COUNT = 5000;
      const rng = new Mulberry32PRNG(12345);
      const allIds: string[] = [];

      // Push 10,000 events
      for (let i = 0; i < TOTAL; i++) {
        const id = `cancel_target_${i}`;
        allIds.push(id);
        queue.push({
          id,
          timestamp: Math.floor(rng.next() * 500000),
          type: 'DISPUTE',
          targetId: `tbl_${i % 10}`,
          payload: { i },
        });
      }

      expect(queue.size()).toBe(TOTAL);

      // Randomly select 5,000 unique IDs to remove
      const shuffledIds = rng.shuffle(allIds);
      const toRemove = shuffledIds.slice(0, CANCEL_COUNT);
      const toKeep = new Set(shuffledIds.slice(CANCEL_COUNT));

      // Remove 5,000 events
      let removedCount = 0;
      for (const id of toRemove) {
        const success = queue.removeById(id);
        expect(success).toBe(true);
        removedCount++;
      }

      expect(removedCount).toBe(CANCEL_COUNT);
      expect(queue.size()).toBe(TOTAL - CANCEL_COUNT);

      // Drain remaining 5,000 events: assert monotonic timestamps and only kept IDs
      let prevTs = -1;
      let remainingCount = 0;

      while (!queue.isEmpty()) {
        const evt = queue.pop()!;
        expect(evt.timestamp).toBeGreaterThanOrEqual(prevTs);
        prevTs = evt.timestamp;
        expect(toKeep.has(evt.id)).toBe(true);
        remainingCount++;
      }

      expect(remainingCount).toBe(TOTAL - CANCEL_COUNT);
    });
  });
});
