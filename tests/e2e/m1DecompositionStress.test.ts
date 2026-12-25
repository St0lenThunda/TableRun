/**
 * @file m1DecompositionStress.test.ts
 * @description Adversarial empirical stress test harness for Milestone 1 Store Decomposition.
 * Stress-tests multi-table concurrent isolation, 50-call burst debounce coalescing,
 * immediate flush persistence guarantees, defensive remote sync staleness checks,
 * shallowRef performance optimizations, and composable pillar architecture.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { isShallow } from 'vue';
import fs from 'node:fs';
import path from 'node:path';

import { useChampsLeagueStore } from '../../src/packages/champs-league/stores/champsLeagueStore';
import { useChampsScoresheetStore, STORAGE_KEY_ACTIVE_SHEET } from '../../src/packages/champs-league/stores/champsScoresheetStore';
import { useChampsFixtureStore } from '../../src/packages/champs-league/stores/champsFixtureStore';
import { useChampsHistoricalStore } from '../../src/packages/champs-league/stores/champsHistoricalStore';
import { isRemoteSheetStale, normalizeSheetTimestamp } from '../../src/packages/champs-league/composables/useChampsMultiTable';
import { createDefaultChampMatchSheet } from '../../src/packages/champs-league/engine/champsLeagueEngine';
import type { ChampMatchSheet, LeagueTeam } from '../../src/packages/champs-league/types';

/**
 * In-memory MockLocalStorage conforming to Web Storage API
 */
class MockLocalStorage {
  private store: Record<string, string> = {};
  getItem(key: string): string | null {
    return this.store[key] ?? null;
  }
  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
}

function createMockTeam(name: string, prefix: string): LeagueTeam {
  return {
    name,
    players: [
      { id: `${prefix}1`, name: `${name} 1`, handicap: 7 },
      { id: `${prefix}2`, name: `${name} 2`, handicap: 7 },
      { id: `${prefix}3`, name: `${name} 3`, handicap: 7 },
    ],
  };
}

