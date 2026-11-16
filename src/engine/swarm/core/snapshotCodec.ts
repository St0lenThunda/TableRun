/**
 * @file snapshotCodec.ts
 * @description Pure serialization layer for Swarm Simulation snapshots.
 *
 * WHY THIS EXISTS: A snapshot is only useful for "debugging in the wild" if it can leave the
 * machine it was captured on — attached to a bug report, pasted into a chat, or loaded on a
 * developer laptop. This codec wraps a `SimulationContextSnapshot` in a small, versioned,
 * self-describing JSON envelope and validates it on the way back in, so a corrupted or
 * hand-edited file fails loudly instead of silently desyncing a simulation.
 *
 * CAVEAT: JSON cannot represent `Map`, `Set`, `Date`, `undefined` or functions. Event payloads
 * and agent data in exported snapshots must therefore be JSON-safe. (In-memory snapshots taken
 * with `createSnapshot()` are deep-cloned and have no such restriction.)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationContextSnapshot } from './types';

/** Magic string identifying a TableRun swarm snapshot envelope. */
export const SNAPSHOT_FORMAT = 'tablerun-swarm-snapshot';

/** Envelope schema version; bump if the envelope (not the snapshot) shape changes. */
export const SNAPSHOT_ENVELOPE_VERSION = 1;

/** Self-describing wrapper placed around a snapshot when it is exported. */
export interface SnapshotEnvelope {
  /** Always `SNAPSHOT_FORMAT`; lets us reject unrelated JSON early. */
  format: typeof SNAPSHOT_FORMAT;
  /** Envelope schema version. */
  envelopeVersion: number;
  /** ISO wall-clock time of export (informational only, never used by the engine). */
  exportedAt: string;
  /** Optional human label, e.g. "before dispute on table 3". */
  label?: string;
  /** The snapshot itself. */
  snapshot: SimulationContextSnapshot;
}

/** Thrown when an imported snapshot string is malformed or not a snapshot at all. */
export class SnapshotFormatError extends Error {
  constructor(message: string) {
    super(`[SnapshotCodec] ${message}`);
    this.name = 'SnapshotFormatError';
    Object.setPrototypeOf(this, SnapshotFormatError.prototype);
  }
}

/**
 * Serializes a snapshot to a JSON string suitable for download or clipboard.
 *
 * @param snapshot - Snapshot from `SwarmSimulationContext.createSnapshot()`.
 * @param label - Optional human-readable description stored in the envelope.
 * @returns Pretty-printed JSON string (2-space indent so it diffs well in bug reports).
 */
export function serializeSnapshot(snapshot: SimulationContextSnapshot, label?: string): string {
  const envelope: SnapshotEnvelope = {
    format: SNAPSHOT_FORMAT,
    envelopeVersion: SNAPSHOT_ENVELOPE_VERSION,
    exportedAt: new Date().toISOString(),
    ...(label ? { label } : {}),
    snapshot,
  };
  return JSON.stringify(envelope, null, 2);
}

/** Narrowing helper: true when `v` is a non-null, non-array object. */
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Parses and validates a string produced by {@link serializeSnapshot}.
 *
 * Validation is structural (right fields, right primitive types); it intentionally does not
 * re-derive engine invariants — `restoreSnapshot()` performs its own checks.
 *
 * @param text - Raw JSON text.
 * @returns The validated envelope (use `.snapshot` to restore).
 * @throws {SnapshotFormatError} If the text is not valid JSON or fails structural validation.
 */
export function parseSnapshot(text: string): SnapshotEnvelope {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotFormatError('Input is not valid JSON.');
  }
  if (!isRecord(raw) || raw.format !== SNAPSHOT_FORMAT) {
    throw new SnapshotFormatError('Input is not a TableRun swarm snapshot.');
  }
  if (raw.envelopeVersion !== SNAPSHOT_ENVELOPE_VERSION) {
    throw new SnapshotFormatError(`Unsupported envelope version: ${String(raw.envelopeVersion)}.`);
  }
  const snap = raw.snapshot;
  if (!isRecord(snap) || snap.version !== 1) {
    throw new SnapshotFormatError('Missing or unsupported snapshot payload version.');
  }
  if (typeof snap.timestamp !== 'number' || !Number.isFinite(snap.timestamp)) {
    throw new SnapshotFormatError('Snapshot timestamp must be a finite number.');
  }
  if (typeof snap.sequence !== 'number' || typeof snap.rootPrngState !== 'number') {
    throw new SnapshotFormatError('Snapshot is missing sequence or PRNG state.');
  }
  if (!isRecord(snap.eventQueue) && !Array.isArray(snap.eventQueue)) {
    throw new SnapshotFormatError('Snapshot is missing its event queue.');
  }
  if (!isRecord(snap.metrics)) {
    throw new SnapshotFormatError('Snapshot is missing metrics.');
  }
  return raw as unknown as SnapshotEnvelope;
}
