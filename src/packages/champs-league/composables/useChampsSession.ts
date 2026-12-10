/**
 * @file useChampsSession.ts
 * @description Composable Pillar managing individual device session, team affiliation,
 * and role permissions (Captain vs Player/Viewer) for Champ's 8-Ball League.
 *
 * Implements:
 * 1. Device identity persistence via localStorage ('tablerun_champs_device_session').
 * 2. Captain role determination: First 2 to claim receive scoring responsibility.
 * 3. Player role determination: Subsequent teammates receive the read-only #player layout.
 * 4. Seamless profile switching and team re-picking.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from './useChampsCaptains';
import {
  normalizeLeagueTeamKey,
  resolveScheduledMatchupForTeam,
} from '../engine/champsRosterPopulationEngine';
import { stampSideTimestamp } from '../engine/champsSyncEngine';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsSession');
const SESSION_STORAGE_KEY = 'tablerun_champs_device_session';

export type ChampsDeviceRole = 'CAPTAIN' | 'PLAYER';

export interface ChampsDeviceSession {
  fixtureId?: string | null;
  tableNumber?: number | null;
  team: 'home' | 'away';
  playerName: string;
  playerId?: string | null;
  role: ChampsDeviceRole;
  claimedAt: string;
}

// Global reactive singleton for device session
const currentSession = ref<ChampsDeviceSession | null>(loadPersistedSession());
const isTeamPickerOpen = ref<boolean>(false);

/**
 * Loads persisted device session from localStorage if available.
 */
function loadPersistedSession(): ChampsDeviceSession | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ChampsDeviceSession;
  } catch (err) {
    logger.warn('Failed to load persisted champs session', err);
    return null;
  }
}

/**
 * Persists session state to localStorage.
 */
function persistSession(session: ChampsDeviceSession | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (session) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (err) {
    logger.error('Failed to persist champs session', err);
  }
}

