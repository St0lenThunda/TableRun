/**
 * @file champsSyncEngine.ts
 * @description Pure engine functions for Champ's 8-Ball League remote synchronization.
 * Handles timestamp normalization, monotonic revision comparisons, and staleness evaluation.
 *
 * Invariants:
 * 1. Pure TypeScript (zero Vue or Pinia dependencies).
 * 2. Deterministic, side-effect-free evaluation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { ChampMatchSheet } from '../types';

/**
 * Normalizes an updatedAt value (number epoch ms, ISO string, or Date) to numerical epoch ms.
 * Returns 0 if missing, null, or invalid.
 *
 * @param ts - Raw timestamp representation
 * @returns number - Normalized epoch milliseconds (0 if absent or invalid)
 */
export function normalizeSheetTimestamp(ts?: number | string | Date | null): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return isFinite(ts) && ts > 0 ? ts : 0;
  if (ts instanceof Date) {
    const t = ts.getTime();
    return isNaN(t) || t <= 0 ? 0 : t;
  }
  if (typeof ts === 'string') {
    const parsed = new Date(ts).getTime();
    return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  }
  return 0;
}

/**
 * Determines whether an incoming remote sheet is stale relative to a local sheet.
 *
 * Evaluation Rules:
 * 1. If both sheets possess valid timestamps (> 0):
 *    - remoteTime < localTime => STALE (true, drop remote packet)
 *    - remoteTime > localTime => NOT STALE (false, accept remote packet)
 * 2. If local sheet has a timestamp (> 0) and remote has NONE (0) => STALE (true)
 * 3. If local has no timestamp (0) and remote HAS one (> 0) => NOT STALE (false)
 * 4. If timestamps are tied (or both absent):
 *    - If local revision > remote revision => STALE (true)
 *    - Otherwise => NOT STALE (false)
 *
 * @param localSheet - Current locally stored or cached match sheet
 * @param remoteSheet - Incoming remote match sheet broadcast
 * @returns boolean - True if the incoming remote sheet is stale and should be dropped
 */
export function isRemoteSheetStale(
  localSheet?: ChampMatchSheet | null,
  remoteSheet?: ChampMatchSheet | null,
): boolean {
  if (!localSheet || !remoteSheet) return false;

  const localTime = normalizeSheetTimestamp(localSheet.updatedAt);
  const remoteTime = normalizeSheetTimestamp(remoteSheet.updatedAt);

  if (localTime > 0 && remoteTime > 0) {
    if (remoteTime < localTime) return true;
    if (remoteTime > localTime) return false;
  } else if (localTime > 0 && remoteTime === 0) {
    return true; // Local has committed changes; remote payload is un-timestamped
  } else if (localTime === 0 && remoteTime > 0) {
    return false; // Local is default un-mutated sheet; remote has valid edits
  }

  // Revision-based tie-breaker
  const localRev = typeof localSheet.revision === 'number' ? localSheet.revision : 0;
  const remoteRev = typeof remoteSheet.revision === 'number' ? remoteSheet.revision : 0;
  if (localRev > 0 && remoteRev > 0 && remoteRev < localRev) {
    return true;
  }

  return false;
}

/**
 * Computes a strictly monotonic side timestamp that advances past any existing
 * side timestamp even when another device's clock is ahead or edits occur within
 * the same millisecond.
 *
 * @param currentTs - Existing homeSideUpdatedAt or awaySideUpdatedAt value
 * @returns number - Strictly greater epoch timestamp
 */
export function nextSideTimestamp(currentTs?: number): number {
  return Math.max(Date.now(), (currentTs || 0) + 1);
}

/**
 * Stamps homeSideUpdatedAt and/or awaySideUpdatedAt monotonically on a sheet.
 *
 * @param sheet - Target match sheet to stamp in-place
 * @param side - 'home', 'away', or 'both'
 */
export function stampSideTimestamp(
  sheet: ChampMatchSheet,
  side: 'home' | 'away' | 'both',
): void {
  if (side === 'home' || side === 'both') {
    sheet.homeSideUpdatedAt = nextSideTimestamp(sheet.homeSideUpdatedAt);
  }
  if (side === 'away' || side === 'both') {
    sheet.awaySideUpdatedAt = nextSideTimestamp(sheet.awaySideUpdatedAt);
  }
}
