/**
 * @file champsLeagueStore.ts
 * @description Pinia state management store for the Champ's 8-Ball League Addon Package.
 *
 * Implements the Single Source of Truth (SSOT) for active league match sheets,
 * real-time score propagation, modal visibility, mobile drawer navigation,
 * and persistent local caching.
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { ChampMatchSheet, LeagueTeam, RackAchievements, LeaguePlayer, LineupChangeProposal } from '../types';
import {
  createDefaultChampMatchSheet,
  createChampsPhotoDemoSheet,
  recalculateMatchSheet,
} from '../engine/champsLeagueEngine';
import {
  createLineupProposal,
  recordCaptainApproval,
  isProposalFullyApproved,
  applyApprovedLineup,
  executeMidMatchSubstitution,
} from '../engine/champsLineupEngine';
import { useChampsDuesStore } from './champsDuesStore';
import { createChampsPhotoSeasonDemo } from '../engine/champsSeasonEngine';
import { autoPopulateMatchSheet } from '../engine/champsRosterPopulationEngine';
import { getChampsSeasonSchedule } from '../engine/champsScheduleEngine';
import {
  getCanonicalHistoricalSheet,
  getCanonicalSheetsForWeek,
} from '../engine/champsHistoricalSheetsEngine';
import { db } from '../../../db';
import type { LeagueSeasonStats } from '../types';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsLeague');
const STORAGE_KEY = 'tablerun_champ_league_active_sheet';
const STORAGE_KEY_TABLE_COUNT = 'tablerun_champs_venue_table_count';

/**
 * Loads persisted venue table count or defaults to 3 tables.
 * "Most times it's 3, but it has been up to 5".
 */
function loadPersistedTableCount(): number {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_TABLE_COUNT);
      if (raw) {
        const parsed = parseInt(raw, 10);
        if (parsed >= 3 && parsed <= 8) return parsed;
      }
    } catch {
      // Fallback
    }
  }
  return 3;
}

