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
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from './useChampsCaptains';
import { resolveScheduledMatchupForTeam } from '../engine/champsRosterPopulationEngine';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsSession');
const SESSION_STORAGE_KEY = 'tablerun_champs_device_session';

export type ChampsDeviceRole = 'CAPTAIN' | 'PLAYER';

export interface ChampsDeviceSession {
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
  const isCaptain = computed(() => currentSession.value?.role === 'CAPTAIN');
  const isPlayer = computed(() => currentSession.value?.role === 'PLAYER');
  const sessionTeam = computed(() => currentSession.value?.team || null);
  const sessionPlayerName = computed(() => currentSession.value?.playerName || '');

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
  function selectLeagueTeamAndPopulate(teamName: string): 'home' | 'away' {
    const normalized = teamName.trim().toLowerCase();
    const currentHome = store.activeSheet.homeTeam.name.trim().toLowerCase();
    const currentAway = store.activeSheet.awayTeam.name.trim().toLowerCase();

    // If the team is already loaded on the active match sheet, preserve existing captains/scores
    if (currentHome === normalized) {
      return 'home';
    }
    if (currentAway === normalized) {
      return 'away';
    }

    // Otherwise, resolve the team's scheduled matchup and auto-populate both rosters & handicaps
    const resolved = resolveScheduledMatchupForTeam(teamName);
    store.startNewScoresheet(resolved.homeTeamName, resolved.awayTeamName, resolved.date);
    logger.info(
      `Auto-populated match lineup for ${resolved.homeTeamName} vs ${resolved.awayTeamName} (Week ${resolved.weekNumber})`,
    );
    return resolved.selectedSide;
  }

  /**
   * Claims Team Captaincy after accepting the responsibility warning.
   * Sets device role to CAPTAIN, updates the match sheet captain identity, and persists session.
   *
   * @param team - 'home' or 'away'
   * @param playerName - Display name of the captain
   * @param playerId - Optional player ID from team roster
   */
  function claimCaptainSession(
    team: 'home' | 'away',
    playerName: string,
    playerId?: string | null,
  ): void {
    const newSession: ChampsDeviceSession = {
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
    isTeamPickerOpen.value = false;

    logger.info(`Device claimed CAPTAIN responsibility for ${team}: ${playerName}`);
  }

  /**
   * Joins as a regular Team Player or Spectator.
   * Sets device role to PLAYER, granting access to the #player live match state layout.
   *
   * @param team - 'home' or 'away'
   * @param playerName - Display name of the player
   * @param playerId - Optional player ID from team roster
   */
  function joinAsPlayerSession(
    team: 'home' | 'away',
    playerName: string,
    playerId?: string | null,
  ): void {
    const newSession: ChampsDeviceSession = {
      team,
      playerName,
      playerId,
      role: 'PLAYER',
      claimedAt: new Date().toISOString(),
    };

    currentSession.value = newSession;
    persistSession(newSession);
    isTeamPickerOpen.value = false;

    logger.info(`Device joined as PLAYER for ${team}: ${playerName}`);
  }

  /**
   * Clears the current device session, allowing re-selection of team or player profile.
   */
  function clearSession(): void {
    currentSession.value = null;
    persistSession(null);
    isTeamPickerOpen.value = true;
    logger.info('Device champs session cleared');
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