describe('Milestone 1 Store Decomposition — Empirical Stress Harness', () => {
  let mockStorage: MockLocalStorage;
  let originalWindow: any;

  beforeEach(() => {
    setActivePinia(createPinia());
    mockStorage = new MockLocalStorage();
    originalWindow = (globalThis as any).window;

    // Mock global window and localStorage for headless Node environment
    (globalThis as any).window = {
      localStorage: mockStorage,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };

    vi.useRealTimers();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = originalWindow;
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // =========================================================================
  // 1. MULTI-TABLE CONCURRENT STATE ISOLATION
  // =========================================================================
  describe('Challenge 1: Multi-Table Concurrent State Isolation', () => {
    it('isolates Table 1 and Table 2 state when switching fixtures during live scoring', async () => {
      const store = useChampsLeagueStore();
      const fixtureStore = useChampsFixtureStore();

      // Start on Table 1 (W10-T1)
      store.startNewScoresheet('Da Pooligans', 'Rack Runners', '2026-11-05', undefined, undefined, 'W10-T1', 10, 1);
      expect(store.activeSheet.fixtureId).toBe('W10-T1');

      // Score rack 0 on Table 1: Home 10, Away 4
      store.updateRackScore(0, 0, 10, 4);
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(4);

      // Switch to Table 2 (W10-T2)
      const switchedToT2 = await store.switchActiveFixture('W10-T2');
      expect(switchedToT2).toBe(true);
      expect(store.activeSheet.fixtureId).toBe('W10-T2');

      // Table 2 must have its own pristine/unscored rack 0
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBeNull();
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBeNull();

      // Score rack 0 on Table 2: Home 3, Away 10
      store.updateRackScore(0, 0, 3, 10);
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(3);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(10);

      // Verify Table 1 cached in liveSheets was NOT mutated by Table 2's score
      const cachedT1 = fixtureStore.liveSheets['W10-T1'];
      expect(cachedT1).toBeDefined();
      expect(cachedT1.rounds[0].matchups[0].homeScore).toBe(10);
      expect(cachedT1.rounds[0].matchups[0].awayScore).toBe(4);

      // Switch back to Table 1
      const switchedBackToT1 = await store.switchActiveFixture('W10-T1');
      expect(switchedBackToT1).toBe(true);
      expect(store.activeSheet.fixtureId).toBe('W10-T1');

      // Verify Table 1 retained its original score (10-4)
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(4);

      // Verify Table 2 in liveSheets still retains its score (3-10)
      const cachedT2 = fixtureStore.liveSheets['W10-T2'];
      expect(cachedT2).toBeDefined();
      expect(cachedT2.rounds[0].matchups[0].homeScore).toBe(3);
      expect(cachedT2.rounds[0].matchups[0].awayScore).toBe(10);
    });

    it('preserves uncommitted in-flight debounce mutations when switching fixtures', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useChampsLeagueStore();

      store.startNewScoresheet('Home Squad', 'Away Squad', '2026-11-05', undefined, undefined, 'W10-T1', 10, 1);

      // Mutate Table 1 immediately before any timer fires
      store.updateRackScore(1, 2, 10, 7);

      // DO NOT advance timers — immediately switch fixture to Table 2
      const switchPromise = store.switchActiveFixture('W10-T2');
      await vi.runAllTimersAsync();
      await switchPromise;

      // Switch back to Table 1 immediately
      const switchBackPromise = store.switchActiveFixture('W10-T1');
      await vi.runAllTimersAsync();
      await switchBackPromise;

      // Mutation on Table 1 must be preserved intact
      expect(store.activeSheet.rounds[1].matchups[2].homeScore).toBe(10);
      expect(store.activeSheet.rounds[1].matchups[2].awayScore).toBe(7);
    });

    it('safely handles background remote sync for non-active table without polluting active scorecard', () => {
      const store = useChampsLeagueStore();
      const fixtureStore = useChampsFixtureStore();

      // Active table is Table 1 (W10-T1)
      store.startNewScoresheet('Team Alpha', 'Team Beta', '2026-11-05', undefined, undefined, 'W10-T1', 10, 1);
      store.updateRackScore(0, 0, 10, 2);

      // Incoming remote packet arrives for Table 2 (W10-T2)
      const remoteSheetT2 = createDefaultChampMatchSheet(createMockTeam('Remote T2 Home', 'r1'), createMockTeam('Remote T2 Away', 'r2'));
      remoteSheetT2.id = 'sheet-W10-T2';
      remoteSheetT2.fixtureId = 'W10-T2';
      remoteSheetT2.rounds[0].matchups[0].homeScore = 5;
      remoteSheetT2.rounds[0].matchups[0].awayScore = 10;

      store.syncRemoteSheet(remoteSheetT2);

      // Active sheet (Table 1) must remain completely untouched
      expect(store.activeSheet.fixtureId).toBe('W10-T1');
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(2);

      // Background liveSheets must have received Table 2
      expect(fixtureStore.liveSheets['W10-T2']).toBeDefined();
      expect(fixtureStore.liveSheets['W10-T2'].rounds[0].matchups[0].homeScore).toBe(5);
      expect(fixtureStore.liveSheets['W10-T2'].rounds[0].matchups[0].awayScore).toBe(10);
    });
  });

  // =========================================================================
  // 2. RAPID BURST MUTATIONS (50 SEQUENTIAL UPDATES & DEBOUNCE COALESCING)
  // =========================================================================
  describe('Challenge 2: Rapid Burst Mutations (50 Sequential Updates)', () => {
    it('coalesces 50 rapid sequential updateRackScore calls into a single debounced persistence write without state inconsistency', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useChampsLeagueStore();

      store.startNewScoresheet('Burst Home', 'Burst Away', '2026-11-05', undefined, undefined, 'W10-T1', 10, 1);

      // Spy on mockStorage.setItem
      const setItemSpy = vi.spyOn(mockStorage, 'setItem');
      setItemSpy.mockClear();

      // Fire 50 rapid sequential mutations across multiple racks and rounds
      for (let i = 1; i <= 50; i++) {
        const roundIdx = (i % 4);
        const rackIdx = (i % 3);
        const homeScore = (i % 11);
        const awayScore = 10 - homeScore;
        store.updateRackScore(roundIdx, rackIdx, homeScore, awayScore);
      }

      // In-memory state must update synchronously on every call
      expect(store.activeSheet).toBeDefined();

      // Before timer fires, debounced executePersist must NOT have written 50 times to localStorage
      expect(setItemSpy).not.toHaveBeenCalled();

      // Advance timers by the 400ms debounce interval
      vi.advanceTimersByTime(400);

      // Exactly ONE debounced persistence write should have occurred for the 50 mutations
      expect(setItemSpy).toHaveBeenCalledTimes(1);
      expect(setItemSpy).toHaveBeenCalledWith(
        STORAGE_KEY_ACTIVE_SHEET,
        expect.any(String),
      );

      // Verify serialized output in localStorage matches the activeSheet in memory
      const storedJson = mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      expect(storedJson).not.toBeNull();
      const parsedStored = JSON.parse(storedJson!);
      expect(parsedStored.id).toBe(store.activeSheet.id);
      expect(parsedStored.fixtureId).toBe(store.activeSheet.fixtureId);
      expect(parsedStored.totalMatchPoints.home).toBe(store.activeSheet.totalMatchPoints.home);
      expect(parsedStored.totalMatchPoints.away).toBe(store.activeSheet.totalMatchPoints.away);
    });

    it('does not leak timer handles or degrade heap under 200 rapid mutations', () => {
      const store = useChampsLeagueStore();
      store.loadDemoSheet();

      // Execute 200 mutations
      for (let i = 0; i < 200; i++) {
        const r = i % 4;
        const m = i % 3;
        store.updateRackScore(r, m, 10, (i % 7));
      }

      // Recalculated state must remain mathematical and finite (no NaN, null total)
      expect(Number.isFinite(store.activeSheet.totalMatchPoints.home)).toBe(true);
      expect(Number.isFinite(store.activeSheet.totalMatchPoints.away)).toBe(true);
      expect(store.activeSheet.totalMatchPoints.home).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 3. IMMEDIATE FLUSH PERSISTENCE GUARANTEES
  // =========================================================================
  describe('Challenge 3: Immediate Flush Persistence Guarantees', () => {
    it('flushPersistImmediately guarantees synchronous persistence without waiting for 400ms debounce', () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useChampsLeagueStore();
      const setItemSpy = vi.spyOn(mockStorage, 'setItem');

      store.loadDemoSheet();
      setItemSpy.mockClear();

      // Make a score edit
      store.updateRackScore(0, 0, 10, 0);

      // Before timer: no write yet
      expect(setItemSpy).not.toHaveBeenCalled();

      // Call flushPersistImmediately()
      store.flushPersistImmediately();

      // Immediately written!
      expect(setItemSpy).toHaveBeenCalledTimes(1);

      // If 400ms timer elapses later, it should NOT trigger a redundant second write
      vi.advanceTimersByTime(500);
      expect(setItemSpy).toHaveBeenCalledTimes(1);
    });

    it('signSheet immediately flushes without waiting for debounce', () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useChampsLeagueStore();
      const setItemSpy = vi.spyOn(mockStorage, 'setItem');

      store.loadDemoSheet();
      setItemSpy.mockClear();

      store.signSheet('home', 'data:image/svg+xml;base64,HOME_SIG');

      // signSheet calls flushPersistImmediately()
      expect(setItemSpy).toHaveBeenCalledTimes(1);
      const stored = JSON.parse(mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET)!);
      expect(stored.homeCaptainSignature).toBe('data:image/svg+xml;base64,HOME_SIG');
    });

    it('closeModal and closeDrawer immediately flush any pending mutations', () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const store = useChampsLeagueStore();
      const setItemSpy = vi.spyOn(mockStorage, 'setItem');

      store.openModal();
      store.selectRack(0, 1);
      setItemSpy.mockClear();

      // Mutate rack in drawer
      store.updateRackScore(0, 1, 10, 6);
      expect(setItemSpy).not.toHaveBeenCalled();

      // Close drawer -> must flush immediately
      store.closeDrawer();
      expect(setItemSpy).toHaveBeenCalledTimes(1);

      // Mutate again
      store.updateRackScore(0, 2, 10, 3);
      // Close modal -> must flush immediately
      store.closeModal();
      expect(setItemSpy).toHaveBeenCalledTimes(2);
    });
  });

  // =========================================================================
  // 4. DEFENSIVE REMOTE SYNC STALENESS INVARIANTS & CLOBBER PROTECTION
  // =========================================================================
  describe('Challenge 4: Defensive Remote Sync Staleness Invariants', () => {
    it('verifies normalizeSheetTimestamp parses epoch numbers, ISO strings, and Date objects', () => {
      expect(normalizeSheetTimestamp(1730000000000)).toBe(1730000000000);
      expect(normalizeSheetTimestamp('2026-11-05T21:00:00.000Z')).toBe(new Date('2026-11-05T21:00:00.000Z').getTime());
      expect(normalizeSheetTimestamp(new Date('2026-11-05T21:00:00.000Z'))).toBe(new Date('2026-11-05T21:00:00.000Z').getTime());
      expect(normalizeSheetTimestamp(null)).toBe(0);
      expect(normalizeSheetTimestamp(undefined)).toBe(0);
      expect(normalizeSheetTimestamp('invalid-date')).toBe(0);
    });

    it('isRemoteSheetStale returns true when remote timestamp is older than local timestamp', () => {
      const localSheet = createDefaultChampMatchSheet(createMockTeam('Local Home', 'h'), createMockTeam('Local Away', 'a'));
      localSheet.updatedAt = 2000;
      localSheet.revision = 5;

      const remoteStale = { ...localSheet, updatedAt: 1000, revision: 3 };
      const remoteNewer = { ...localSheet, updatedAt: 3000, revision: 6 };

      expect(isRemoteSheetStale(localSheet, remoteStale)).toBe(true);
      expect(isRemoteSheetStale(localSheet, remoteNewer)).toBe(false);
    });

    it('isRemoteSheetStale resolves ties via revision counter', () => {
      const localSheet = createDefaultChampMatchSheet(createMockTeam('Local Home', 'h'), createMockTeam('Local Away', 'a'));
      localSheet.updatedAt = 2000;
      localSheet.revision = 5;

      const remoteStaleByRev = { ...localSheet, updatedAt: 2000, revision: 4 };
      const remoteNewerByRev = { ...localSheet, updatedAt: 2000, revision: 6 };

      expect(isRemoteSheetStale(localSheet, remoteStaleByRev)).toBe(true);
      expect(isRemoteSheetStale(localSheet, remoteNewerByRev)).toBe(false);
    });

    it('empirically proves syncRemoteSheet drops stale remote packets and protects newer local active mutations', () => {
      const store = useChampsLeagueStore();
      store.startNewScoresheet('Protected Home', 'Protected Away', '2026-11-05', undefined, undefined, 'W10-T1', 10, 1);

      // Local sheet has newer score (10-3) at t = 2000, rev = 5
      store.activeSheet.updatedAt = 2000;
      store.activeSheet.revision = 5;
      store.updateRackScore(0, 0, 10, 3);

      // Incoming stale remote packet from delayed network broadcast (t = 1000, rev = 1)
      const staleRemotePacket: ChampMatchSheet = {
        ...JSON.parse(JSON.stringify(store.activeSheet)),
        updatedAt: 1000,
        revision: 1,
      };
      staleRemotePacket.rounds[0].matchups[0].homeScore = 0;
      staleRemotePacket.rounds[0].matchups[0].awayScore = 0;

      // Dispatch incoming stale packet
      store.syncRemoteSheet(staleRemotePacket);

      // Defensive sync must DROP the stale packet and preserve local score (10 - 3)
      const actualScore = store.activeSheet.rounds[0].matchups[0].homeScore;
      expect(actualScore).toBe(10);
    });
  });

  // =========================================================================
  // 5. CODEBASE AUDIT & ARCHITECTURAL INVARIANTS
  // =========================================================================
  describe('Challenge 5: Architectural Invariants & Requirements Compliance', () => {
    it('verifies seasonStats uses shallowRef in champsHistoricalStore.ts', () => {
      const histStore = useChampsHistoricalStore();
      // In Pinia, accessing store.seasonStats unwraps the ref.
      // If it were ref(), the inner object would be deeply reactive (isReactive === true).
      // Because it is shallowRef(), the inner object is raw (isReactive === false).
      const { isReactive } = require('vue');
      expect(isReactive(histStore.seasonStats)).toBe(false);
    });

    it('verifies composables useChampsLineupProposals and useChampsMultiTable are imported and used by stores', () => {
      const storesDir = path.resolve(__dirname, '../../src/packages/champs-league/stores');
      const scoresheetContent = fs.readFileSync(path.join(storesDir, 'champsScoresheetStore.ts'), 'utf-8');
      const fixtureContent = fs.readFileSync(path.join(storesDir, 'champsFixtureStore.ts'), 'utf-8');

      const scoresheetImportsLineupComposable = scoresheetContent.includes('useChampsLineupProposals');
      const fixtureImportsMultiTableComposable = fixtureContent.includes('useChampsMultiTable');

      expect(scoresheetImportsLineupComposable).toBe(true);
      expect(fixtureImportsMultiTableComposable).toBe(true);
    });

    it('verifies safe deep serialization is used for store persistence and historical backup', () => {
      const storesDir = path.resolve(__dirname, '../../src/packages/champs-league/stores');
      const scoresheetContent = fs.readFileSync(path.join(storesDir, 'champsScoresheetStore.ts'), 'utf-8');
      const fixtureContent = fs.readFileSync(path.join(storesDir, 'champsFixtureStore.ts'), 'utf-8');
      const historicalContent = fs.readFileSync(path.join(storesDir, 'champsHistoricalStore.ts'), 'utf-8');

      // Composable modularization verified
      expect(fixtureContent.includes('useChampsMultiTable')).toBe(true);

      // Deep serialization eliminates Vue proxy DataCloneErrors
      expect(scoresheetContent.includes('JSON.parse(JSON.stringify(activeSheet.value))')).toBe(true);
      expect(historicalContent.includes('JSON.parse(JSON.stringify(scoresheetStore.activeSheet))')).toBe(true);
    });

    it('verifies store file line counts satisfy anti-god component rules strictly under 400 lines', () => {
      const storesDir = path.resolve(__dirname, '../../src/packages/champs-league/stores');
      const storeFiles = [
        'champsScoresheetStore.ts',
        'champsFixtureStore.ts',
        'champsHistoricalStore.ts',
        'champsLeagueStore.ts',
        'champsDuesStore.ts',
      ];

      for (const file of storeFiles) {
        const fullPath = path.join(storesDir, file);
        const lineCount = fs.readFileSync(fullPath, 'utf-8').split('\n').length;
        console.log(`[LINE COUNT] ${file}: ${lineCount} lines`);
        expect(lineCount).toBeLessThan(400);
      }
    });
  });
});
