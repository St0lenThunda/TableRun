/**
 * @file champsDefensiveSyncAndShallowRef.test.ts
 * @description Dedicated unit test suite verifying defensive remote sync (updatedAt & revision),
 * shallowRef behavior for seasonStats, and useChampsLineupProposals lifecycle.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { isReactive, watch, nextTick } from 'vue';
import { useChampsLeagueStore } from '../champsLeagueStore';
import { useChampsHistoricalStore } from '../champsHistoricalStore';
import { useChampsScoresheetStore } from '../champsScoresheetStore';
import {
  isRemoteSheetStale,
  normalizeSheetTimestamp,
} from '../../composables/useChampsMultiTable';
import {
  createDefaultChampMatchSheet,
  recalculateMatchSheet,
} from '../../engine/champsLeagueEngine';
import type { ChampMatchSheet, LeagueTeam, LeaguePlayer } from '../../types';

function createTestTeam(name: string, prefix: string): LeagueTeam {
  return {
    name,
    players: [
      { id: `${prefix}1`, name: `${name} 1`, handicap: 7 },
      { id: `${prefix}2`, name: `${name} 2`, handicap: 8 },
      { id: `${prefix}3`, name: `${name} 3`, handicap: 6 },
    ],
  };
}

function createTestSheet(fixtureId: string = 'W10-T1'): ChampMatchSheet {
  const sheet = createDefaultChampMatchSheet(
    createTestTeam('Alpha Home', 'h'),
    createTestTeam('Beta Away', 'a'),
  );
  sheet.fixtureId = fixtureId;
  return recalculateMatchSheet(sheet);
}

describe('Milestone 1 — Defensive Remote Sync & Composable Unit Tests', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    setActivePinia(createPinia());
  });

  // =========================================================================
  // 1. normalizeSheetTimestamp Tests
  // =========================================================================
  describe('normalizeSheetTimestamp', () => {
    it('normalizes numeric epoch timestamps correctly', () => {
      expect(normalizeSheetTimestamp(1730000000000)).toBe(1730000000000);
      expect(normalizeSheetTimestamp(0)).toBe(0);
      expect(normalizeSheetTimestamp(-500)).toBe(0);
      expect(normalizeSheetTimestamp(Infinity)).toBe(0);
      expect(normalizeSheetTimestamp(NaN)).toBe(0);
    });

    it('normalizes Date objects to epoch milliseconds', () => {
      const now = new Date('2026-11-05T21:00:00.000Z');
      expect(normalizeSheetTimestamp(now)).toBe(now.getTime());
    });

    it('normalizes ISO date strings to epoch milliseconds', () => {
      const iso = '2026-11-05T21:00:00.000Z';
      expect(normalizeSheetTimestamp(iso)).toBe(new Date(iso).getTime());
    });

    it('returns 0 for null, undefined, or unparseable inputs', () => {
      expect(normalizeSheetTimestamp(null)).toBe(0);
      expect(normalizeSheetTimestamp(undefined)).toBe(0);
      expect(normalizeSheetTimestamp('invalid-date')).toBe(0);
      expect(normalizeSheetTimestamp('')).toBe(0);
    });
  });

  // =========================================================================
  // 2. isRemoteSheetStale Matrix Tests
  // =========================================================================
  describe('isRemoteSheetStale', () => {
    it('returns true when remote timestamp is strictly older than local timestamp', () => {
      const local = createTestSheet();
      local.updatedAt = 20000;
      local.revision = 3;

      const remote = createTestSheet();
      remote.updatedAt = 10000;
      remote.revision = 1;

      expect(isRemoteSheetStale(local, remote)).toBe(true);
    });

    it('returns false when remote timestamp is strictly newer than local timestamp', () => {
      const local = createTestSheet();
      local.updatedAt = 10000;
      local.revision = 2;

      const remote = createTestSheet();
      remote.updatedAt = 20000;
      remote.revision = 1; // Even with lower revision, newer timestamp takes priority

      expect(isRemoteSheetStale(local, remote)).toBe(false);
    });

    it('resolves timestamp ties using the monotonic revision counter', () => {
      const local = createTestSheet();
      local.updatedAt = 15000;
      local.revision = 5;

      const remoteStale = createTestSheet();
      remoteStale.updatedAt = 15000;
      remoteStale.revision = 4; // Lower revision => stale

      const remoteNewer = createTestSheet();
      remoteNewer.updatedAt = 15000;
      remoteNewer.revision = 6; // Higher revision => not stale

      expect(isRemoteSheetStale(local, remoteStale)).toBe(true);
      expect(isRemoteSheetStale(local, remoteNewer)).toBe(false);
    });

    it('drops remote sheet if local has committed timestamp and remote has none', () => {
      const local = createTestSheet();
      local.updatedAt = 15000;
      local.revision = 2;

      const remoteNoTs = createTestSheet();
      remoteNoTs.updatedAt = undefined;

      expect(isRemoteSheetStale(local, remoteNoTs)).toBe(true);
    });

    it('accepts remote sheet if local has no timestamp and remote provides one', () => {
      const local = createTestSheet();
      local.updatedAt = undefined;

      const remoteWithTs = createTestSheet();
      remoteWithTs.updatedAt = 15000;

      expect(isRemoteSheetStale(local, remoteWithTs)).toBe(false);
    });

    it('returns false if neither sheet has timestamps or revisions', () => {
      const local = createTestSheet();
      const remote = createTestSheet();

      expect(isRemoteSheetStale(local, remote)).toBe(false);
    });

    it('returns false safely if either sheet is null or undefined', () => {
      const sheet = createTestSheet();
      expect(isRemoteSheetStale(null, sheet)).toBe(false);
      expect(isRemoteSheetStale(sheet, null)).toBe(false);
      expect(isRemoteSheetStale(null, null)).toBe(false);
    });
  });

  // =========================================================================
  // 3. shallowRef Behavior for seasonStats
  // =========================================================================
  describe('seasonStats shallowRef optimization', () => {
    it('does not recursively proxy deep objects inside seasonStats', () => {
      const historicalStore = useChampsHistoricalStore();
      const facade = useChampsLeagueStore();

      // Deep ref would make teamRosters and its children reactive proxies.
      // shallowRef leaves nested data structures as raw, un-proxied objects.
      expect(isReactive(historicalStore.seasonStats)).toBe(false);
      expect(isReactive(historicalStore.seasonStats.teamRosters)).toBe(false);
      expect(isReactive(historicalStore.seasonStats.teamRosters[0])).toBe(false);

      // Verify facade re-export behaves identically
      expect(isReactive(facade.seasonStats)).toBe(false);
    });

    it('notifies reactive watchers when seasonStats is reassigned wholesale', async () => {
      const historicalStore = useChampsHistoricalStore();
      let triggered = false;

      watch(
        () => historicalStore.seasonStats,
        () => {
          triggered = true;
        },
      );

      // Mutate and trigger via shallow ref reassignment
      historicalStore.seasonStats = {
        ...historicalStore.seasonStats,
        leagueName: "Updated Champ's Season 2026",
      };

      await nextTick();

      expect(triggered).toBe(true);
      expect(historicalStore.seasonStats.leagueName).toBe("Updated Champ's Season 2026");
    });
  });

  // =========================================================================
  // 4. useChampsLineupProposals Composable Lifecycle
  // =========================================================================
  describe('useChampsLineupProposals lifecycle', () => {
    it('drafts a proposal without immediately mutating active match sheet', () => {
      const store = useChampsScoresheetStore();
      store.resetSheet();

      const originalSlot1 = store.activeSheet.homeTeam.players[0].name;
      const reordered: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
        store.activeSheet.homeTeam.players[1],
        store.activeSheet.homeTeam.players[0],
        store.activeSheet.homeTeam.players[2],
      ];

      store.proposeLineupReorder('home', reordered, 'Captain Maverick');

      expect(store.pendingLineupProposal).not.toBeNull();
      expect(store.pendingLineupProposal?.targetTeam).toBe('home');
      // Sheet lineup is untouched
      expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot1);
    });

    it('applies lineup modification only when both captains approve', () => {
      const store = useChampsScoresheetStore();
      store.resetSheet();

      const playerA = store.activeSheet.homeTeam.players[0];
      const playerB = store.activeSheet.homeTeam.players[1];
      const playerC = store.activeSheet.homeTeam.players[2];

      store.proposeLineupReorder('home', [playerB, playerA, playerC], 'Captain Home');
      expect(store.pendingLineupProposal?.homeApproval.approved).toBe(true);
      expect(store.pendingLineupProposal?.awayApproval.approved).toBe(false);

      // Away captain approves
      const fullyApproved = store.approveLineup('away', 'Captain Away');
      expect(fullyApproved).toBe(true);

      // Proposal cleared and lineup updated
      expect(store.pendingLineupProposal).toBeNull();
      expect(store.activeSheet.homeTeam.players[0].name).toBe(playerB.name);
      expect(store.activeSheet.homeTeam.players[1].name).toBe(playerA.name);
      expect(store.lineupAuditLog.length).toBe(1);
    });

    it('supports approveBothLineups on a shared tournament table device', () => {
      const store = useChampsScoresheetStore();
      store.resetSheet();

      const playerA = store.activeSheet.awayTeam.players[0];
      const playerB = store.activeSheet.awayTeam.players[1];
      const playerC = store.activeSheet.awayTeam.players[2];

      store.proposeLineupReorder('away', [playerC, playerB, playerA], 'Away Captain');
      const approved = store.approveBothLineups('Tournament Director');
      expect(approved).toBe(true);
      expect(store.activeSheet.awayTeam.players[0].name).toBe(playerC.name);
    });

    it('rejectLineupProposal discards the proposal without applying changes', () => {
      const store = useChampsScoresheetStore();
      store.resetSheet();
      const originalSlot0 = store.activeSheet.homeTeam.players[0].name;

      store.proposeLineupReorder('home', [
        store.activeSheet.homeTeam.players[2],
        store.activeSheet.homeTeam.players[1],
        store.activeSheet.homeTeam.players[0],
      ]);
      expect(store.pendingLineupProposal).not.toBeNull();

      store.rejectLineupProposal();
      expect(store.pendingLineupProposal).toBeNull();
      expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot0);
    });
  });

  // =========================================================================
  // 5. Defensive Remote Sync Store Integration
  // =========================================================================
  describe('syncRemoteSheet defensive behavior in store', () => {
    it('drops incoming stale remote packet when local active sheet has newer mutations', async () => {
      const store = useChampsLeagueStore();
      await store.switchActiveFixture('W10-T1');

      // Local mutations committed
      store.updateRackScore(0, 0, 10, 4);
      store.activeSheet.updatedAt = 50000;
      store.activeSheet.revision = 8;

      // Delayed broadcast packet arrives with older timestamp
      const staleRemote = createTestSheet('W10-T1');
      staleRemote.updatedAt = 30000;
      staleRemote.revision = 2;
      staleRemote.rounds[0].matchups[0].homeScore = 0;
      staleRemote.rounds[0].matchups[0].awayScore = 0;

      store.syncRemoteSheet(staleRemote);

      // Local score must be preserved
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(4);
    });

    it('applies incoming remote packet when remote has strictly newer timestamp', async () => {
      const store = useChampsLeagueStore();
      await store.switchActiveFixture('W10-T1');

      store.updateRackScore(0, 0, 8, 8);
      store.flushPersistImmediately(false);
      store.activeSheet.updatedAt = 20000;
      store.activeSheet.revision = 2;

      // Newer packet arrives from official scorer device
      const newerRemote = createTestSheet('W10-T1');
      newerRemote.updatedAt = 40000;
      newerRemote.revision = 5;
      newerRemote.rounds[0].matchups[0].homeScore = 10;
      newerRemote.rounds[0].matchups[0].awayScore = 7;

      store.syncRemoteSheet(newerRemote);

      // Active sheet must adopt the newer remote score
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(7);
    });

    it('preserves quick-score drawer in-flight entry even when newer remote sheet arrives', async () => {
      const store = useChampsLeagueStore();
      await store.switchActiveFixture('W10-T1');
      store.activeSheet.updatedAt = 10000;

      // Operator has drawer open on Round 0 Rack 1 entering live score (10 - 2)
      store.selectRack(0, 1);
      store.activeSheet.rounds[0].matchups[1].homeScore = 10;
      store.activeSheet.rounds[0].matchups[1].awayScore = 2;

      // Newer remote packet arrives from another device that updated Round 0 Rack 0 (10 - 5)
      const newerRemote = createTestSheet('W10-T1');
      newerRemote.updatedAt = 20000;
      newerRemote.rounds[0].matchups[0].homeScore = 10;
      newerRemote.rounds[0].matchups[0].awayScore = 5;
      // Remote packet had rack 1 blank
      newerRemote.rounds[0].matchups[1].homeScore = null;
      newerRemote.rounds[0].matchups[1].awayScore = null;

      store.syncRemoteSheet(newerRemote);

      // Rack 0 is updated from remote
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(5);

      // In-flight drawer rack 1 is preserved
      expect(store.activeSheet.rounds[0].matchups[1].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[1].awayScore).toBe(2);
    });
  });
});
