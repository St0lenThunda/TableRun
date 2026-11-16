/**
 * @file stepRunner.test.ts
 * @description Unit tests for StepRunner discrete event debugger and time travel.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { StepRunner } from '../stepRunner';
import { createTestSimulationContext, enqueueStaggeredEvents } from './testHarness';

describe('StepRunner Debugger Suite', () => {
  let ctx: ReturnType<typeof createTestSimulationContext>;

  beforeEach(() => {
    ctx = createTestSimulationContext(42);
  });

  describe('Single Step Forward (stepForward)', () => {
    it('executes exactly one discrete event and advances clock', () => {
      enqueueStaggeredEvents(ctx, 3, 100); // 100, 200, 300
      const runner = new StepRunner({ context: ctx });

      expect(ctx.eventQueue.size()).toBe(3);
      expect(ctx.currentTimestamp).toBe(0);

      const res1 = runner.stepForward();
      expect(res1.event?.timestamp).toBe(100);
      expect(res1.currentTimestamp).toBe(100);
      expect(res1.queueSize).toBe(2);
      expect(runner.getLastExecutedEvent()?.id).toBe(res1.event?.id);

      const res2 = runner.stepForward();
      expect(res2.event?.timestamp).toBe(200);
      expect(res2.currentTimestamp).toBe(200);
      expect(res2.queueSize).toBe(1);
    });

    it('returns null event without throwing when queue is empty', () => {
      const runner = new StepRunner({ context: ctx });
      const res = runner.stepForward();

      expect(res.event).toBeNull();
      expect(res.queueSize).toBe(0);
      expect(res.spawnedEvents).toEqual([]);
    });
  });

  describe('Multi-Step Progression (stepN)', () => {
    it('executes up to N events and returns batch result', () => {
      enqueueStaggeredEvents(ctx, 5, 50); // 50, 100, 150, 200, 250
      const runner = new StepRunner({ context: ctx });

      const res = runner.stepN(3);
      expect(res.executedCount).toBe(3);
      expect(res.requestedCount).toBe(3);
      expect(res.events.length).toBe(3);
      expect(res.queueEmpty).toBe(false);
      expect(res.currentTimestamp).toBe(150);
      expect(ctx.eventQueue.size()).toBe(2);
    });

    it('handles count greater than queue size gracefully without throwing', () => {
      enqueueStaggeredEvents(ctx, 2, 50);
      const runner = new StepRunner({ context: ctx });

      const res = runner.stepN(10);
      expect(res.executedCount).toBe(2);
      expect(res.requestedCount).toBe(10);
      expect(res.queueEmpty).toBe(true);
      expect(ctx.eventQueue.size()).toBe(0);
    });

    it('returns empty result when count is <= 0', () => {
      enqueueStaggeredEvents(ctx, 3, 50);
      const runner = new StepRunner({ context: ctx });

      const resZero = runner.stepN(0);
      expect(resZero.executedCount).toBe(0);
      expect(resZero.events).toEqual([]);

      const resNegative = runner.stepN(-5);
      expect(resNegative.executedCount).toBe(0);
    });
  });

  describe('Time-Scrubbing Forward (jumpToTimestamp)', () => {
    it('advances simulation forward executing events up to target timestamp', () => {
      enqueueStaggeredEvents(ctx, 5, 100); // 100, 200, 300, 400, 500
      const runner = new StepRunner({ context: ctx });

      const jumpRes = runner.jumpToTimestamp(250);
      expect(jumpRes.processedCount).toBe(2); // 100 and 200 processed
      expect(jumpRes.reachedTimestamp).toBe(250); // Clock advanced to 250
      expect(ctx.eventQueue.peekTimestamp()).toBe(300); // 300 remains pending
    });

    it('throws RangeError when attempting to jump backward', () => {
      enqueueStaggeredEvents(ctx, 3, 100);
      const runner = new StepRunner({ context: ctx });

      runner.jumpToTimestamp(200);
      expect(() => runner.jumpToTimestamp(100)).toThrow(RangeError);
    });
  });

  describe('Snapshot History Rewind & Time Travel', () => {
    it('rewinds to a previous snapshot restoring exact state and pending events', () => {
      enqueueStaggeredEvents(ctx, 5, 100);
      const runner = new StepRunner({ context: ctx });

      // Step 2 events (100, 200)
      runner.stepN(2);
      const snap2 = runner.timeline.capture('save_at_200');

      // Step remaining events (300, 400, 500)
      runner.stepN(3);
      expect(ctx.currentTimestamp).toBe(500);
      expect(ctx.eventQueue.size()).toBe(0);

      // Rewind to save_at_200
      const restored = runner.rewindTo(snap2.id);
      expect(restored.id).toBe(snap2.id);
      expect(ctx.currentTimestamp).toBe(200);
      expect(ctx.eventQueue.size()).toBe(3);

      // Stepping forward produces 300, 400, 500 again
      const nextStep = runner.stepForward();
      expect(nextStep.event?.timestamp).toBe(300);
    });

    it('rewinds using rewindToTimestamp to latest save point <= timestamp', () => {
      enqueueStaggeredEvents(ctx, 5, 100);
      const runner = new StepRunner({ context: ctx });

      runner.stepForward(); // 100
      runner.timeline.capture('snap_100');
      runner.stepForward(); // 200
      runner.timeline.capture('snap_200');
      runner.stepForward(); // 300

      const entry = runner.rewindToTimestamp(150);
      expect(entry.label).toBe('snap_100');
      expect(ctx.currentTimestamp).toBe(100);
    });

    it('throws RangeError when rewindToTimestamp has no eligible snapshot', () => {
      const runner = new StepRunner({ context: ctx });
      runner.timeline.clear(); // Clear initial baseline
      expect(() => runner.rewindToTimestamp(50)).toThrow(RangeError);
    });
  });

  describe('Breakpoint Management & Evaluation', () => {
    it('halts execution on event type breakpoint', () => {
      ctx.scheduleAt('MATCH_START', 'tbl-1', 100);
      ctx.scheduleAt('RACK_START', 'tbl-1', 200);
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', 300);
      ctx.scheduleAt('MATCH_COMPLETED', 'tbl-1', 400);

      const runner = new StepRunner({ context: ctx });
      const bpId = runner.addBreakpoint({
        label: 'Break on Rack Completed',
        enabled: true,
        eventTypes: ['RACK_COMPLETED'],
      });

      const res = runner.stepN(10);
      expect(res.executedCount).toBe(3); // 100, 200, 300
      expect(res.hitBreakpoint?.id).toBe(bpId);
      expect(res.hitBreakpoint?.hitCount).toBe(1);
      expect(ctx.currentTimestamp).toBe(300);
      expect(ctx.eventQueue.size()).toBe(1); // 400 not yet executed
    });

    it('halts execution on target entity ID breakpoint', () => {
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 100);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-1', 200);
      ctx.scheduleAt('SHOT_CLOCK_TICK', 'tbl-2', 300); // Target tbl-2

      const runner = new StepRunner({ context: ctx });
      const bpId = runner.addBreakpoint({
        enabled: true,
        targetEntityId: 'tbl-2',
      });

      const res = runner.stepN(10);
      expect(res.executedCount).toBe(3);
      expect(res.hitBreakpoint?.id).toBe(bpId);
      expect(res.hitBreakpoint?.targetEntityId).toBe('tbl-2');
    });

    it('halts execution on custom predicate breakpoint', () => {
      ctx.scheduleAt('FEE_ASSESSED', 'p1', 100, { amount: 25 });
      ctx.scheduleAt('FEE_ASSESSED', 'p1', 200, { amount: 50 });
      ctx.scheduleAt('FEE_ASSESSED', 'p1', 300, { amount: 150 }); // Large fee

      const runner = new StepRunner({ context: ctx });
      const bpId = runner.addBreakpoint({
        enabled: true,
        predicate: (evt) => {
          const payload = evt.payload as { amount?: number };
          return (payload.amount ?? 0) > 100;
        },
      });

      const res = runner.stepN(10);
      expect(res.executedCount).toBe(3);
      expect(res.hitBreakpoint?.id).toBe(bpId);
    });

    it('supports enabling, disabling, removing and clearing breakpoints', () => {
      const runner = new StepRunner({ context: ctx });
      const bpId = runner.addBreakpoint({ enabled: true, eventTypes: ['MATCH_COMPLETED'] });

      expect(runner.getBreakpoints().length).toBe(1);

      runner.enableBreakpoint(bpId, false);
      expect(runner.getBreakpoints()[0]?.enabled).toBe(false);

      runner.enableBreakpoint(bpId, true);
      expect(runner.getBreakpoints()[0]?.enabled).toBe(true);

      expect(runner.removeBreakpoint(bpId)).toBe(true);
      expect(runner.getBreakpoints().length).toBe(0);

      runner.addBreakpoint({ enabled: true });
      runner.addBreakpoint({ enabled: false });
      expect(runner.getBreakpoints().length).toBe(2);

      runner.clearBreakpoints();
      expect(runner.getBreakpoints().length).toBe(0);
    });
  });

  describe('Automatic Periodic Snapshot Capture', () => {
    it('captures snapshots automatically every N executed events', () => {
      enqueueStaggeredEvents(ctx, 6, 100);
      const runner = new StepRunner({
        context: ctx,
        autoSnapshotIntervalEvents: 2,
      });

      // Initially 1 entry (initial_baseline)
      expect(runner.timeline.list.length).toBe(1);

      runner.stepForward(); // 1
      expect(runner.timeline.list.length).toBe(1);

      runner.stepForward(); // 2 -> triggers auto-snapshot
      expect(runner.timeline.list.length).toBe(2);

      runner.stepForward(); // 3
      runner.stepForward(); // 4 -> triggers auto-snapshot
      expect(runner.timeline.list.length).toBe(3);
    });
  });
});
