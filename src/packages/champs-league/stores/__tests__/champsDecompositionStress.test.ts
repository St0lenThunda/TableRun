/**
 * @file champsDecompositionStress.test.ts
 * @description Empirical Challenger & Edge-Case Stress Suite for Milestone 1 Store Decomposition.
 *
 * Verifies with empirical test harnesses:
 * 1. Two-way toRef binding resilience & downstream Vue reactivity across composables & getters.
 * 2. Cross-device sync reactivity & Pinia $subscribe reliability under multiple concurrent listeners.
 * 3. Historical view boundary: zero persistence leakage over tablerun_champ_league_active_sheet
 *    and clean recovery of live match state upon exit.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { watch, nextTick } from 'vue';

import { useChampsLeagueStore } from '../champsLeagueStore';
import {
  useChampsScoresheetStore,
  STORAGE_KEY_ACTIVE_SHEET,
} from '../champsScoresheetStore';
import { useChampsFixtureStore } from '../champsFixtureStore';
import { useChampsHistoricalStore } from '../champsHistoricalStore';
import { useChampsCaptains } from '../../composables/useChampsCaptains';
import {
  createDefaultChampMatchSheet,
  recalculateMatchSheet,
} from '../../engine/champsLeagueEngine';
import type {
  ChampMatchSheet,
  LeagueTeam,
  LineupAuditLogEntry,
} from '../../types';

/** High-fidelity mock of window.localStorage for robust headless testing */
class MockLocalStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

/** Helper to generate isolated test teams */
function createMockTeam(name: string, prefix: string): LeagueTeam {
  return {
    name,
    players: [
      { id: `${prefix}1`, name: `${name} Shooter 1`, handicap: 7 },
      { id: `${prefix}2`, name: `${name} Shooter 2`, handicap: 8 },
      { id: `${prefix}3`, name: `${name} Shooter 3`, handicap: 6 },
    ],
  };
}

/** Helper to generate isolated test sheets */
function createMockSheet(id: string = 'test-sheet-live-1'): ChampMatchSheet {
  const sheet = createDefaultChampMatchSheet(
    createMockTeam('Alpha Home', 'h'),
    createMockTeam('Beta Away', 'a'),
  );
  sheet.id = id;
  sheet.fixtureId = 'W10-T1';
  sheet.weekNumber = 10;
  sheet.tableNumber = 1;
  return recalculateMatchSheet(sheet);
}

