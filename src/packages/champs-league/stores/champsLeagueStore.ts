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
import type { LeagueSeasonStats } from '../types';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsLeague');
const STORAGE_KEY = 'tablerun_champ_league_active_sheet';

export const useChampsLeagueStore = defineStore('champsLeague', () => {
  const isOpen = ref<boolean>(false);
  const viewMode = ref<'matrix' | 'drawer'>('matrix');
  const activeViewTab = ref<'scorecard' | 'standings' | 'shooters' | 'awards'>('scorecard');

  // Currently selected rack for mobile quick-score entry (null if drawer is closed)
  const activeRackSelection = ref<{ roundIndex: number; rackIndex: number } | null>(null);

  // Initialize active match sheet (load from localStorage or default)
  const activeSheet = ref<ChampMatchSheet>(loadStoredSheet());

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
   * Persists active sheet state to localStorage.
   */
  function persistSheet(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(activeSheet.value));
      } catch (err) {
        logger.error('Failed to save league sheet to localStorage', err);
      }
    }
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
  ): void {
    activeSheet.value = autoPopulateMatchSheet(
      homeQuery,
      awayQuery,
      date,
      customHomePlayers,
      customAwayPlayers,
    );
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
   * Defensive merge of remote league match sheet from paired director or secondary device.
   * Updates in-memory activeSheet and persists locally.
   *
   * @param remoteSheet - Remote ChampMatchSheet payload
   */
  function syncRemoteSheet(remoteSheet: ChampMatchSheet): void {
    if (!remoteSheet || !remoteSheet.rounds) return;
    activeSheet.value = recalculateMatchSheet(remoteSheet);
    persistSheet();
    logger.info(`[ChampsLeague] Applied remote sheet sync: ${remoteSheet.homeTeam.name} vs ${remoteSheet.awayTeam.name}`);
  }

  return {
    isOpen,
    viewMode,
    activeViewTab,
    activeSheet,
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
    proposeLineupReorder,
    approveLineup,
    rejectLineupProposal,
    syncRemoteSheet,
  };
});
