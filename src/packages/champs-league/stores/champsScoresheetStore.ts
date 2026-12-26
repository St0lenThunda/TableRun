/**
 * @file champsScoresheetStore.ts
 * @description Specialized leaf Pinia store managing active match scoresheet lifecycle.
 * Implements SSOT for active match sheet, 400ms debounced persistence, quick-score drawer,
 * player substitutions, mid-match substitutions, dual-captain approvals, and digital signatures.
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { getActiveChannelId } from '../../../services/syncChannel';
import { getNamespacedSheetKey } from '../../../leagues/storageKey';
import type {
  ChampMatchSheet,
  LeagueTeam,
  RackAchievements,
  LeaguePlayer,
  LeagueRackMatchup,
} from '../types';
import {
  createDefaultChampMatchSheet,
  createChampsPhotoDemoSheet,
  recalculateMatchSheet,
  inferOpponentRackScore,
  autoCompleteOpponentScores,
  toggleRackBadge,
} from '../engine/champsLeagueEngine';
import { executeMidMatchSubstitution } from '../engine/champsLineupEngine';
import { normalizeSheetTimestamp, stampSideTimestamp } from '../engine/champsSyncEngine';
import { useChampsLineupProposals } from '../composables/useChampsLineupProposals';
import { db } from '../../../db';
import { ensureLeagueSyncConnected } from '../../../services/syncService';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsScoresheet');

/** LocalStorage key for persisting tonight's active match sheet */
export const STORAGE_KEY_ACTIVE_SHEET = 'tablerun_champ_league_active_sheet';
const PERSIST_DEBOUNCE_MS = 400;

/** Default blank teams matching real-world 3-player league roster structure */
const DEFAULT_HOME_TEAM: LeagueTeam = {
  name: 'Home Team',
  players: [{ id: 'h1', name: 'Alex', handicap: 7 }, { id: 'h2', name: 'Spank', handicap: 8 }, { id: 'h3', name: 'Craig', handicap: 7 }],
};
const DEFAULT_AWAY_TEAM: LeagueTeam = {
  name: 'Away Team',
  players: [{ id: 'a1', name: 'Tony', handicap: 6 }, { id: 'a2', name: 'Logan', handicap: 6 }, { id: 'a3', name: 'Kyle', handicap: 6 }],
};

/** Loads active match sheet from localStorage or initializes a default blank sheet */
export function loadStoredSheet(): ChampMatchSheet {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_ACTIVE_SHEET);
      if (raw) return recalculateMatchSheet(JSON.parse(raw));
    } catch (err) {
      logger.warn('Failed to parse cached league sheet', err);
    }
  }
  return createDefaultChampMatchSheet(DEFAULT_HOME_TEAM, DEFAULT_AWAY_TEAM);
}