describe('Empirical Challenge: Milestone 1 Store Decomposition', () => {
  let mockStorage: MockLocalStorage;
  let originalWindow: any;
  let originalLocalStorage: any;

  beforeEach(() => {
    setActivePinia(createPinia());
    mockStorage = new MockLocalStorage();
    originalWindow = (globalThis as any).window;
    originalLocalStorage = (globalThis as any).localStorage;

    (globalThis as any).window = {
      localStorage: mockStorage,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    (globalThis as any).localStorage = mockStorage;
  });

  afterEach(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).localStorage = originalLocalStorage;
    vi.restoreAllMocks();
  });

  // =========================================================================
  // PILLAR 1: Two-Way toRef Binding Resilience & Downstream Reactivity
  // =========================================================================
  describe('Pillar 1: Two-Way toRef Binding Resilience & Downstream Reactivity', () => {
    it('synchronously updates scoresheetStore.activeSheet when assigning to facadeStore.activeSheet', () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      const newSheet = createMockSheet('mutated-sheet-001');
      newSheet.homeTeam.name = 'Directly Assigned Home';

      facade.activeSheet = newSheet;

      expect(scoresheet.activeSheet.id).toBe('mutated-sheet-001');
      expect(scoresheet.activeSheet.homeTeam.name).toBe('Directly Assigned Home');
      expect(facade.activeSheet.homeTeam.name).toBe('Directly Assigned Home');
    });

    it('propagates reactivity to currentMatchup computed getter upon direct activeSheet replacement', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      // Select rack 1, 2 in drawer
      scoresheet.selectRack(1, 2);
      expect(facade.currentMatchup).not.toBeNull();
      expect(facade.currentMatchup?.homeScore).toBeNull();

      // Directly replace activeSheet with a modified sheet containing scored rack 1, 2
      const modified = JSON.parse(JSON.stringify(facade.activeSheet)) as ChampMatchSheet;
      modified.rounds[1].matchups[2].homeScore = 10;
      modified.rounds[1].matchups[2].awayScore = 3;

      facade.activeSheet = modified;
      await nextTick();

      // Verify computed currentMatchup reflects the replacement immediately
      expect(facade.currentMatchup?.homeScore).toBe(10);
      expect(facade.currentMatchup?.awayScore).toBe(3);
      expect(scoresheet.currentMatchup?.homeScore).toBe(10);
    });

    it('propagates reactivity to lineupAuditLog computed getter upon direct activeSheet replacement', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      expect(facade.lineupAuditLog).toEqual([]);

      const modified = JSON.parse(JSON.stringify(facade.activeSheet)) as ChampMatchSheet;
      const testAuditEntry: LineupAuditLogEntry = {
        id: 'audit-emp-001',
        timestamp: new Date().toISOString(),
        timestampLabel: '7:15 PM',
        targetTeam: 'home',
        summary: 'Empirical challenge audit entry',
        homeCaptainName: 'Captain Home',
        awayCaptainName: 'Captain Away',
      };
      modified.lineupAuditLog = [testAuditEntry];

      facade.activeSheet = modified;
      await nextTick();

      expect(facade.lineupAuditLog.length).toBe(1);
      expect(facade.lineupAuditLog[0].id).toBe('audit-emp-001');
      expect(scoresheet.lineupAuditLog.length).toBe(1);
      expect(scoresheet.lineupAuditLog[0].summary).toBe('Empirical challenge audit entry');
    });

    it('triggers downstream Vue watchers and computed effects on direct assignment', async () => {
      const facade = useChampsLeagueStore();

      let watcherFiredCount = 0;
      let lastObservedName = '';

      // Set up a downstream watcher simulating a Vue component
      const unwatch = watch(
        () => facade.activeSheet.homeTeam.name,
        (newName) => {
          watcherFiredCount++;
          lastObservedName = newName;
        },
        { flush: 'sync' },
      );

      const modified = JSON.parse(JSON.stringify(facade.activeSheet)) as ChampMatchSheet;
      modified.homeTeam.name = 'Reactive Downstream Tigers';

      facade.activeSheet = modified;

      expect(watcherFiredCount).toBe(1);
      expect(lastObservedName).toBe('Reactive Downstream Tigers');

      unwatch();
    });

    it('supports complex composable useChampsCaptains modifying store.activeSheet directly', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();
      const captains = useChampsCaptains();

      expect(facade.activeSheet.homeCaptain).toBeFalsy();
      expect(scoresheet.activeSheet.homeCaptain).toBeFalsy();

      // claim() inside useChampsCaptains executes: store.activeSheet = engineClaimCaptain(...)
      captains.claim('home', 'Captain Maverick', 'h1');
      await nextTick();

      expect(facade.activeSheet.homeCaptain?.name).toBe('Captain Maverick');
      expect(scoresheet.activeSheet.homeCaptain?.name).toBe('Captain Maverick');
      expect(captains.homeCaptain.value?.name).toBe('Captain Maverick');
      expect(captains.homeCaptain.value?.isConnected).toBe(true);
    });

    it('maintains bidirectional two-way bindings across all toRef state properties', () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();
      const fixture = useChampsFixtureStore();
      const historical = useChampsHistoricalStore();

      // isOpen
      facade.isOpen = true;
      expect(scoresheet.isOpen).toBe(true);
      scoresheet.isOpen = false;
      expect(facade.isOpen).toBe(false);

      // viewMode
      facade.viewMode = 'drawer';
      expect(scoresheet.viewMode).toBe('drawer');
      scoresheet.viewMode = 'matrix';
      expect(facade.viewMode).toBe('matrix');

      // venueTableCount
      facade.venueTableCount = 6;
      expect(fixture.venueTableCount).toBe(6);
      fixture.venueTableCount = 5;
      expect(facade.venueTableCount).toBe(5);

      // isHistoricalView
      facade.isHistoricalView = true;
      expect(historical.isHistoricalView).toBe(true);
      historical.isHistoricalView = false;
      expect(facade.isHistoricalView).toBe(false);
    });

    it('safely handles direct activeSheet assignment with missing/empty rounds without throw', () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      scoresheet.selectRack(0, 0);

      // Assign a sheet with no rounds
      const strippedSheet = {
        ...createMockSheet(),
        rounds: [] as any[],
        lineupAuditLog: undefined as any,
      } as unknown as ChampMatchSheet;

      expect(() => {
        facade.activeSheet = strippedSheet;
      }).not.toThrow();

      // Computed getters should fall back safely without TypeError
      expect(facade.currentMatchup).toBeNull();
      expect(facade.lineupAuditLog).toEqual([]);
    });
  });

  // =========================================================================
  // PILLAR 2: Cross-Device Sync Reactivity & Concurrent $subscribe Listeners
  // =========================================================================
  describe('Pillar 2: Cross-Device Sync Reactivity & Concurrent $subscribe Listeners', () => {
    it('triggers facade $subscribe across multiple concurrent listeners when scoresheetStore mutates', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      const listenerCounts = [0, 0, 0, 0, 0];
      const unsubs = listenerCounts.map((_, i) =>
        facade.$subscribe(() => {
          listenerCounts[i]++;
        }),
      );

      // Mutate leaf scoresheet store
      scoresheet.updateRackScore(0, 0, 10, 5);
      await nextTick();

      // Every concurrent listener fired at least once
      expect(listenerCounts.every((count) => count >= 1)).toBe(true);

      const prevCounts = [...listenerCounts];
      scoresheet.toggleBadge(0, 0, 'home', 'isTenZero');
      await nextTick();

      // Every concurrent listener fired again
      expect(listenerCounts.every((count, i) => count > prevCounts[i])).toBe(true);

      unsubs.forEach((fn) => fn());
    });

    it('triggers facade $subscribe across multiple concurrent listeners when fixtureStore mutates', async () => {
      const facade = useChampsLeagueStore();
      const fixture = useChampsFixtureStore();

      const listenerCounts = [0, 0, 0, 0, 0];
      const unsubs = listenerCounts.map((_, i) =>
        facade.$subscribe(() => {
          listenerCounts[i]++;
        }),
      );

      fixture.setVenueTableCount(7);
      await nextTick();

      expect(listenerCounts.every((count) => count >= 1)).toBe(true);
      expect(facade.venueTableCount).toBe(7);

      const prevCounts = [...listenerCounts];
      fixture.setSheetTableNumber(3);
      await nextTick();

      expect(listenerCounts.every((count, i) => count > prevCounts[i])).toBe(true);

      unsubs.forEach((fn) => fn());
    });

    it('triggers facade $subscribe across multiple concurrent listeners when historicalStore mutates', async () => {
      const facade = useChampsLeagueStore();
      const historical = useChampsHistoricalStore();

      let histFired = 0;
      historical.$subscribe(() => {
        histFired++;
      });

      const listenerCounts = [0, 0, 0, 0, 0];
      const unsubs = listenerCounts.map((_, i) =>
        facade.$subscribe(() => {
          listenerCounts[i]++;
        }),
      );

      // Mutate historicalStore state directly
      historical.isHistoricalView = true;
      await nextTick();

      expect(listenerCounts.every((count) => count >= 1)).toBe(true);

      unsubs.forEach((fn) => fn());
    });

    it('cleanly isolates unsubscription so remaining concurrent listeners continue firing', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      let countA = 0;
      let countB = 0;
      let countC = 0;

      const unsubA = facade.$subscribe(() => countA++);
      const unsubB = facade.$subscribe(() => countB++);
      const unsubC = facade.$subscribe(() => countC++);

      scoresheet.updateRackScore(0, 0, 10, 2);
      await nextTick();
      expect(countA).toBeGreaterThanOrEqual(1);
      expect(countB).toBeGreaterThanOrEqual(1);
      expect(countC).toBeGreaterThanOrEqual(1);

      // Unsubscribe B only
      unsubB();
      const frozenB = countB;
      const prevA = countA;
      const prevC = countC;

      scoresheet.updateRackScore(0, 1, 10, 6);
      await nextTick();
      expect(countA).toBeGreaterThan(prevA);
      expect(countB).toBe(frozenB); // Did not increment after unsub
      expect(countC).toBeGreaterThan(prevC);

      unsubA();
      unsubC();
    });

    it('survives high-throughput burst load: 30 sequential mutations with continuous listener notifications', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();
      const fixture = useChampsFixtureStore();
      const historical = useChampsHistoricalStore();

      let burstCount = 0;
      const unsub = facade.$subscribe(() => {
        burstCount++;
      });

      const TOTAL_BURST = 30;
      for (let i = 0; i < TOTAL_BURST; i++) {
        const mod = i % 3;
        if (mod === 0) {
          scoresheet.updateRackScore(0, 0, (i % 10) + 1, (i % 8) + 1);
        } else if (mod === 1) {
          fixture.setVenueTableCount((i % 5) + 3);
        } else {
          historical.isHistoricalView = i % 2 === 0;
        }
        await nextTick();
      }

      expect(burstCount).toBeGreaterThanOrEqual(TOTAL_BURST);
      expect(facade._syncRevision).toBeGreaterThanOrEqual(TOTAL_BURST);

      unsub();
    });

    it('verifies Pinia subscription mutation payload properties on sub-store trigger', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();

      let receivedMutation: any = null;
      let receivedState: any = null;

      const unsub = facade.$subscribe((mutation, state) => {
        receivedMutation = mutation;
        receivedState = state;
      });

      scoresheet.updateRackScore(0, 0, 10, 8);
      await nextTick();

      expect(receivedMutation).not.toBeNull();
      expect(receivedMutation.storeId).toBe('champsLeague');
      expect(receivedMutation.type).toBe('patch function');
      expect(receivedState._syncRevision).toBeGreaterThan(0);

      unsub();
    });
  });

  // =========================================================================
  // PILLAR 3: Historical View Storage Boundary & Live Match Restoration
  // =========================================================================
  describe('Pillar 3: Historical View Storage Boundary & Live Match Restoration', () => {
    it('never overwrites live match in localStorage when browsing historical matches (Weeks 1-9)', async () => {
      const scoresheet = useChampsScoresheetStore();
      const historical = useChampsHistoricalStore();

      // 1. Establish tonight's active live sheet
      const liveSheet = createMockSheet('live-match-tonight-99');
      liveSheet.homeTeam.name = 'Tonight Live Tigers';
      liveSheet.awayTeam.name = 'Tonight Live Eagles';
      liveSheet.rounds[0].matchups[0].homeScore = 10;
      liveSheet.rounds[0].matchups[0].awayScore = 7;

      scoresheet.setActiveSheet(liveSheet);
      scoresheet.flushPersistImmediately();

      const liveStoredRaw = mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      expect(liveStoredRaw).not.toBeNull();
      expect(JSON.parse(liveStoredRaw!).homeTeam.name).toBe('Tonight Live Tigers');

      // 2. Browse canonical Week 1 fixture
      const loaded = await historical.viewHistoricalScoresheet('W1-T1');
      expect(loaded).toBe(true);
      expect(historical.isHistoricalView).toBe(true);
      expect(scoresheet.isHistoricalMode).toBe(true);
      expect(scoresheet.activeSheet.id).toMatch(/^hist-|^w1-t1/i);
      expect(scoresheet.activeSheet.homeTeam.name).not.toBe('Tonight Live Tigers');

      // 3. Empirically verify localStorage STILL contains tonight's live sheet
      const postHistoryStoredRaw = mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      expect(postHistoryStoredRaw).not.toBeNull();
      const parsedStored = JSON.parse(postHistoryStoredRaw!);
      expect(parsedStored.id).toBe('live-match-tonight-99');
      expect(parsedStored.homeTeam.name).toBe('Tonight Live Tigers');
      expect(parsedStored.awayTeam.name).toBe('Tonight Live Eagles');
      expect(parsedStored.rounds[0].matchups[0].homeScore).toBe(10);
      expect(parsedStored.rounds[0].matchups[0].awayScore).toBe(7);
    });

    it('blocks all mutation persistence methods while in historical review mode', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();
      const historical = useChampsHistoricalStore();

      // 1. Set up and persist live sheet
      const liveSheet = createMockSheet('live-protect-007');
      liveSheet.homeTeam.name = 'Pristine Live Squad';
      scoresheet.setActiveSheet(liveSheet);
      scoresheet.flushPersistImmediately();

      // 2. Enter historical view
      await historical.viewHistoricalScoresheet('W1-T1');
      expect(historical.isHistoricalView).toBe(true);

      // 3. Attempt aggressive mutation actions while viewing historical sheet
      scoresheet.updateRackScore(0, 0, 10, 0);
      scoresheet.toggleBadge(0, 0, 'home', 'isTenZero');
      scoresheet.updatePlayer('home', 0, 'Infiltrator Player', 10);
      scoresheet.signSheet('home', 'captain_sig_data_fake');
      scoresheet.flushPersistImmediately();
      facade.persistSheet();
      facade.flushPersistImmediately();
      scoresheet.closeDrawer();
      scoresheet.closeModal();

      // 4. Assert that localStorage was NEVER updated by any of the above operations
      const raw = mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!);
      expect(parsed.id).toBe('live-protect-007');
      expect(parsed.homeTeam.name).toBe('Pristine Live Squad');
      expect(raw).not.toContain('Infiltrator Player');
      expect(raw).not.toContain('captain_sig_data_fake');
    });

    it('preserves initial live return sheet across sequential multi-week browsing', async () => {
      const scoresheet = useChampsScoresheetStore();
      const historical = useChampsHistoricalStore();

      // 1. Setup live sheet
      const liveSheet = createMockSheet('live-multi-week');
      liveSheet.homeTeam.name = 'Multi Week Live Team';
      scoresheet.setActiveSheet(liveSheet);
      scoresheet.flushPersistImmediately();

      // 2. Browse Week 1
      await historical.viewHistoricalScoresheet('W1-T1');
      expect(historical.historicalReturnSheet?.homeTeam.name).toBe('Multi Week Live Team');

      // 3. Browse Week 2
      await historical.viewHistoricalScoresheet('W2-T1');
      // Must NOT have replaced historicalReturnSheet with Week 1's sheet
      expect(historical.historicalReturnSheet?.homeTeam.name).toBe('Multi Week Live Team');

      // 4. Browse Week 3
      await historical.viewHistoricalScoresheet('W3-T1');
      expect(historical.historicalReturnSheet?.homeTeam.name).toBe('Multi Week Live Team');

      // 5. Exit and verify return to initial live sheet
      historical.exitHistoricalView();
      expect(scoresheet.activeSheet.homeTeam.name).toBe('Multi Week Live Team');
      expect(historical.isHistoricalView).toBe(false);
      expect(historical.historicalReturnSheet).toBeNull();
    });

    it('cleanly restores live match state and resets historical flags upon exitHistoricalView', async () => {
      const facade = useChampsLeagueStore();
      const scoresheet = useChampsScoresheetStore();
      const historical = useChampsHistoricalStore();

      const liveSheet = createMockSheet('live-clean-exit');
      liveSheet.homeTeam.name = 'Clean Exit Home';
      liveSheet.awayTeam.name = 'Clean Exit Away';
      scoresheet.setActiveSheet(liveSheet);
      scoresheet.flushPersistImmediately();

      await historical.viewHistoricalScoresheet('W1-T1');
      expect(historical.isHistoricalView).toBe(true);
      expect(scoresheet.isHistoricalMode).toBe(true);

      // Exit historical mode
      historical.exitHistoricalView();

      expect(historical.isHistoricalView).toBe(false);
      expect(scoresheet.isHistoricalMode).toBe(false);
      expect(historical.historicalReturnSheet).toBeNull();
      expect(scoresheet.activeSheet.id).toBe('live-clean-exit');
      expect(scoresheet.activeSheet.homeTeam.name).toBe('Clean Exit Home');
      expect(facade.activeSheet.homeTeam.name).toBe('Clean Exit Home');
    });

    it('falls back safely to loadStoredSheet() if historicalReturnSheet is unexpectedly null', async () => {
      const scoresheet = useChampsScoresheetStore();
      const historical = useChampsHistoricalStore();

      const liveSheet = createMockSheet('live-fallback-null');
      liveSheet.homeTeam.name = 'Null Return Fallback Squad';
      scoresheet.setActiveSheet(liveSheet);
      scoresheet.flushPersistImmediately();

      // Force historical view with null return sheet
      historical.isHistoricalView = true;
      scoresheet.setHistoricalMode(true);
      historical.historicalReturnSheet = null;

      expect(() => {
        historical.exitHistoricalView();
      }).not.toThrow();

      expect(historical.isHistoricalView).toBe(false);
      expect(scoresheet.isHistoricalMode).toBe(false);
      expect(scoresheet.activeSheet.homeTeam.name).toBe('Null Return Fallback Squad');
    });

    it('resets historical view and cleanly persists when startNewScoresheet is called', async () => {
      const scoresheet = useChampsScoresheetStore();
      const fixture = useChampsFixtureStore();
      const historical = useChampsHistoricalStore();

      await historical.viewHistoricalScoresheet('W1-T1');
      expect(historical.isHistoricalView).toBe(true);

      // Start new official match
      fixture.startNewScoresheet('Brand New Home', 'Brand New Away');

      expect(historical.isHistoricalView).toBe(false);
      expect(scoresheet.isHistoricalMode).toBe(false);
      expect(scoresheet.activeSheet.homeTeam.name).toBe('Brand New Home');
      expect(scoresheet.activeSheet.awayTeam.name).toBe('Brand New Away');

      // Verify newly started sheet is persisted
      const stored = mockStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      expect(stored).not.toBeNull();
      expect(JSON.parse(stored!).homeTeam.name).toBe('Brand New Home');
    });

    it('syncRemoteSheet does not disrupt active historical review view', async () => {
      const scoresheet = useChampsScoresheetStore();
      const fixture = useChampsFixtureStore();
      const historical = useChampsHistoricalStore();

      await historical.viewHistoricalScoresheet('W1-T1');
      const historicalSheetId = scoresheet.activeSheet.id;

      // Incoming remote sync for another live sheet
      const incomingRemote = createMockSheet('remote-table-update-01');
      incomingRemote.homeTeam.name = 'Remote Syncing Team';

      fixture.syncRemoteSheet(incomingRemote);

      // Historical view remains on the archived sheet
      expect(scoresheet.activeSheet.id).toBe(historicalSheetId);

      // But incoming remote sheet IS registered in fixtureStore liveSheets
      expect(fixture.liveSheets['remote-table-update-01']).toBeDefined();
      expect(fixture.liveSheets['remote-table-update-01'].homeTeam.name).toBe('Remote Syncing Team');
    });
  });
});