export function useChampsSession() {
  const store = useChampsLeagueStore();
  const { claim: captainClaim } = useChampsCaptains();

  const session = computed(() => currentSession.value);
  const hasSession = computed(() => currentSession.value !== null);
  const isPlayer = computed(() => currentSession.value?.role === 'PLAYER');
  const sessionTeam = computed(() => currentSession.value?.team || null);
  const sessionPlayerName = computed(() => currentSession.value?.playerName || '');
  const isCaptainOfAnyFixture = computed(() => currentSession.value?.role === 'CAPTAIN');
  const myCaptainFixtureId = computed(() => currentSession.value?.fixtureId || null);
  const myCaptainTableNumber = computed(() => currentSession.value?.tableNumber || null);

  /**
   * Explicit semantic aliases for device operator identity.
   * Decouples "Who's holding this device?" from starting lineup Slots 1, 2, 3.
   */
  const deviceOperatorName = computed(() => currentSession.value?.playerName || '');
  const deviceRole = computed<ChampsDeviceRole | null>(() => currentSession.value?.role || null);
  const claimedTeamSide = computed<'home' | 'away' | null>(() => currentSession.value?.team || null);

  /**
   * Evaluates if this device is authorized as CAPTAIN for the current active match sheet.
   * If the captain is on Table 1 and switches to Table 2 (e.g. spectator or score checking),
   * isCaptain evaluates to false for Table 2 to prevent accidental cross-table score edits.
   */
  const isCaptain = computed(() => {
    if (currentSession.value?.role !== 'CAPTAIN') return false;
    if (!currentSession.value?.fixtureId || !store.activeSheet?.fixtureId) {
      return true;
    }
    return currentSession.value.fixtureId === store.activeSheet.fixtureId;
  });

  /**
   * Returns true if the device is currently viewing the table fixture they are assigned to.
   */
  const isViewingOwnTable = computed(() => {
    if (!currentSession.value?.fixtureId || !store.activeSheet?.fixtureId) return true;
    return currentSession.value.fixtureId === store.activeSheet.fixtureId;
  });

  /**
   * Checks whether a specific team already has an established captain in the active match sheet.
   *
   * @param team - 'home' or 'away'
   * @returns boolean
   */
  function isTeamCaptainEstablished(team: 'home' | 'away'): boolean {
    const captain = team === 'home' ? store.activeSheet.homeCaptain : store.activeSheet.awayCaptain;
    return Boolean(captain && captain.name && captain.name.trim().length > 0);
  }

  /**
   * Returns the display name of the existing captain for a team, if any.
   *
   * @param team - 'home' or 'away'
   */
  function getTeamCaptainName(team: 'home' | 'away'): string | null {
    const captain = team === 'home' ? store.activeSheet.homeCaptain : store.activeSheet.awayCaptain;
    return captain?.name || null;
  }

  /**
   * Selects a league team by name and automatically populates the official match
   * lineup and handicaps if that team is not already loaded on the active scoresheet.
   *
   * Why: When a player or captain opens #league and picks their team from the League
   * Team Picker, the match sheet should immediately populate their 3-player lineup
   * and their scheduled opponent's lineup without wiping an already-active match
   * if the second captain or a teammate is joining the same fixture.
   *
   * @param teamName - Official league team name (e.g. "The Spank Bankers")
   * @returns 'home' | 'away' indicating which side of the populated sheet the team occupies
   */
  function selectLeagueTeamAndPopulate(teamName: string, matchDate?: string): 'home' | 'away' {
    const resolved = resolveScheduledMatchupForTeam(teamName, matchDate);
    const resolvedFixtureId = `W${resolved.weekNumber}-T${resolved.tableNumber || 1}`;
    const targetKey = normalizeLeagueTeamKey(teamName);
    const currentHomeKey = normalizeLeagueTeamKey(store.activeSheet.homeTeam.name);
    const currentAwayKey = normalizeLeagueTeamKey(store.activeSheet.awayTeam.name);

    // Preserve active sheet only if the team AND selected match date (when specified) match
    const dateMatches = !matchDate || store.activeSheet.date === resolved.date;
    if (dateMatches && currentHomeKey === targetKey) {
      return 'home';
    }
    if (dateMatches && currentAwayKey === targetKey) {
      return 'away';
    }

    store.startNewScoresheet(
      resolved.homeTeamName,
      resolved.awayTeamName,
      resolved.date,
      undefined,
      undefined,
      resolvedFixtureId,
      resolved.weekNumber,
      resolved.tableNumber,
    );
    logger.info(
      `Auto-populated match lineup for ${resolved.homeTeamName} vs ${resolved.awayTeamName} (Week ${resolved.weekNumber}, ${resolved.date})`,
    );
    return resolved.selectedSide;
  }

  /**
   * Claims Team Captaincy after accepting the responsibility warning.
   * Sets device role to CAPTAIN, binds fixtureId & tableNumber, updates the match sheet captain identity, and persists session.
   *
   * @param team - 'home' or 'away'
   * @param playerName - Display name of the captain
   * @param playerId - Optional player ID from team roster
   * @param fixtureId - Optional fixture ID (defaults to active sheet fixtureId)
   * @param tableNumber - Optional table number (defaults to active sheet tableNumber)
   * @param closePicker - Whether to close the team picker modal (defaults to true; set to false when advancing to lineup builder)
   */
  function claimCaptainSession(
    team: 'home' | 'away',
    playerName: string,
    playerId?: string | null,
    fixtureId?: string | null,
    tableNumber?: number | null,
    closePicker: boolean = true,
  ): void {
    const resolvedFixture = fixtureId || store.activeSheet.fixtureId || null;
    const resolvedTable = tableNumber ?? store.activeSheet.tableNumber ?? null;
    const newSession: ChampsDeviceSession = {
      fixtureId: resolvedFixture,
      tableNumber: resolvedTable,
      team,
      playerName,
      playerId,
      role: 'CAPTAIN',
      claimedAt: new Date().toISOString(),
    };

    currentSession.value = newSession;
    persistSession(newSession);

    // Authorize on the match sheet SSOT
    captainClaim(team, playerName, playerId);
    if (closePicker) {
      isTeamPickerOpen.value = false;
    } else {
      isTeamPickerOpen.value = true;
    }

    logger.info(`Device claimed CAPTAIN responsibility for ${team} on ${resolvedFixture || 'active table'}: ${playerName}`);
  }

  /**
   * Joins as a regular Team Player or Spectator.
   * Sets device role to PLAYER, granting access to the #player live match state layout.
   *
   * @param team - 'home' or 'away'
   * @param playerName - Display name of the player
   * @param playerId - Optional player ID from team roster
   * @param fixtureId - Optional fixture ID (defaults to active sheet fixtureId)
   * @param tableNumber - Optional table number (defaults to active sheet tableNumber)
   * @param closePicker - Whether to close the team picker modal (defaults to true)
   */
  function joinAsPlayerSession(
    team: 'home' | 'away',
    playerName: string,
    playerId?: string | null,
    fixtureId?: string | null,
    tableNumber?: number | null,
    closePicker: boolean = true,
  ): void {
    const resolvedFixture = fixtureId || store.activeSheet.fixtureId || null;
    const resolvedTable = tableNumber ?? store.activeSheet.tableNumber ?? null;
    const newSession: ChampsDeviceSession = {
      fixtureId: resolvedFixture,
      tableNumber: resolvedTable,
      team,
      playerName,
      playerId,
      role: 'PLAYER',
      claimedAt: new Date().toISOString(),
    };

    currentSession.value = newSession;
    persistSession(newSession);
    if (closePicker) {
      isTeamPickerOpen.value = false;
    }

    logger.info(`Device joined as PLAYER for ${team} on ${resolvedFixture || 'active table'}: ${playerName}`);
  }

  /**
   * Clears the current device session and unassigns the device.
   * If releaseCaptain is true and this device was captain, frees up the captain slot on the match sheet.
   * Immediately opens the team picker so the device can start clean as a new device.
   *
   * @param releaseCaptain - Whether to also release this captain's claim on the active match sheet
   */
  function clearSession(releaseCaptain: boolean = true): void {
    if (releaseCaptain && currentSession.value?.role === 'CAPTAIN') {
      const team = currentSession.value.team;
      if (team === 'home' && store.activeSheet.homeCaptain?.name === currentSession.value.playerName) {
        store.activeSheet.homeCaptain = null;
        stampSideTimestamp(store.activeSheet, 'home');
      } else if (team === 'away' && store.activeSheet.awayCaptain?.name === currentSession.value.playerName) {
        store.activeSheet.awayCaptain = null;
        stampSideTimestamp(store.activeSheet, 'away');
      }
      store.flushPersistImmediately();
    }

    currentSession.value = null;
    persistSession(null);
    isTeamPickerOpen.value = true;
    logger.info('Device champs session cleared and unassigned');
  }

  function openTeamPicker(): void {
    isTeamPickerOpen.value = true;
  }

  function closeTeamPicker(): void {
    isTeamPickerOpen.value = false;
  }

  return {
    session,
    hasSession,
    isCaptain,
    isPlayer,
    sessionTeam,
    sessionPlayerName,
    deviceOperatorName,
    deviceRole,
    claimedTeamSide,
    isCaptainOfAnyFixture,
    myCaptainFixtureId,
    myCaptainTableNumber,
    isViewingOwnTable,
    isTeamPickerOpen,
    isTeamCaptainEstablished,
    getTeamCaptainName,
    selectLeagueTeamAndPopulate,
    claimCaptainSession,
    joinAsPlayerSession,
    clearSession,
    openTeamPicker,
    closeTeamPicker,
  };
}
