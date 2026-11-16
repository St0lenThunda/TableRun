/**
 * @file snapshotDebugging.test.ts
 * @description Verifies the "debug in the wild" snapshot toolchain: bit-exact rewind/replay,
 * JSON export/import across a brand-new context, timeline ring-buffer behaviour, and codec validation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { SwarmSimulationContext } from '../simulationContext';
import { serializeSnapshot, parseSnapshot, SnapshotFormatError } from '../snapshotCodec';
import { SnapshotTimeline } from '../snapshotTimeline';
import type { AgentStateSnapshot, BaseAgent, SimulationEvent } from '../types';

/**
 * Stateless agent: on each TICK it logs, then schedules the next TICK a PRNG-chosen delay later.
 * Stateless on purpose so determinism depends only on the engine (clock, queue, PRNG), which is what
 * snapshots restore.
 */
class TickAgent implements BaseAgent {
  public readonly id = 'ticker';
  public readonly role = 'PLAYER' as const;
  public readonly name = 'Ticker';
  private readonly log: string[];
  constructor(log: string[]) {
    this.log = log;
  }

  public handleEvent(event: SimulationEvent, ctx: SwarmSimulationContext): SimulationEvent[] {
    const delay = ctx.getPrng('ticker').nextInt(1, 50);
    this.log.push(`${event.timestamp}:${event.id}`);
    const hop = Number((event.payload as { hop?: number }).hop ?? 0) + 1;
    return [{
      id: `tick_${hop}`, timestamp: ctx.currentTimestamp + delay, type: 'TICK' as SimulationEvent['type'],
      targetId: 'ticker', sourceId: 'ticker', payload: { hop },
    }];
  }
  public getStateSnapshot(): AgentStateSnapshot {
    return { id: this.id, role: this.role, name: this.name, attributes: {} };
  }
}

/** Builds a fresh seeded context with the ticker agent and its first event queued. */
function makeSim(log: string[]): SwarmSimulationContext {
  const ctx = new SwarmSimulationContext({ seed: 2024 });
  ctx.registerAgent(new TickAgent(log));
  ctx.scheduleAt('TICK', 'ticker', 10, { hop: 0 });
  return ctx;
}

/** Steps the context `n` times. */
function stepN(ctx: SwarmSimulationContext, n: number): void {
  for (let i = 0; i < n; i++) ctx.step();
}

describe('snapshot rewind & replay', () => {
  it('replays bit-exactly after restoring a mid-run snapshot', () => {
    const log: string[] = [];
    const ctx = makeSim(log);
    stepN(ctx, 20);
    const snap = ctx.createSnapshot();

    stepN(ctx, 30);
    const firstRun = log.slice(20);

    log.length = 0;
    ctx.restoreSnapshot(snap);
    expect(ctx.currentTimestamp).toBe(snap.timestamp);
    stepN(ctx, 30);

    expect(log).toEqual(firstRun);
  });

  it('can restore the same snapshot repeatedly (snapshot is not consumed or mutated)', () => {
    const log: string[] = [];
    const ctx = makeSim(log);
    stepN(ctx, 5);
    const snap = ctx.createSnapshot();
    const runs: string[][] = [];
    for (let i = 0; i < 3; i++) {
      log.length = 0;
      ctx.restoreSnapshot(snap);
      stepN(ctx, 10);
      runs.push([...log]);
    }
    expect(runs[1]).toEqual(runs[0]);
    expect(runs[2]).toEqual(runs[0]);
  });

  it('keeps the virtual clock monotonic after a rewind', () => {
    const ctx = makeSim([]);
    stepN(ctx, 10);
    const snap = ctx.createSnapshot();
    stepN(ctx, 10);
    ctx.restoreSnapshot(snap);
    let last = ctx.currentTimestamp;
    for (let i = 0; i < 10; i++) {
      ctx.step();
      expect(ctx.currentTimestamp).toBeGreaterThanOrEqual(last);
      last = ctx.currentTimestamp;
    }
  });
});

describe('JSON export / import', () => {
  it('reproduces the same future on a brand-new context', () => {
    const logA: string[] = [];
    const a = makeSim(logA);
    stepN(a, 15);
    const text = serializeSnapshot(a.createSnapshot(), 'bug report #1');

    const env = parseSnapshot(text);
    expect(env.label).toBe('bug report #1');

    stepN(a, 25);
    const expected = logA.slice(15);

    const logB: string[] = [];
    const b = makeSim(logB);
    b.restoreSnapshot(env.snapshot);
    stepN(b, 25);
    expect(logB).toEqual(expected);
  });

  it('rejects malformed input with SnapshotFormatError', () => {
    expect(() => parseSnapshot('not json')).toThrow(SnapshotFormatError);
    expect(() => parseSnapshot('{"hello":1}')).toThrow(SnapshotFormatError);
    expect(() => parseSnapshot(JSON.stringify({ format: 'tablerun-swarm-snapshot', envelopeVersion: 99 }))).toThrow(SnapshotFormatError);
    expect(() => parseSnapshot(JSON.stringify({ format: 'tablerun-swarm-snapshot', envelopeVersion: 1, snapshot: { version: 1, timestamp: 'x' } }))).toThrow(SnapshotFormatError);
  });
});

describe('SnapshotTimeline', () => {
  it('captures labeled save points and restores any of them', () => {
    const ctx = makeSim([]);
    const tl = new SnapshotTimeline(ctx);
    stepN(ctx, 3);
    const early = tl.capture('early');
    stepN(ctx, 10);
    tl.capture('late');
    tl.restore(early.id);
    expect(ctx.currentTimestamp).toBe(early.virtualTimestamp);
    expect(tl.list.map((e) => e.label)).toEqual(['early', 'late']);
  });

  it('evicts the oldest entries beyond capacity', () => {
    const ctx = makeSim([]);
    const tl = new SnapshotTimeline(ctx, 3);
    const ids = [1, 2, 3, 4, 5].map((n) => { ctx.step(); return tl.capture(`s${n}`).id; });
    expect(tl.list).toHaveLength(3);
    expect(() => tl.restore(ids[0]!)).toThrow(RangeError);
    expect(() => tl.restore(ids[4]!)).not.toThrow();
  });

  it('rejects invalid capacity', () => {
    expect(() => new SnapshotTimeline(makeSim([]), 0)).toThrow(RangeError);
  });
});
