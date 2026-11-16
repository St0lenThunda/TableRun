/**
 * @file snapshotTimeline.ts
 * @description Bounded, labeled history of simulation snapshots ("save points") for a context.
 *
 * WHY THIS EXISTS: Debugging a swarm run usually means "go back to just before it went wrong,
 * and try again". A single saved snapshot is too coarse; an unbounded list leaks memory in a
 * long league-night soak. This ring-buffer keeps the most recent N save points, each labeled,
 * and can restore any of them into a context. Pure TypeScript — no Vue, no Dexie.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationContextSnapshot } from './types';

/** Minimal slice of `SwarmSimulationContext` the timeline needs (keeps it easy to fake in tests). */
export interface SnapshotCapable {
  createSnapshot(metadata?: Record<string, unknown>): SimulationContextSnapshot;
  restoreSnapshot(snapshot: SimulationContextSnapshot): void;
}

/** One save point in the timeline. */
export interface TimelineEntry {
  /** Stable id unique within this timeline (monotonic counter, not wall-clock). */
  readonly id: number;
  /** Human label, e.g. "auto" or "before dispute". */
  readonly label: string;
  /** Virtual simulation time at capture. */
  readonly virtualTimestamp: number;
  /** The captured snapshot. */
  readonly snapshot: SimulationContextSnapshot;
}

/** Default number of save points retained (balances debugging depth vs. memory). */
export const DEFAULT_TIMELINE_CAPACITY = 25;

/**
 * Ring-buffer of snapshots with capture/restore helpers.
 */
export class SnapshotTimeline {
  private entries: TimelineEntry[] = [];
  private nextId = 1;
  private readonly ctx: SnapshotCapable;
  private readonly capacity: number;

  /**
   * @param ctx - Context to capture from and restore into.
   * @param capacity - Max save points kept; oldest are evicted first. Must be >= 1.
   */
  constructor(ctx: SnapshotCapable, capacity: number = DEFAULT_TIMELINE_CAPACITY) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`[SnapshotTimeline] capacity must be an integer >= 1. Received: ${capacity}`);
    }
    this.ctx = ctx;
    this.capacity = capacity;
  }

  /** Read-only view of save points, oldest first. */
  public get list(): readonly TimelineEntry[] {
    return this.entries;
  }

  /**
   * Captures the context's current state as a new save point.
   * @param label - Description shown in debug UIs.
   * @returns The new entry.
   */
  public capture(label: string = 'manual'): TimelineEntry {
    const snapshot = this.ctx.createSnapshot({ label });
    const entry: TimelineEntry = { id: this.nextId++, label, virtualTimestamp: snapshot.timestamp, snapshot };
    this.entries.push(entry);
    // Evict oldest entries beyond capacity so long soak runs cannot grow without bound.
    while (this.entries.length > this.capacity) this.entries.shift();
    return entry;
  }

  /**
   * Restores a save point into the context. Later save points are kept, so you can
   * rewind, tweak, and still jump forward again.
   * @param id - Entry id from {@link list}.
   * @throws {RangeError} If the id was evicted or never existed.
   */
  public restore(id: number): TimelineEntry {
    const entry = this.entries.find((e) => e.id === id);
    if (!entry) throw new RangeError(`[SnapshotTimeline] No save point with id ${id} (evicted or unknown).`);
    this.ctx.restoreSnapshot(entry.snapshot);
    return entry;
  }

  /** Removes all save points. */
  public clear(): void {
    this.entries = [];
  }
}