export const useChampsScoresheetStore = defineStore('champsScoresheet', () => {
  // --- 1. Reactive State ---
  /** Visibility of the Champ's League modal dialog */
  const isOpen = ref<boolean>(false);
  /** Layout mode: full matrix grid or mobile quick-score drawer */
  const viewMode = ref<'matrix' | 'drawer'>('matrix');
  /** Sub-tab view inside the scorecard modal */
  const activeViewTab = ref<'scorecard' | 'standings' | 'shooters' | 'awards'>('scorecard');
  /** Selected rack coordinates for quick-score drawer entry (null if drawer closed) */
  const activeRackSelection = ref<{ roundIndex: number; rackIndex: number } | null>(null);
  /** Active match scoresheet entity (Single Source of Truth) */
  const activeSheet = ref<ChampMatchSheet>(loadStoredSheet());
  /** Flag to disable persistence when viewing past/archived match records */
  const isHistoricalMode = ref<boolean>(false);

  // --- 2. Lineup Proposals Composable Pillar ---
  const lineup = useChampsLineupProposals(activeSheet, (flush) => {
    if (flush) flushPersistImmediately(true);
    else persistSheet(true);
  });

  // --- 3. Computed Getters ---
  /** Active matchup object based on activeRackSelection */
  const currentMatchup = computed<LeagueRackMatchup | null>(() => {
    if (!activeRackSelection.value) return null;
    const { roundIndex, rackIndex } = activeRackSelection.value;
    return activeSheet.value?.rounds?.[roundIndex]?.matchups?.[rackIndex] || null;
  });

  // --- 4. Debounced Persistence Engine ---
  let _debounceTimer: ReturnType<typeof setTimeout> | null = null;

  /** Synchronously stamps updatedAt and increments revision so immediate sync broadcasts are never stale */
  function bumpSheetRevision(): void {
    if (isHistoricalMode.value || activeSheet.value?.id?.startsWith('hist-')) return;
    const prevMs = normalizeSheetTimestamp(activeSheet.value.updatedAt);
    activeSheet.value.updatedAt = Math.max(Date.now(), prevMs + 1);
    activeSheet.value.revision = (activeSheet.value.revision || 0) + 1;
  }

  /** Internal persistence writing to localStorage and Dexie IndexedDB */
  function executePersist(isLocalMutation: boolean = true): void {
    if (_debounceTimer) {
      clearTimeout(_debounceTimer);
      _debounceTimer = null;
    }
    if (isHistoricalMode.value || activeSheet.value?.id?.startsWith('hist-')) return;

    if (isLocalMutation) {
      bumpSheetRevision();
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY_ACTIVE_SHEET, JSON.stringify(activeSheet.value));
      } catch (err) {
        logger.error('Failed to save league sheet to localStorage', err);
      }
    }
    try {
      if (db?.leagueMatchSheets && activeSheet.value?.id) {
        const channel = getActiveChannelId();
        const cloned = JSON.parse(JSON.stringify(activeSheet.value)) as ChampMatchSheet;
        cloned.channelId = channel;
        cloned.id = getNamespacedSheetKey(channel, cloned.fixtureId || cloned.id);
        db.leagueMatchSheets.put(cloned).catch(() => {});
      }
    } catch {
      // In-memory fallback
    }
  }

  /** Synchronously stamps revision (when local mutation) and schedules 400ms debounced storage flush */
  function persistSheet(isLocalMutation: boolean = true): void {
    if (isLocalMutation) {
      bumpSheetRevision();
    }
    if (_debounceTimer) clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(() => executePersist(false), PERSIST_DEBOUNCE_MS);
  }

  /** Immediately flushes any pending debounced persistence */
  function flushPersistImmediately(isLocalMutation: boolean = true): void {
    executePersist(isLocalMutation);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', () => flushPersistImmediately());
    window.addEventListener('pagehide', () => flushPersistImmediately());
  }

  // --- 4. Modal & Navigation Actions ---
  function openModal(): void {
    isOpen.value = true;
    if (typeof window !== 'undefined' && !import.meta.env?.VITEST) {
      ensureLeagueSyncConnected().catch(() => {});
    }
    logger.info('Champ League Scorecard opened');
  }

  function closeModal(): void {
    isOpen.value = false;
    activeRackSelection.value = null;
    flushPersistImmediately();
  }

  function setViewMode(mode: 'matrix' | 'drawer'): void {
    viewMode.value = mode;
  }

  function setActiveViewTab(tab: 'scorecard' | 'standings' | 'shooters' | 'awards'): void {
    activeViewTab.value = tab;
  }

  function selectRack(roundIndex: number, rackIndex: number): void {
    activeRackSelection.value = { roundIndex, rackIndex };
    viewMode.value = 'drawer';
  }

  function closeDrawer(): void {
    activeRackSelection.value = null;
    viewMode.value = 'matrix';
    flushPersistImmediately();
  }

  // --- 5. Scoresheet Mutation Actions ---
  /** Updates scores for a specific rack (inferring opponent score when only one side is supplied) and recalculates sheet totals */
  function updateRackScore(
    roundIndex: number,
    rackIndex: number,
    homeScore: number | null,
    awayScore: number | null,
  ): void {
    const round = activeSheet.value?.rounds?.[roundIndex];
    if (!round) return;
    const matchup = round.matchups?.[rackIndex];
    if (!matchup) return;

    let resolvedHome = homeScore;
    let resolvedAway = awayScore;
    if (resolvedHome !== null && resolvedAway === null) {
      resolvedAway = inferOpponentRackScore(resolvedHome, matchup.awayScore);
    } else if (resolvedAway !== null && resolvedHome === null) {
      resolvedHome = inferOpponentRackScore(resolvedAway, matchup.homeScore);
    }

    matchup.homeScore = resolvedHome;
    matchup.awayScore = resolvedAway;
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
  }

  /** Auto-fills inferred opponent scores across all racks based on one team's entered scores */
  function autoFillOpponentScores(primarySide: 'home' | 'away'): void {
    activeSheet.value = autoCompleteOpponentScores(activeSheet.value, primarySide);
    stampSideTimestamp(activeSheet.value, 'both');
    flushPersistImmediately(true);
  }

  /** Toggles an achievement badge (10-0, ERO, 8OB) for a player and keeps rack score consistent */
  function toggleBadge(
    roundIndex: number,
    rackIndex: number,
    team: 'home' | 'away',
    badgeKey: keyof RackAchievements,
  ): void {
    const matchup = activeSheet.value?.rounds?.[roundIndex]?.matchups?.[rackIndex];
    if (!matchup) return;
    toggleRackBadge(matchup, team, badgeKey);
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
  }

  /** Updates player name or handicap (clamped 1..10) */
  function updatePlayer(team: 'home' | 'away', playerIndex: number, name: string, handicap: number): void {
    const targetTeam = team === 'home' ? activeSheet.value.homeTeam : activeSheet.value.awayTeam;
    if (targetTeam?.players?.[playerIndex]) {
      targetTeam.players[playerIndex].name = name;
      targetTeam.players[playerIndex].handicap = Math.max(1, Math.min(10, handicap));
      stampSideTimestamp(activeSheet.value, team);
      activeSheet.value = recalculateMatchSheet(activeSheet.value);
      persistSheet();
    }
  }

  /** Substitutes a player into a team's active 3-player match lineup slot */
  function substitutePlayer(team: 'home' | 'away', playerIndex: number, player: LeaguePlayer): void {
    const targetTeam = team === 'home' ? activeSheet.value.homeTeam : activeSheet.value.awayTeam;
    if (targetTeam?.players?.[playerIndex]) {
      targetTeam.players[playerIndex] = {
        id: player.id || `sub-${Date.now()}`,
        name: player.name,
        handicap: Math.max(1, Math.min(10, player.handicap)),
        isSub: player.isSub ?? false,
      };
      stampSideTimestamp(activeSheet.value, team);
      activeSheet.value = recalculateMatchSheet(activeSheet.value);
      persistSheet();
      logger.info(`Substituted ${player.name} into ${team} Slot ${playerIndex + 1}`);
    }
  }

  /** Executes a mid-match shooter substitution starting from a specific round */
  function substituteMidMatch(
    team: 'home' | 'away',
    slotIndex: number,
    enteringPlayer: LeaguePlayer,
    effectiveRoundNumber: number = 3,
    reason: string = 'Mid-match player substitution',
  ): void {
    activeSheet.value = executeMidMatchSubstitution(
      activeSheet.value,
      team,
      slotIndex,
      enteringPlayer,
      effectiveRoundNumber,
      reason,
    );
    stampSideTimestamp(activeSheet.value, team);
    persistSheet();
    logger.info(`Substituted ${enteringPlayer.name} into ${team} Slot ${slotIndex + 1} R${effectiveRoundNumber}`);
  }

  /** Updates team display name */
  function updateTeamName(team: 'home' | 'away', name: string): void {
    if (team === 'home') activeSheet.value.homeTeam.name = name;
    else activeSheet.value.awayTeam.name = name;
    persistSheet();
  }

  /** Saves captain digital signature */
  function signSheet(team: 'home' | 'away', signatureData: string): void {
    if (team === 'home') {
      activeSheet.value.homeCaptainSignature = signatureData;
    } else {
      activeSheet.value.awayCaptainSignature = signatureData;
    }
    stampSideTimestamp(activeSheet.value, team);
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    flushPersistImmediately();
  }

  /** Clears digital signatures */
  function clearSignatures(): void {
    activeSheet.value.homeCaptainSignature = null;
    activeSheet.value.awayCaptainSignature = null;
    activeSheet.value.submittedAt = null;
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    flushPersistImmediately();
  }

  /** Submits the signed official match sheet, stamping submittedAt and flushing immediately */
  function submitOfficialMatch(): void {
    activeSheet.value.submittedAt = new Date().toISOString();
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    flushPersistImmediately(true);
  }

  /** Loads the real-world photo demo match preset */
  function loadDemoSheet(): void {
    activeSheet.value = createChampsPhotoDemoSheet();
    lineup.clearProposal();
    flushPersistImmediately(true);
    logger.info('Loaded real-world Champ League photo demo preset');
  }

  /** Resets active sheet to a clean blank state */
  function resetSheet(): void {
    activeSheet.value = createDefaultChampMatchSheet(DEFAULT_HOME_TEAM, DEFAULT_AWAY_TEAM);
    activeRackSelection.value = null;
    lineup.clearProposal();
    flushPersistImmediately(true);
  }

  /** Explicitly sets active sheet state */
  function setActiveSheet(sheet: ChampMatchSheet, options?: { skipPersist?: boolean }): void {
    activeSheet.value = recalculateMatchSheet(sheet);
    lineup.setProposal(sheet.pendingLineupProposal || null);
    if (!options?.skipPersist && !sheet.id?.startsWith('hist-') && !isHistoricalMode.value) {
      persistSheet(false);
    }
  }

  /** Sets whether historical review mode is active */
  function setHistoricalMode(enabled: boolean): void {
    isHistoricalMode.value = enabled;
  }

  return {
    isOpen,
    viewMode,
    activeViewTab,
    activeRackSelection,
    activeSheet,
    pendingLineupProposal: lineup.pendingLineupProposal,
    isHistoricalMode,
    currentMatchup,
    lineupAuditLog: lineup.lineupAuditLog,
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
    updateTeamName,
    signSheet,
    submitOfficialMatch,
    clearSignatures,
    loadDemoSheet,
    resetSheet,
    setActiveSheet,
    setHistoricalMode,
    proposeLineupReorder: lineup.proposeLineupReorder,
    approveLineup: lineup.approveLineup,
    approveBothLineups: lineup.approveBothLineups,
    rejectLineupProposal: lineup.rejectLineupProposal,
    persistSheet,
    flushPersistImmediately,
    loadStoredSheet,
  };
});
