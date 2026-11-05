/**
 * @file champsSyncEngine.test.ts
 * @description Comprehensive unit test suite for Champ's 8-Ball League remote sync engine.
 * Verifies timestamp normalization, staleness detection, and monotonic revision tie-breaking.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { normalizeSheetTimestamp, isRemoteSheetStale } from '../champsSyncEngine';
import type { ChampMatchSheet } from '../../types';

describe('champsSyncEngine', () => {
  describe('normalizeSheetTimestamp', () => {
    it('normalizes valid numeric epoch timestamps', () => {
      expect(normalizeSheetTimestamp(1730000000000)).toBe(1730000000000);
      expect(normalizeSheetTimestamp(1)).toBe(1);
    });

    it('returns 0 for non-positive or non-finite numbers', () => {
      expect(normalizeSheetTimestamp(0)).toBe(0);
      expect(normalizeSheetTimestamp(-100)).toBe(0);
      expect(normalizeSheetTimestamp(Infinity)).toBe(0);
      expect(normalizeSheetTimestamp(-Infinity)).toBe(0);
      expect(normalizeSheetTimestamp(NaN)).toBe(0);
    });

    it('normalizes Date objects accurately', () => {
      const date = new Date('2026-11-05T12:00:00.000Z');
      expect(normalizeSheetTimestamp(date)).toBe(date.getTime());
      expect(normalizeSheetTimestamp(new Date('invalid'))).toBe(0);
    });

    it('normalizes valid ISO date strings to epoch ms', () => {
      const iso = '2026-11-05T12:00:00.000Z';
      expect(normalizeSheetTimestamp(iso)).toBe(new Date(iso).getTime());
    });

    it('returns 0 for empty, null, undefined, or invalid inputs', () => {
      expect(normalizeSheetTimestamp(null)).toBe(0);
      expect(normalizeSheetTimestamp(undefined)).toBe(0);
      expect(normalizeSheetTimestamp('')).toBe(0);
      expect(normalizeSheetTimestamp('not-a-date')).toBe(0);
    });
  });

  describe('isRemoteSheetStale', () => {
    function makeSheet(updatedAt?: number | string | Date | null, revision?: number): ChampMatchSheet {
      return {
        id: 'test-sheet',
        updatedAt: updatedAt as any,
        revision,
      } as ChampMatchSheet;
    }

    it('returns false safely if either sheet is null or undefined', () => {
      expect(isRemoteSheetStale(null, makeSheet(1000))).toBe(false);
      expect(isRemoteSheetStale(makeSheet(1000), null)).toBe(false);
      expect(isRemoteSheetStale(undefined, undefined)).toBe(false);
    });

    it('detects stale remote sheet when remote timestamp is strictly older', () => {
      const local = makeSheet(20000, 2);
      const remote = makeSheet(10000, 5);
      expect(isRemoteSheetStale(local, remote)).toBe(true);
    });

    it('accepts newer remote sheet when remote timestamp is strictly newer', () => {
      const local = makeSheet(20000, 5);
      const remote = makeSheet(40000, 2);
      expect(isRemoteSheetStale(local, remote)).toBe(false);
    });

    it('marks remote as stale if local has valid timestamp and remote has none', () => {
      const local = makeSheet(20000, 1);
      const remote = makeSheet(null, 1);
      expect(isRemoteSheetStale(local, remote)).toBe(true);
    });

    it('accepts remote if local has no timestamp and remote provides one', () => {
      const local = makeSheet(0, 1);
      const remote = makeSheet(15000, 1);
      expect(isRemoteSheetStale(local, remote)).toBe(false);
    });

    it('uses monotonic revision counter as tie-breaker when timestamps are equal', () => {
      const local = makeSheet(20000, 4);
      const remoteOlderRev = makeSheet(20000, 2);
      const remoteNewerRev = makeSheet(20000, 6);

      expect(isRemoteSheetStale(local, remoteOlderRev)).toBe(true);
      expect(isRemoteSheetStale(local, remoteNewerRev)).toBe(false);
    });

    it('uses revision counter when neither sheet has timestamps', () => {
      const local = makeSheet(0, 5);
      const remoteOlder = makeSheet(0, 3);
      const remoteNewer = makeSheet(0, 7);

      expect(isRemoteSheetStale(local, remoteOlder)).toBe(true);
      expect(isRemoteSheetStale(local, remoteNewer)).toBe(false);
    });

    it('returns false when both timestamps and revisions are identical or absent', () => {
      const local = makeSheet(0, 0);
      const remote = makeSheet(0, 0);
      expect(isRemoteSheetStale(local, remote)).toBe(false);
    });
  });
});
