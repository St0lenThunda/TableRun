/**
 * @file champsLeagueStore.ts
 * @description Backwards-compatible Facade Store for the Champ's 8-Ball League Suite.
 *
 * Decomposed under Milestone 1 (R2) into:
 * - useChampsScoresheetStore: Active match lifecycle, rack scores, badges, subs, dual-captain approvals.
 * - useChampsHistoricalStore: Historical scorebook (Weeks 1-9), past sheets, season stats.
 * - useChampsFixtureStore: Venue table count, multi-table concurrent live sheets, fixture routing.
 *
 * This facade aggregates all 3 sub-stores, re-exports all 11 state refs (with two-way toRef binding),
 * 2 getters, and 29 actions, maintaining Pinia $subscribe reactivity for syncService.ts via an
 * internal reactive revision bridge.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { ref, computed, toRef } from 'vue';
import { useChampsScoresheetStore } from './champsScoresheetStore';
import { useChampsHistoricalStore } from './champsHistoricalStore';
import { useChampsFixtureStore } from './champsFixtureStore';
import type {
  ChampMatchSheet,
  LeaguePlayer,
  RackAchievements,
  LeagueRackMatchup,
  LineupAuditLogEntry,
} from '../types';

export const useChampsLeagueStore = defineStore('champsLeague', () => {
  // Instantiate underlying sub-stores
  const scoresheetStore = useChampsScoresheetStore();
  const historicalStore = useChampsHistoricalStore();
  const fixtureStore = useChampsFixtureStore();

  /**
   * Internal reactive revision counter.
   * Pinia's $subscribe watches mutations to the store's own $state.
   * Whenever any sub-store mutates, we increment _syncRevision to trigger
   * all facade $subscribe listeners (e.g. syncService.ts) automatically.
   */
  const _syncRevision = ref<number>(0);

  scoresheetStore.$subscribe(() => {
    _syncRevision.value++;
    if (scoresheetStore.activeSheet && !historicalStore.isHistoricalView) {
      fixtureStore.registerLiveSheet(scoresheetStore.activeSheet);
    }
    useChampsLeagueStore().$patch((state: any) => {
      state._syncRevision++;
    });
  });
  historicalStore.$subscribe(() => {
    _syncRevision.value++;
    useChampsLeagueStore().$patch((state: any) => {
      state._syncRevision++;
    });
  });
  fixtureStore.$subscribe(() => {
    _syncRevision.value++;
    useChampsLeagueStore().$patch((state: any) => {
      state._syncRevision++;
    });
  });

  // ==========================================
  // 1. Two-Way State References (toRef)
  // ==========================================
  // Scoresheet store state
  const isOpen = toRef(scoresheetStore, 'isOpen');
  const viewMode = toRef(scoresheetStore, 'viewMode');
  const activeViewTab = toRef(scoresheetStore, 'activeViewTab');
  const activeRackSelection = toRef(scoresheetStore, 'activeRackSelection');
  const activeSheet = toRef(scoresheetStore, 'activeSheet');
  const pendingLineupProposal = toRef(scoresheetStore, 'pendingLineupProposal');

  // Historical store state
  const isHistoricalView = toRef(historicalStore, 'isHistoricalView');
  const isScorebookEditUnlocked = toRef(historicalStore, 'isScorebookEditUnlocked');
  const historicalReturnSheet = toRef(historicalStore, 'historicalReturnSheet');
  const seasonStats = toRef(historicalStore, 'seasonStats');

  // Fixture store state
  const venueTableCount = toRef(fixtureStore, 'venueTableCount');
  const liveSheets = toRef(fixtureStore, 'liveSheets');

  // ==========================================
  // 2. Computed Getters
  // ==========================================
  const currentMatchup = computed<LeagueRackMatchup | null>(() => scoresheetStore.currentMatchup);
  const lineupAuditLog = computed<LineupAuditLogEntry[]>(() => scoresheetStore.lineupAuditLog);

  // ==========================================
  // 3. Delegated Actions: Scoresheet Lifecycle
  // ==========================================
  const openModal = (): void => scoresheetStore.openModal();
  const closeModal = (): void => scoresheetStore.closeModal();
  const setViewMode = (mode: 'matrix' | 'drawer'): void => scoresheetStore.setViewMode(mode);
  const setActiveViewTab = (tab: 'scorecard' | 'standings' | 'shooters' | 'awards'): void =>
    scoresheetStore.setActiveViewTab(tab);
  const selectRack = (roundIndex: number, rackIndex: number): void =>
    scoresheetStore.selectRack(roundIndex, rackIndex);
  const closeDrawer = (): void => scoresheetStore.closeDrawer();
  const updateRackScore = (
    roundIndex: number,
    rackIndex: number,
    homeScore: number | null,
    awayScore: number | null,
  ): void => scoresheetStore.updateRackScore(roundIndex, rackIndex, homeScore, awayScore);
  const toggleBadge = (
    roundIndex: number,
    rackIndex: number,
    team: 'home' | 'away',
    badgeKey: keyof RackAchievements,
  ): void => scoresheetStore.toggleBadge(roundIndex, rackIndex, team, badgeKey);
  const updatePlayer = (
    team: 'home' | 'away',
    playerIndex: number,
    name: string,
    handicap: number,
  ): void => scoresheetStore.updatePlayer(team, playerIndex, name, handicap);
  const substitutePlayer = (
    team: 'home' | 'away',
    playerIndex: number,
    player: LeaguePlayer,
  ): void => scoresheetStore.substitutePlayer(team, playerIndex, player);
  const substituteMidMatch = (
    team: 'home' | 'away',
    slotIndex: number,
    enteringPlayer: LeaguePlayer,
    effectiveRoundNumber: number = 3,
    reason: string = 'Mid-match player substitution',
  ): void =>
    scoresheetStore.substituteMidMatch(team, slotIndex, enteringPlayer, effectiveRoundNumber, reason);
  const updateTeamName = (team: 'home' | 'away', name: string): void =>
    scoresheetStore.updateTeamName(team, name);
  const signSheet = (team: 'home' | 'away', signatureData: string): void =>
    scoresheetStore.signSheet(team, signatureData);
  const submitOfficialMatch = (): void => scoresheetStore.submitOfficialMatch();
  const clearSignatures = (): void => scoresheetStore.clearSignatures();
  const loadDemoSheet = (): void => scoresheetStore.loadDemoSheet();
  const resetSheet = (): void => scoresheetStore.resetSheet();
  const persistSheet = (): void => {
    scoresheetStore.persistSheet();
    if (scoresheetStore.activeSheet && !historicalStore.isHistoricalView) {
      fixtureStore.registerLiveSheet(scoresheetStore.activeSheet);
    }
  };
  const flushPersistImmediately = (): void => {
    scoresheetStore.flushPersistImmediately();
    if (scoresheetStore.activeSheet && !historicalStore.isHistoricalView) {
      fixtureStore.registerLiveSheet(scoresheetStore.activeSheet);
    }
  };

  // Dual-captain lineup reordering
  const proposeLineupReorder = (
    team: 'home' | 'away',
    newOrder: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    initiatedBy?: string,
    note?: string,
  ): void => scoresheetStore.proposeLineupReorder(team, newOrder, initiatedBy, note);
  const approveLineup = (
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ): boolean => scoresheetStore.approveLineup(captainRole, captainName, signatureData);
  const approveBothLineups = (sharedSignerName?: string): boolean =>
    scoresheetStore.approveBothLineups(sharedSignerName);
  const rejectLineupProposal = (): void => scoresheetStore.rejectLineupProposal();

  // ==========================================
  // 4. Delegated Actions: Historical & Season
  // ==========================================
  const viewHistoricalScoresheet = (fixtureOrMatchId: string): Promise<boolean> =>
    historicalStore.viewHistoricalScoresheet(fixtureOrMatchId);
  const unlockSheetForEditing = (): void => historicalStore.unlockSheetForEditing();
  const exitHistoricalView = (): void => historicalStore.exitHistoricalView();
  const autoFillOpponentScores = (primarySide: 'home' | 'away'): void =>
    scoresheetStore.autoFillOpponentScores(primarySide);
  const promoteSubToPermanentRoster = (
    teamName: string,
    playerName: string,
    handicap: number,
  ): void => historicalStore.promoteSubToPermanentRoster(teamName, playerName, handicap);

  // ==========================================
  // 5. Delegated Actions: Multi-Table Fixtures & Sync
  // ==========================================
  const setVenueTableCount = (count: number): void => fixtureStore.setVenueTableCount(count);
  const addLeagueTable = (): number => fixtureStore.addLeagueTable();
  const removeLeagueTable = (): number => fixtureStore.removeLeagueTable();
  const setSheetTableNumber = (tableNum: number | null): void =>
    fixtureStore.setSheetTableNumber(tableNum);
  const startNewScoresheet = (
    homeQuery: string | number,
    awayQuery: string | number,
    date?: string,
    customHomePlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    customAwayPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    fixtureId?: string,
    weekNumber?: number,
    tableNumber?: number | null,
  ): void =>
    fixtureStore.startNewScoresheet(
      homeQuery,
      awayQuery,
      date,
      customHomePlayers,
      customAwayPlayers,
      fixtureId,
      weekNumber,
      tableNumber,
    );
  const switchActiveFixture = (fixtureId: string): Promise<boolean> =>
    fixtureStore.switchActiveFixture(fixtureId);
  const reassignFixtureTable = (fixtureId: string, newTable: number): boolean =>
    fixtureStore.reassignFixtureTable(fixtureId, newTable);
  const syncRemoteSheet = (remoteSheet: ChampMatchSheet): void =>
    fixtureStore.syncRemoteSheet(remoteSheet);

  return {
    _syncRevision,
    isOpen,
    viewMode,
    activeViewTab,
    venueTableCount,
    setVenueTableCount,
    addLeagueTable,
    removeLeagueTable,
    setSheetTableNumber,
    reassignFixtureTable,
    activeSheet,
    liveSheets,
    seasonStats,
    activeRackSelection,
    currentMatchup,
    pendingLineupProposal,
    lineupAuditLog,
    openModal,
    closeModal,
    setViewMode,
    setActiveViewTab,
    selectRack,
    closeDrawer,
    updateRackScore,
    autoFillOpponentScores,
    toggleBadge,
    updatePlayer,
    substitutePlayer,
    substituteMidMatch,
    promoteSubToPermanentRoster,
    updateTeamName,
    signSheet,
    submitOfficialMatch,
    clearSignatures,
    loadDemoSheet,
    resetSheet,
    startNewScoresheet,
    switchActiveFixture,
    proposeLineupReorder,
    approveLineup,
    approveBothLineups,
    rejectLineupProposal,
    persistSheet,
    flushPersistImmediately,
    syncRemoteSheet,
    isHistoricalView,
    isScorebookEditUnlocked,
    historicalReturnSheet,
    viewHistoricalScoresheet,
    unlockSheetForEditing,
    exitHistoricalView,
  };
});