export const useChampsLeagueStore = defineStore('champsLeague', () => {
  const isOpen = ref<boolean>(false);
  const viewMode = ref<'matrix' | 'drawer'>('matrix');
  const activeViewTab = ref<'scorecard' | 'standings' | 'shooters' | 'awards'>('scorecard');
  const venueTableCount = ref<number>(loadPersistedTableCount());

  // Currently selected rack for mobile quick-score entry (null if drawer is closed)
  const activeRackSelection = ref<{ roundIndex: number; rackIndex: number } | null>(null);

  // Initialize active match sheet (load from localStorage or default)
  const activeSheet = ref<ChampMatchSheet>(loadStoredSheet());

  // Active sheets for all concurrent tables in the venue (keyed by fixtureId or sheet.id)
  const liveSheets = ref<Record<string, ChampMatchSheet>>({});
  if (activeSheet.value) {
    const initialKey = activeSheet.value.fixtureId || activeSheet.value.id;
    if (initialKey) {
      liveSheets.value[initialKey] = activeSheet.value;
    }
  }

  // Historical review state
  const isHistoricalView = ref<boolean>(false);
  const historicalReturnSheet = ref<ChampMatchSheet | null>(null);

  // Initialize seasonal stats with the real-world photo demo
  const seasonStats = ref<LeagueSeasonStats>(createChampsPhotoSeasonDemo());

  /**
   * Loads persisted sheet from localStorage or initializes default blank sheet.
   */
  function loadStoredSheet(): ChampMatchSheet {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return recalculateMatchSheet(parsed);
        }
      } catch (err) {
        logger.warn('Failed to parse cached league sheet', err);
      }
    }

    // Default blank teams
    const defaultHome: LeagueTeam = {
      name: 'Home Team',
      players: [
        { id: 'h1', name: 'Alex', handicap: 7 },
        { id: 'h2', name: 'Spank', handicap: 8 },
        { id: 'h3', name: 'Craig', handicap: 7 },
      ],
    };

    const defaultAway: LeagueTeam = {
      name: 'Away Team',
      players: [
        { id: 'a1', name: 'Tony', handicap: 6 },
        { id: 'a2', name: 'Logan', handicap: 6 },
        { id: 'a3', name: 'Kyle', handicap: 6 },
      ],
    };

    return createDefaultChampMatchSheet(defaultHome, defaultAway);
  }

  /**
   * Persists active sheet state to localStorage and Dexie IndexedDB.
   */
  function persistSheet(): void {
    if (isHistoricalView.value) {
      // Never overwrite live sheet storage while browsing historical records
      return;
    }
    const key = activeSheet.value.fixtureId || activeSheet.value.id;
    if (key) {
      liveSheets.value[key] = activeSheet.value;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(activeSheet.value));
      } catch (err) {
        logger.error('Failed to save league sheet to localStorage', err);
      }
    }
    // Also persist to Dexie TableRunDB
    try {
      if (db?.leagueMatchSheets && activeSheet.value?.id) {
        db.leagueMatchSheets.put(JSON.parse(JSON.stringify(activeSheet.value))).catch((err) => {
          logger.warn('Failed to cache league match sheet in Dexie', err);
        });
      }
    } catch {
      // In-memory fallback
    }
  }

  /**
   * Opens a historical scoresheet for review weeks later (read-only mode).
   * Backs up current active sheet so user can seamlessly return to tonight's live match.
   *
   * @param fixtureOrMatchId - e.g. "W8-T2" or sheet ID
   */
  async function viewHistoricalScoresheet(fixtureOrMatchId: string): Promise<boolean> {
    // 1. Check local Dexie storage
    try {
      if (db?.leagueMatchSheets) {
        const fromDb = await db.leagueMatchSheets.get(fixtureOrMatchId);
        if (fromDb) {
          if (!isHistoricalView.value) {
            historicalReturnSheet.value = JSON.parse(JSON.stringify(activeSheet.value));
          }
          activeSheet.value = fromDb;
          isHistoricalView.value = true;
          isOpen.value = true;
          return true;
        }
      }
    } catch (err) {
      logger.warn('Failed to query Dexie for historical sheet', err);
    }

    // 2. Fall back to pre-seeded canonical division history (Weeks 1 - 9)
    const canonical = getCanonicalHistoricalSheet(fixtureOrMatchId);
    if (canonical) {
      if (!isHistoricalView.value) {
        historicalReturnSheet.value = JSON.parse(JSON.stringify(activeSheet.value));
      }
      activeSheet.value = canonical;
      isHistoricalView.value = true;
      isOpen.value = true;
      return true;
    }

    return false;
  }

  /**
   * Exits historical review mode and restores tonight's live match sheet.
   */
  function exitHistoricalView(): void {
    if (historicalReturnSheet.value) {
      activeSheet.value = historicalReturnSheet.value;
      historicalReturnSheet.value = null;
    } else {
      activeSheet.value = loadStoredSheet();
    }
    isHistoricalView.value = false;
  }

  /**
   * Opens the Champ's League modal dialog.
   */
  function openModal(): void {
    isOpen.value = true;
    logger.info('Champ League Scorecard opened');
  }

  /**
   * Closes the modal and deselects the quick-score drawer.
   */
  function closeModal(): void {
    isOpen.value = false;
    activeRackSelection.value = null;
  }

  /**
   * Toggles between the Full Sheet Matrix and the Mobile Quick-Score Drawer.
   */
  function setViewMode(mode: 'matrix' | 'drawer'): void {
    viewMode.value = mode;
  }

  /**
   * Selects an individual rack for quick-score drawer input.
   *
   * @param roundIndex - Index of round (0..3)
   * @param rackIndex - Index of rack within round (0..2)
   */
  function selectRack(roundIndex: number, rackIndex: number): void {
    activeRackSelection.value = { roundIndex, rackIndex };
    viewMode.value = 'drawer';
  }

  /**
   * Clears rack selection and closes the mobile entry drawer.
   */
  function closeDrawer(): void {
    activeRackSelection.value = null;
    viewMode.value = 'matrix';
  }

  /**
   * Currently active matchup object based on `activeRackSelection`.
   */
  const currentMatchup = computed(() => {
    if (!activeRackSelection.value) return null;
    const { roundIndex, rackIndex } = activeRackSelection.value;
    const round = activeSheet.value.rounds[roundIndex];
    if (!round) return null;
    return round.matchups[rackIndex] || null;
  });

  /**
   * Updates scores for a specific rack and immediately recalculates all sheet totals.
   *
   * @param roundIndex - 0..3
   * @param rackIndex - 0..2
   * @param homeScore - Points (0..10)
   * @param awayScore - Points (0..10)
   */
  function updateRackScore(
    roundIndex: number,
    rackIndex: number,
    homeScore: number | null,
    awayScore: number | null,
  ): void {
    const round = activeSheet.value.rounds[roundIndex];
    if (!round) return;
    const matchup = round.matchups[rackIndex];
    if (!matchup) return;

    matchup.homeScore = homeScore;
    matchup.awayScore = awayScore;

    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
  }

  /**
   * Toggles an achievement badge (10-0, ERO, 8OB) for a player in a specific rack.
   *
   * @param roundIndex - 0..3
   * @param rackIndex - 0..2
   * @param team - 'home' or 'away'
   * @param badgeKey - Key of the badge to toggle
   */
  function toggleBadge(
    roundIndex: number,
    rackIndex: number,
    team: 'home' | 'away',
    badgeKey: keyof RackAchievements,
  ): void {
    const round = activeSheet.value.rounds[roundIndex];
    if (!round) return;
    const matchup = round.matchups[rackIndex];
    if (!matchup) return;

    const badges = team === 'home' ? matchup.homeBadges : matchup.awayBadges;
    badges[badgeKey] = !badges[badgeKey];

    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
  }

  /**
   * Updates a player's name or handicap.
   *
   * @param team - 'home' or 'away'
   * @param playerIndex - 0, 1, or 2
   * @param name - New display name
   * @param handicap - Numerical handicap rating
   */
  function updatePlayer(
    team: 'home' | 'away',
    playerIndex: number,
    name: string,
    handicap: number,
  ): void {
    const targetTeam = team === 'home' ? activeSheet.value.homeTeam : activeSheet.value.awayTeam;
    if (targetTeam.players[playerIndex]) {
      targetTeam.players[playerIndex].name = name;
      targetTeam.players[playerIndex].handicap = Math.max(1, Math.min(10, handicap));
      activeSheet.value = recalculateMatchSheet(activeSheet.value);
      persistSheet();
    }
  }

  /**
   * Substitutes a new player or sub into a team's active 3-player match lineup slot.
   * Recalculates team total handicap and per-round differential points automatically.
   *
   * @param team - 'home' or 'away'
   * @param playerIndex - Lineup slot index (0, 1, or 2)
   * @param player - The substitute or roster player to insert
   */
  function substitutePlayer(
    team: 'home' | 'away',
    playerIndex: number,
    player: LeaguePlayer,
  ): void {
    const targetTeam = team === 'home' ? activeSheet.value.homeTeam : activeSheet.value.awayTeam;
    if (targetTeam.players[playerIndex]) {
      targetTeam.players[playerIndex] = {
        id: player.id || `sub-${Date.now()}`,
        name: player.name,
        handicap: Math.max(1, Math.min(10, player.handicap)),
        isSub: player.isSub ?? false,
      };
      activeSheet.value = recalculateMatchSheet(activeSheet.value);
      persistSheet();
      logger.info(
        `Substituted ${player.name} (Hdcp ${player.handicap}) into ${team} team Slot ${playerIndex + 1}`,
      );
    }
  }

  /**
   * Executes a mid-match shooter substitution starting from a specific round.
   * Preserves all scores and handicaps for prior completed rounds, while updating
   * subsequent rounds with the incoming player (e.g. Logan replacing Bud).
   *
   * @param team - 'home' or 'away'
   * @param slotIndex - 0, 1, or 2
   * @param enteringPlayer - The incoming shooter
   * @param effectiveRoundNumber - Round number where the sub enters (1..4)
   * @param reason - Explanation for captain audit log
   */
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
    persistSheet();
    logger.info(
      `Substituted ${enteringPlayer.name} into ${team} Slot ${slotIndex + 1} starting Round ${effectiveRoundNumber} (${reason})`,
    );
  }

  /**
   * Promotes a substitute player to official permanent team roster status.
   * Updates seasonal rosters and registers the $25 upgrade fee in the dues ledger.
   *
   * @param teamName - Official team name
   * @param playerName - Substitute player name
   * @param handicap - Official handicap rating
   */
  function promoteSubToPermanentRoster(
    teamName: string,
    playerName: string,
    handicap: number,
  ): void {
    const roster = seasonStats.value.teamRosters.find(
      (r) => r.teamName.toLowerCase() === teamName.toLowerCase(),
    );
    const teamNumber = roster?.teamNumber ?? 1;

    if (roster) {
      const existingMember = roster.members.find(
        (m) => m.playerName.toLowerCase() === playerName.toLowerCase(),
      );
      if (existingMember) {
        existingMember.handicap = handicap;
      } else {
        roster.members.push({
          playerName,
          totalPoints: 0,
          totalGamesPlayed: 0,
          totalWins: 0,
          ero: 0,
          eightOnBreak: 0,
          tenZero: 0,
          totalFeats: 0,
          handicap,
          winPercentage: 0,
        });
      }
    }

    const duesStore = useChampsDuesStore();
    duesStore.recordPlayerPayment(
      teamNumber,
      playerName,
      25,
      'CASH',
      undefined,
      `Promoted sub to permanent roster: ${playerName} ($25.00 upgrade dues)`,
      'PLAYER_START',
    );

    logger.info(
      `Promoted sub ${playerName} to permanent roster for ${teamName} (Team #${teamNumber})`,
    );
  }

  /**
   * Updates a team's display name.
   */
  function updateTeamName(team: 'home' | 'away', name: string): void {
    if (team === 'home') {
      activeSheet.value.homeTeam.name = name;
    } else {
      activeSheet.value.awayTeam.name = name;
    }
    persistSheet();
  }

  /**
   * Saves a captain's digital signature.
   */
  function signSheet(team: 'home' | 'away', signatureData: string): void {
    if (team === 'home') {
      activeSheet.value.homeCaptainSignature = signatureData;
    } else {
      activeSheet.value.awayCaptainSignature = signatureData;
    }
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
    logger.info(`Captains signature saved for ${team} team`);
  }

  /**
   * Clears signatures allowing further edits.
   */
  function clearSignatures(): void {
    activeSheet.value.homeCaptainSignature = null;
    activeSheet.value.awayCaptainSignature = null;
    activeSheet.value = recalculateMatchSheet(activeSheet.value);
    persistSheet();
  }

  /**
   * Loads the real-world photo demo match sheet into the store.
   */
  function loadDemoSheet(): void {
    activeSheet.value = createChampsPhotoDemoSheet();
    pendingLineupProposal.value = null;
    persistSheet();
    logger.info('Loaded real-world Champ League photo demo preset');
  }

  /**
   * Resets active sheet to a clean blank state.
   */
  function resetSheet(): void {
    const defaultHome: LeagueTeam = {
      name: 'Home Team',
      players: [
        { id: 'h1', name: 'Alex', handicap: 7 },
        { id: 'h2', name: 'Spank', handicap: 8 },
        { id: 'h3', name: 'Craig', handicap: 7 },
      ],
    };

    const defaultAway: LeagueTeam = {
      name: 'Away Team',
      players: [
        { id: 'a1', name: 'Tony', handicap: 6 },
        { id: 'a2', name: 'Logan', handicap: 6 },
        { id: 'a3', name: 'Kyle', handicap: 6 },
      ],
    };

    activeSheet.value = createDefaultChampMatchSheet(defaultHome, defaultAway);
    activeRackSelection.value = null;
    pendingLineupProposal.value = null;
    persistSheet();
  }

  /**
   * Starts a new official scoresheet with automatically populated teams,
   * player rosters, and handicap ratings from the official league stats.
   *
   * @param homeQuery - Team name (e.g. "Da Pooligans") or team number (e.g. 6)
   * @param awayQuery - Team name (e.g. "Alpha Cues") or team number (e.g. 7)
   * @param date - Optional match date string (YYYY-MM-DD)
   */
  function startNewScoresheet(
    homeQuery: string | number,
    awayQuery: string | number,
    date?: string,
    customHomePlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    customAwayPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    fixtureId?: string,
    weekNumber?: number,
    tableNumber?: number | null,
  ): void {
    // If fixtureId already exists in liveSheets, switch to it rather than wiping ongoing match
    if (fixtureId && liveSheets.value[fixtureId]) {
      activeSheet.value = liveSheets.value[fixtureId];
      isHistoricalView.value = false;
      activeRackSelection.value = null;
      persistSheet();
      return;
    }

    activeSheet.value = autoPopulateMatchSheet(
      homeQuery,
      awayQuery,
      date,
      customHomePlayers,
      customAwayPlayers,
      fixtureId,
      weekNumber,
      tableNumber,
    );
    isHistoricalView.value = false;
    activeRackSelection.value = null;
    pendingLineupProposal.value = null;
    persistSheet();
    logger.info(`Started new scoresheet automatically populated for ${homeQuery} vs ${awayQuery}`);
  }

  /**
   * Sets the active sub-tab view (e.g. scorecard, standings, top shooters, awards).
   */
  function setActiveViewTab(tab: 'scorecard' | 'standings' | 'shooters' | 'awards'): void {
    activeViewTab.value = tab;
  }

  /**
   * Active pending lineup change proposal, or null if lineups are locked/current.
   */
  const pendingLineupProposal = ref<LineupChangeProposal | null>(
    activeSheet.value.pendingLineupProposal || null,
  );

  /**
   * Audit trail of all approved lineup reorders for this match.
   */
  const lineupAuditLog = computed(
    () => activeSheet.value.lineupAuditLog || [],
  );

  /**
   * Drafts a new lineup reorder proposal.
   * Does NOT modify the active roster immediately — enters pending state awaiting both captains' approval.
   *
   * @param team - 'home' or 'away'
   * @param newOrder - Reordered 3-player list
   * @param initiatedBy - Name of the captain or role drafting the change
   * @param note - Optional explanation
   */
  function proposeLineupReorder(
    team: 'home' | 'away',
    newOrder: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    initiatedBy?: string,
    note?: string,
  ): void {
    const proposal = createLineupProposal(
      activeSheet.value,
      team,
      { [team]: newOrder },
      initiatedBy || (team === 'home' ? 'Home Captain' : 'Away Captain'),
      note,
    );

    pendingLineupProposal.value = proposal;
    activeSheet.value.pendingLineupProposal = proposal;
    persistSheet();
    logger.info(`Drafted lineup reorder proposal for ${team} team: awaiting dual captain sign-off`);
  }

  /**
   * Signs off on the pending lineup proposal as either Home or Away captain.
   * If both captains have signed off, the reordered roster is automatically applied to the match sheet.
   *
   * @param captainRole - 'home' or 'away'
   * @param captainName - Display name of the approving captain
   * @param signatureData - Optional digital canvas signature URL
   */
  function approveLineup(
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ): boolean {
    if (!pendingLineupProposal.value) return false;

    const currentProposal = pendingLineupProposal.value;
    const name = captainName || (captainRole === 'home' ? activeSheet.value.homeTeam.players[0]?.name : activeSheet.value.awayTeam.players[0]?.name) || 'Captain';

    const updatedProposal = recordCaptainApproval(
      currentProposal,
      captainRole,
      name,
      signatureData,
    );

    // If both captains have now approved, immediately apply the changes
    if (isProposalFullyApproved(updatedProposal)) {
      activeSheet.value = applyApprovedLineup(activeSheet.value, updatedProposal);
      pendingLineupProposal.value = null;
      persistSheet();
      logger.info('Lineup reorder approved by both captains and successfully applied to match sheet');
      return true;
    } else {
      pendingLineupProposal.value = updatedProposal;
      activeSheet.value.pendingLineupProposal = updatedProposal;
      persistSheet();
      logger.info(`Recorded ${captainRole} captain approval for lineup proposal`);
      return false;
    }
  }

  /**
   * Cancels and discards the pending lineup change proposal, restoring original order.
   */
  function rejectLineupProposal(): void {
    pendingLineupProposal.value = null;
    activeSheet.value.pendingLineupProposal = null;
    persistSheet();
    logger.info('Pending lineup proposal cancelled and discarded');
  }

  /**
   * Approves the pending lineup proposal for both teams simultaneously.
   * Convenient when both team captains are collaborating poolside on a single shared device.
   *
   * @param sharedSignerName - Optional name of the signer/captain executing the mutual signoff
   * @returns True if both approvals successfully applied the lineup to the match sheet
   */
  function approveBothLineups(sharedSignerName?: string): boolean {
    if (!pendingLineupProposal.value) return false;
    approveLineup('home', sharedSignerName || activeSheet.value.homeCaptain?.name || 'Home Captain');
    return approveLineup('away', sharedSignerName || activeSheet.value.awayCaptain?.name || 'Away Captain');
  }

  /**
   * Switches the active scorecard view to a specified fixture (e.g. "W10-T1", "W10-T2", "W10-T3").
   * Backs up current sheet and cleanly transitions activeSheet to the selected table.
   *
   * @param fixtureId - Official fixture identifier (e.g. "W10-T2")
   */
  async function switchActiveFixture(fixtureId: string): Promise<boolean> {
    if (!fixtureId) return false;
    // 1. If already on this fixture, exit historical view if active and return true
    if (activeSheet.value.fixtureId === fixtureId && !isHistoricalView.value) {
      return true;
    }

    // 2. Persist current sheet first
    persistSheet();
    isHistoricalView.value = false;

    // 3. Check in-memory liveSheets
    if (liveSheets.value[fixtureId]) {
      activeSheet.value = liveSheets.value[fixtureId];
      activeRackSelection.value = null;
      persistSheet();
      return true;
    }

    // 4. Check Dexie
    try {
      if (db?.leagueMatchSheets) {
        const fromDb = await db.leagueMatchSheets.get(fixtureId);
        if (fromDb) {
          activeSheet.value = recalculateMatchSheet(fromDb);
          liveSheets.value[fixtureId] = activeSheet.value;
          activeRackSelection.value = null;
          persistSheet();
          return true;
        }
      }
    } catch (err) {
      logger.warn(`Failed to load fixture ${fixtureId} from Dexie`, err);
    }

    // 5. Check if it's an official canonical historical sheet
    const hist = getCanonicalHistoricalSheet(fixtureId);
    if (hist) {
      activeSheet.value = hist;
      isHistoricalView.value = true;
      activeRackSelection.value = null;
      return true;
    }

    // 6. Look up in schedule and auto-populate
    const schedule = getChampsSeasonSchedule(venueTableCount.value);
    for (const week of schedule.weeks) {
      for (const fix of week.fixtures) {
        if (fix.id === fixtureId && !fix.isBye) {
          const sheet = autoPopulateMatchSheet(
            fix.homeTeamName,
            fix.awayTeamName,
            week.date,
            undefined,
            undefined,
            fix.id,
            week.weekNumber,
            fix.tableNumber,
          );
          activeSheet.value = sheet;
          liveSheets.value[fixtureId] = sheet;
          activeRackSelection.value = null;
          persistSheet();
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Defensive merge of remote league match sheet from paired director or secondary device.
   * Updates in-memory activeSheet (if matches current fixture) and stores in liveSheets.
   * Prevents Table 2 updates from clobbering Table 1 scorecards.
   *
   * @param remoteSheet - Remote ChampMatchSheet payload
   */
  function syncRemoteSheet(remoteSheet: ChampMatchSheet): void {
    if (!remoteSheet || !remoteSheet.rounds) return;
    const recalculated = recalculateMatchSheet(remoteSheet);
    const key = recalculated.fixtureId || recalculated.id;

    // Update the multi-table live collection
    liveSheets.value[key] = recalculated;
    if (recalculated.fixtureId) {
      liveSheets.value[recalculated.fixtureId] = recalculated;
    }
    if (recalculated.id) {
      liveSheets.value[recalculated.id] = recalculated;
    }

    // Put in Dexie so offline-first SSOT holds across all tables
    try {
      if (db?.leagueMatchSheets && recalculated.id) {
        db.leagueMatchSheets.put(JSON.parse(JSON.stringify(recalculated))).catch(() => {});
      }
    } catch {
      // In-memory fallback
    }

    // Only update activeSheet if this incoming sheet is the one currently in view
    const isCurrentActive =
      (recalculated.fixtureId && recalculated.fixtureId === activeSheet.value.fixtureId) ||
      recalculated.id === activeSheet.value.id;

    if (isCurrentActive) {
      activeSheet.value = recalculated;
      persistSheet();
      logger.info(`[ChampsLeague] Applied remote sheet sync to ACTIVE sheet: ${recalculated.homeTeam.name} vs ${recalculated.awayTeam.name} (${key})`);
    } else {
      logger.info(`[ChampsLeague] Cached remote sheet sync for secondary table: ${recalculated.homeTeam.name} vs ${recalculated.awayTeam.name} (${key})`);
    }
  }

  /**
   * Sets the venue table capacity (default 3, adjustable up to 5 or more).
   * Persists to localStorage and re-evaluates active table clamping.
   *
   * @param count - Available venue tables (e.g. 3, 4, 5)
   */
  function setVenueTableCount(count: number): void {
    const validCount = Math.max(3, Math.min(8, Math.round(count)));
    venueTableCount.value = validCount;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY_TABLE_COUNT, String(validCount));
      } catch {}
    }

    // If active sheet tableNumber exceeds the new capacity, clamp it
    if (activeSheet.value.tableNumber && activeSheet.value.tableNumber > validCount) {
      activeSheet.value.tableNumber = validCount;
      persistSheet();
    }
    logger.info(`[ChampsLeague] Venue table capacity updated to ${validCount} tables.`);
  }

  /**
   * Reassigns the active match sheet to a specific table (e.g. Table 1 to 5).
   *
   * @param tableNum - Destination table number (1 to venueTableCount)
   */
  function setSheetTableNumber(tableNum: number | null): void {
    activeSheet.value.tableNumber = tableNum;
    const oldKey = activeSheet.value.fixtureId || activeSheet.value.id;
    if (activeSheet.value.weekNumber && tableNum) {
      activeSheet.value.fixtureId = `W${activeSheet.value.weekNumber}-T${tableNum}`;
    }
    const newKey = activeSheet.value.fixtureId || activeSheet.value.id;
    if (oldKey && oldKey !== newKey && liveSheets.value[oldKey]) {
      delete liveSheets.value[oldKey];
    }
    liveSheets.value[newKey] = activeSheet.value;
    persistSheet();
    logger.info(`[ChampsLeague] Active match table reassigned to Table ${tableNum || 'TBD'}.`);
  }

  return {
    isOpen,
    viewMode,
    activeViewTab,
    venueTableCount,
    setVenueTableCount,
    setSheetTableNumber,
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
    toggleBadge,
    updatePlayer,
    substitutePlayer,
    substituteMidMatch,
    promoteSubToPermanentRoster,
    updateTeamName,
    signSheet,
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
    syncRemoteSheet,
    isHistoricalView,
    viewHistoricalScoresheet,
    exitHistoricalView,
  };
});
