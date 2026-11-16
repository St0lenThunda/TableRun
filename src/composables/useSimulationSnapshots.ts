import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import {
  SnapshotTimeline,
  serializeSnapshot,
  parseSnapshot,
  SnapshotFormatError,
  type SnapshotCapable,
  type TimelineEntry,
} from '../engine/swarm/core';

/**
 * @file useSimulationSnapshots.ts
 * @description Pattern: Composable Hook acting as the reactive bridge (like a Pinia store) between the
 * pure `SnapshotTimeline` engine and presentational Vue components. Components never touch the engine
 * directly; they bind to `entries` / `lastError` and call these actions.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

/** Public surface returned by {@link useSimulationSnapshots}. */
export interface SimulationSnapshotsApi {
  /** Save points, oldest first (reactive). */
  entries: ComputedRef<readonly TimelineEntry[]>;
  /** Last user-facing error message, or null (reactive). */
  lastError: ShallowRef<string | null>;
  /** Captures a labeled save point. */
  capture: (label?: string) => void;
  /** Restores a save point by id; sets `lastError` if it no longer exists. */
  restore: (id: number) => void;
  /** Serializes a save point to JSON text (for download/clipboard). Returns null on failure. */
  exportEntry: (id: number) => string | null;
  /** Parses JSON text and restores it into the context. Returns true on success. */
  importText: (text: string) => boolean;
  /** Removes all save points. */
  clear: () => void;
}

/**
 * Wraps a snapshot-capable simulation context with reactive save-point management.
 *
 * @param ctx - The simulation context (e.g. `SwarmSimulationContext`).
 * @param capacity - Max retained save points (default handled by the timeline).
 * @returns Reactive state and actions for a debug panel.
 */
export function useSimulationSnapshots(ctx: SnapshotCapable, capacity?: number): SimulationSnapshotsApi {
  const timeline = new SnapshotTimeline(ctx, capacity);
  // The timeline mutates internally, so we bump a shallow copy to notify Vue (shallowRef avoids deep proxying big snapshots).
  const list = shallowRef<readonly TimelineEntry[]>([]);
  const lastError = shallowRef<string | null>(null);

  /** Publishes the timeline's current entries to reactive state. */
  const publish = (): void => {
    list.value = [...timeline.list];
  };

  /** Runs an action, converting thrown errors into `lastError` instead of crashing the UI. */
  const guard = <T>(fn: () => T, fallback: T): T => {
    try {
      lastError.value = null;
      return fn();
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : 'Unknown snapshot error.';
      return fallback;
    }
  };

  return {
    entries: computed(() => list.value),
    lastError,
    capture: (label) => guard(() => { timeline.capture(label); publish(); }, undefined),
    restore: (id) => guard(() => { timeline.restore(id); }, undefined),
    exportEntry: (id) => guard(() => {
      const entry = timeline.list.find((e) => e.id === id);
      if (!entry) throw new RangeError('That save point no longer exists.');
      return serializeSnapshot(entry.snapshot, entry.label);
    }, null),
    importText: (text) => guard(() => {
      try {
        ctx.restoreSnapshot(parseSnapshot(text).snapshot);
      } catch (err) {
        if (err instanceof SnapshotFormatError) throw err;
        throw new Error(`Snapshot could not be restored: ${err instanceof Error ? err.message : String(err)}`);
      }
      return true;
    }, false),
    clear: () => { timeline.clear(); publish(); },
  };
}
