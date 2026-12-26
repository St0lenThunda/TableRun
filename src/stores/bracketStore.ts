/**
 * @file bracketStore.ts
 * @description Pinia state management store for the TableRun Bracket Elimination Engine.
 * Serves as the Single Source of Truth (SSOT) for the active tournament, player rosters,
 * match progression states, and local persistence in Dexie.js (IndexedDB).
 */

import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';
import { usePayoutStore } from './payoutStore';
import { useTableStore } from './tableStore';
import type {
  Tournament,
  Player,
  Match,
  BracketRound,
  BracketFormat,
  BracketTab,
  GameDiscipline,
} from '../types/bracket';
import {
  generateTournamentBracket,
  recordMatchScore,
  updateMatchLiveScore,
  swapMatchParticipants,
  assignMatchParticipantSlot,
  substituteTournamentPlayer,
  syncCompletedFeeders,
  updatePlayerRosterDetails,
  shufflePlayers,
  DEFAULT_DEMO_PLAYERS,
  groupWinnersRounds,
  groupLosersRounds,
  filterFinalsMatches,
  filterReadyQueue,
  filterInProgressMatches,
  calculateTournamentProgress,
  buildTournamentModel,
  type GeneratedBracketResult,
} from '../engine/bracket';
import { db, toPlainRecord } from '../db';
import { logger } from '../utils/logger';
import { claimChannelWithPin, generateCreatorPin, regenerateOwnChannelId, setOwnChannelId } from '../services/syncChannel';
import { t as translate, formatDisciplineLabel } from '../i18n';

export { DEFAULT_DEMO_PLAYERS };

export const useBracketStore = defineStore('bracket', () => {
  // ==========================================
  // STATE (SSOT)
  // ==========================================
  const activeTournament = ref<Tournament | null>(null);
  const players = ref<Player[]>([]);
  const matches = ref<Match[]>([]);
  const selectedMatch = ref<Match | null>(null);
  const isScoreModalOpen = ref(false);
  const isRosterModalOpen = ref(false);
  const isPreFlightReviewOpen = ref(false);
  const pendingSlotSwap = ref<{ matchId: string; slot: 1 | 2; playerName: string } | null>(null);
  const activeBracketTab = ref<BracketTab>('WINNERS');
  const notificationMessage = ref<string | null>(null);
  const deviceCreatorToken = ref<string | null>(null);
  let notificationTimeoutId: ReturnType<typeof setTimeout> | null = null;

  /** Clears active notification message and cancels auto-dismiss timer */
  function clearNotification(): void {
    if (notificationTimeoutId) {
      clearTimeout(notificationTimeoutId);
      notificationTimeoutId = null;
    }
    notificationMessage.value = null;
  }

  /** Sets a temporary notification message that auto-dismisses after durationMs (default 4000ms) */
  function showNotification(msg: string, durationMs = 4000): void {
    clearNotification();
    notificationMessage.value = msg;
    if (durationMs > 0) {
      notificationTimeoutId = setTimeout(() => {
        notificationMessage.value = null;
        notificationTimeoutId = null;
      }, durationMs);
    }
  }

  // Safety watcher: auto-dismiss if notificationMessage is set directly from external stores or actions
  watch(notificationMessage, (newMsg) => {
    if (notificationTimeoutId) {
      clearTimeout(notificationTimeoutId);
      notificationTimeoutId = null;
    }
    if (newMsg) {
      notificationTimeoutId = setTimeout(() => {
        notificationMessage.value = null;
        notificationTimeoutId = null;
      }, 4000);
    }
  }, { flush: 'sync' });

  // ==========================================
  // COMPUTED PROPERTIES
  // ==========================================

  const winnersRounds = computed<BracketRound[]>(() => groupWinnersRounds(matches.value, activeTournament.value?.format));
  const losersRounds = computed<BracketRound[]>(() => groupLosersRounds(matches.value));
  const finalsMatches = computed<Match[]>(() => filterFinalsMatches(matches.value));

  const readyQueue = computed<Match[]>(() => filterReadyQueue(matches.value));
  const inProgressMatches = computed<Match[]>(() => filterInProgressMatches(matches.value));

  const progressStats = computed(() => calculateTournamentProgress(matches.value));
  const completedMatchesCount = computed<number>(() => progressStats.value.completed);
  const playableMatchesTotal = computed<number>(() => progressStats.value.playable);
  const progressPercent = computed<number>(() => progressStats.value.percent);

  /** Crowned champion player if tournament completed */
  const champion = computed<Player | null>(() =>
    activeTournament.value?.championId ? players.value.find((p) => p.id === activeTournament.value?.championId) ?? null : null
  );

  /** Runner-up player */
  const runnerUp = computed<Player | null>(() =>
    activeTournament.value?.runnerUpId ? players.value.find((p) => p.id === activeTournament.value?.runnerUpId) ?? null : null
  );

  /**
   * Determines whether there is a genuinely active, resumable tournament in progress.
   * Excludes completed tournaments and untouched 0-match auto-seeded demo brackets
   * so the Landing Page never nags visitors about a stale or finished bracket.
   */
  const hasResumableTournament = computed<boolean>(() => {
    const t = activeTournament.value;
    if (!t || matches.value.length === 0) return false;
    if (t.status === 'COMPLETED' || !!champion.value) return false;
    const isUntouchedDemo =
      (t.id.startsWith('demo-') || t.name === 'TableRun Open Championship') &&
      completedMatchesCount.value === 0 &&
      inProgressMatches.value.length === 0;
    if (isUntouchedDemo) return false;
    return true;
  });

  /**
   * Whether this browser / device is the verified creator of the active tournament.
   * Only the creator holds reset permissions and primary admin capabilities.
   */
  const isCurrentDeviceCreator = computed<boolean>(() => {
    if (!activeTournament.value) return false;
    const tourney = activeTournament.value;
    const storedToken =
      deviceCreatorToken.value ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(`tablerun_creator_${tourney.id}`) : null);

    if (tourney.creatorLocked) return !!storedToken;
    if (!tourney.creatorToken) return true;
    return !!storedToken && storedToken === tourney.creatorToken;
  });

  /** Whether the current session has permission to record scores and assign tables */
  const canEditMatches = computed<boolean>(() => isCurrentDeviceCreator.value);

  // ==========================================
  // ACTIONS
  // ==========================================

  /**
   * Loads the existing active tournament, players, and matches from IndexedDB (Dexie).
   * Prevents page refreshes from wiping active tournament progress.
   */
  async function loadActiveTournament(): Promise<boolean> {
    try {
      const allTourneys = await db.tournaments.toArray();
      if (!allTourneys.length) return false;

      // Pick the most recent tournament
      allTourneys.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
      const tourney = allTourneys[0];
      const tourneyMatches = await db.matches.where('tournamentId').equals(tourney.id).toArray();
      const allPlayers = await db.players.toArray();

      if (tourneyMatches.length > 0) {
        const repaired = syncCompletedFeeders(tourneyMatches);
        if (repaired.length > 0) {
          await db.matches.bulkPut(repaired);
        }
        activeTournament.value = tourney;
        matches.value = tourneyMatches;
        players.value = allPlayers;

        if (typeof localStorage !== 'undefined' && tourney.creatorToken) {
          const storedToken = localStorage.getItem(`tablerun_creator_${tourney.id}`);
          if (storedToken) {
            deviceCreatorToken.value = storedToken;
          }
        }
        logger.info(`Restored active tournament "${tourney.name}" with ${tourneyMatches.length} matches from Dexie.`);
        return true;
      }
      return false;
    } catch (err) {
      logger.error('Failed to load active tournament from Dexie', err);
      return false;
    }
  }

  /**
   * Replaces in-memory bracket state with a remote snapshot received from sync.
   *
   * @param snapshot - Received state snapshot
   */
  function applyRemoteSnapshot(snapshot: {
    tournament?: Tournament | null;
    matches?: Match[];
    players?: Player[];
  }): void {
    if (!snapshot) return;
    if (snapshot.tournament !== undefined) activeTournament.value = snapshot.tournament;
    if (snapshot.matches) matches.value = snapshot.matches;
    if (snapshot.players) players.value = snapshot.players;
  }

  /**
   * Internal helper to commit and persist tournament, roster, and bracket matches.
   */
  async function commitTournamentState(
    newTournament: Tournament,
    roster: Player[],
    bracketResult: GeneratedBracketResult,
    bannerMsg: string
  ): Promise<void> {
    deviceCreatorToken.value = newTournament.creatorToken ?? null;
    if (typeof localStorage !== 'undefined' && newTournament.creatorToken) {
      localStorage.setItem(`tablerun_creator_${newTournament.id}`, newTournament.creatorToken);
    }
    activeTournament.value = newTournament;
    players.value = roster;
    matches.value = bracketResult.matches;
    activeBracketTab.value = 'WINNERS';
    notificationMessage.value = bannerMsg;

    try {
      await db.tournaments.put(toPlainRecord(newTournament));
      await db.players.bulkPut(toPlainRecord(roster));
      await db.matches.bulkPut(toPlainRecord(bracketResult.matches));
      logger.info(`Committed tournament "${newTournament.name}" to Dexie.`);
    } catch (err) {
      logger.error('Failed to persist tournament to Dexie', err);
    }
  }

  /**
   * Initializes or resets a demo tournament with realistic pool hall data.
   *
   * @param format - Single or Double Elimination
   * @param count - Participant count (e.g. 8, 16, 30)
   * @param discipline - 8-Ball, 9-Ball, or 10-Ball
   * @param raceTo - Default race (e.g. 3)
   */
  async function initDemoTournament(
    format: BracketFormat = 'DOUBLE_ELIMINATION',
    count: number = 8,
    discipline: GameDiscipline = '8-BALL',
    raceTo: number = 3
  ): Promise<void> {
    const selectedPlayers = DEFAULT_DEMO_PLAYERS.slice(0, count);
    const discLabel = formatDisciplineLabel(discipline, translate);
    const formatLabel =
      format === 'DOUBLE_ELIMINATION'
        ? translate('bracket.notifications.doubleElimName')
        : translate('bracket.notifications.singleElimName');
    const newTournament = buildTournamentModel({
      id: `tourney-${Date.now()}`,
      name:
        count === 30
          ? translate('bracket.notifications.demoTourneyName30', { discipline: discLabel })
          : translate('bracket.notifications.demoTourneyName', { discipline: discLabel }),
      format,
      discipline,
      defaultRaceTo: raceTo,
      creatorPin: '8888',
    });

    const bracketResult = generateTournamentBracket(newTournament, selectedPlayers);
    await commitTournamentState(
      newTournament,
      selectedPlayers,
      bracketResult,
      translate('bracket.notifications.seededFormat', { count, format: formatLabel })
    );
  }

  /**
   * Creates a custom tournament with custom player roster, discipline, and rules.
   */
  async function createNewTournament(params: {
    name: string;
    format: BracketFormat;
    discipline: GameDiscipline;
    defaultRaceTo: number;
    handicapType?: 'NONE' | 'FARGO' | 'APA';
    trackFinancials?: boolean;
    entryFee?: number;
    customPlayers: Player[];
    creatorPin?: string;
    channelSlug?: string;
  }): Promise<void> {
    if (params.customPlayers.length < 2) {
      throw new Error('At least 2 players are required to generate a tournament bracket.');
    }

    // Bind to custom venue slug if provided, else assign a fresh random cue-sports slug
    if (params.channelSlug && params.channelSlug.trim()) {
      setOwnChannelId(params.channelSlug.trim());
    } else {
      regenerateOwnChannelId();
    }

    const discLabel = formatDisciplineLabel(params.discipline, translate);
    const formatLabel =
      params.format === 'DOUBLE_ELIMINATION'
        ? translate('bracket.notifications.doubleElimName')
        : translate('bracket.notifications.singleElimName');
    const newTournament = buildTournamentModel({
      id: `tourney-${Date.now()}`,
      name: params.name || translate('bracket.notifications.defaultTourneyName', { discipline: discLabel }),
      format: params.format,
      discipline: params.discipline,
      defaultRaceTo: params.defaultRaceTo,
      handicapType: params.handicapType,
      creatorPin: params.creatorPin || generateCreatorPin(),
      trackFinancials: params.trackFinancials,
      entryFee: params.entryFee,
    });

    const bracketResult = generateTournamentBracket(newTournament, params.customPlayers);
    await commitTournamentState(
      newTournament,
      params.customPlayers,
      bracketResult,
      translate('bracket.notifications.seededIntoFormat', {
        count: params.customPlayers.length,
        format: formatLabel,
      })
    );
  }

  /**
   * Opens the score recording modal for a given match.
   */
  function openScoreModal(match: Match): void {
    selectedMatch.value = match;
    isScoreModalOpen.value = true;
  }

  /**
   * Closes the score modal and deselects the match.
   */
  function closeScoreModal(): void {
    selectedMatch.value = null;
    isScoreModalOpen.value = false;
  }

  /**
   * Records final rack scores, progresses winners/losers, and syncs with Dexie DB.
   */
  async function submitMatchScore(matchId: string, score1: number, score2: number): Promise<void> {
    if (!activeTournament.value) return;
    try {
      const result = recordMatchScore(matches.value, matchId, score1, score2, activeTournament.value);
      if (result.tournamentUpdated) {
        Object.assign(activeTournament.value, result.tournamentUpdated);
      }
      try {
        if (result.tournamentUpdated) await db.tournaments.put(toPlainRecord(activeTournament.value));
        await db.matches.bulkPut(toPlainRecord(result.updatedMatches));
      } catch (dbErr) {
        logger.error('Failed to persist match scores to Dexie', dbErr);
      }
      notificationMessage.value = result.message;
      closeScoreModal();
      if (activeTournament.value.status === 'COMPLETED') {
        try {
          usePayoutStore().openModal('LEDGER');
        } catch {
          // Ignore if payout store is not active in isolated unit tests
        }
      }
      logger.info(`Match score recorded successfully: ${result.message}`);
    } catch (err) {
      logger.error('Failed to record match score', err);
      throw err;
    }
  }

  /**
   * Marks the active tournament COMPLETED after an early prize-pool split is paid out.
   */
  async function completeTournamentFromSplit(): Promise<void> {
    if (!activeTournament.value || activeTournament.value.status === 'COMPLETED') return;
    activeTournament.value.status = 'COMPLETED';
    activeTournament.value.updatedAt = new Date().toISOString();
    notificationMessage.value = translate('bracket.notifications.completedViaSplit');

    const updatedOpenMatches: Match[] = [];
    for (const m of matches.value) {
      if (m.status !== 'COMPLETED' && m.tableId) {
        m.tableId = null;
        updatedOpenMatches.push(m);
      }
    }
    try {
      const tableStore = useTableStore();
      for (const tbl of tableStore.tables) {
        if (tbl.currentMatchId) {
          await tableStore.unassignTable(tbl.id);
        }
      }
    } catch {
      // Ignore if table store is unavailable in isolated unit tests
    }

    try {
      await db.tournaments.put(toPlainRecord(activeTournament.value));
      if (updatedOpenMatches.length > 0) {
        await db.matches.bulkPut(toPlainRecord(updatedOpenMatches));
      }
    } catch (dbErr) {
      logger.error('Failed to persist split completion to Dexie', dbErr);
    }
  }

  /**
   * Updates in-progress rack scores in real time without concluding the match.
   */
  async function updateLiveScore(matchId: string, score1: number, score2: number): Promise<void> {
    try {
      const updatedMatch = updateMatchLiveScore(matches.value, matchId, score1, score2);
      try {
        await db.matches.put(toPlainRecord(updatedMatch));
      } catch (dbErr) {
        logger.error('Failed to persist live score to Dexie', dbErr);
      }
    } catch (err) {
      logger.error('Failed to update live match score', err);
    }
  }

  /**
   * Claims creator privileges on this device using the tournament's 4-digit Creator PIN.
   * If credentials were stripped for viewers, asks the backend to verify the PIN with rate limiting.
   */
  async function claimCreatorWithPin(
    pin: string
  ): Promise<{ ok: boolean; reason?: string; retryAfterSec?: number }> {
    if (!activeTournament.value) return { ok: false, reason: 'NOT_FOUND' };
    const trimmed = pin.trim();

    // 1. Direct local verification (creator device or demo)
    if (activeTournament.value.creatorPin && activeTournament.value.creatorToken) {
      if (trimmed === activeTournament.value.creatorPin) {
        deviceCreatorToken.value = activeTournament.value.creatorToken;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(`tablerun_creator_${activeTournament.value.id}`, activeTournament.value.creatorToken);
        }
        notificationMessage.value = translate('bracket.notifications.creatorVerified');
        return { ok: true };
      }
      return { ok: false, reason: 'INCORRECT_PIN' };
    }

    // 2. Server-side claim with rate limiting / lockout (when token was stripped for viewers)
    const remote = await claimChannelWithPin(trimmed);
    if (remote.ok) {
      deviceCreatorToken.value = remote.creatorToken;
      const tid = activeTournament.value.id || remote.tournamentId;
      if (typeof localStorage !== 'undefined' && tid) {
        localStorage.setItem(`tablerun_creator_${tid}`, remote.creatorToken);
      }
      notificationMessage.value = translate('bracket.notifications.creatorVerified');
      return { ok: true };
    }

    return { ok: false, reason: remote.reason, retryAfterSec: remote.retryAfterSec };
  }

  /**
   * Clears current tournament and resets state.
   * Strictly enforces that only the person/device who created the tournament has reset capabilities.
   *
   * @param pinOrToken - Optional creator PIN or token for cross-device authentication
   */
  async function resetTournament(pinOrToken?: string): Promise<boolean> {
    if (!activeTournament.value) return false;

    const isCreator = isCurrentDeviceCreator.value;
    const pinMatches = !!pinOrToken && (
      pinOrToken.trim() === (activeTournament.value.creatorPin || '8888') ||
      pinOrToken.trim() === activeTournament.value.creatorToken
    );

    if (!isCreator && !pinMatches) {
      logger.warn('[BracketStore] Reset rejected: device is not the tournament creator.');
      notificationMessage.value = translate('bracket.notifications.resetBlocked');
      return false;
    }

    const tid = activeTournament.value.id;
    try {
      await db.matches.where('tournamentId').equals(tid).delete();
      await db.tournaments.delete(tid);
    } catch (dbErr) {
      logger.error('Failed to clear tournament records in Dexie', dbErr);
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`tablerun_creator_${tid}`);
    }
    deviceCreatorToken.value = null;
    activeTournament.value = null;
    matches.value = [];
    players.value = [];
    selectedMatch.value = null;
    isScoreModalOpen.value = false;
    notificationMessage.value = translate('bracket.notifications.tournamentCleared');
    return true;
  }

  /**
   * Performs a random blind draw shuffle of the current player roster,
   * re-seeds the bracket, and updates the tournament draw.
   */
  async function shuffleTournamentDraw(): Promise<void> {
    if (!activeTournament.value || players.value.length < 2) return;

    // Shuffle players and re-assign seeds
    const randomized = shufflePlayers(players.value);
    players.value = randomized;

    // Regenerate tournament bracket
    const bracketResult = generateTournamentBracket(activeTournament.value, randomized);
    matches.value = bracketResult.matches;
    notificationMessage.value = translate('bracket.notifications.drawRandomized');

    // Persist to Dexie
    try {
      await db.players.bulkPut(toPlainRecord(randomized));
      await db.matches.bulkPut(toPlainRecord(bracketResult.matches));
      logger.info('Tournament draw randomized and saved to Dexie.');
    } catch (err) {
      logger.error('Failed to save randomized draw to Dexie', err);
    }
  }

  /** Initiates a manual slot swap for unstarted match competitor placement */
  function initiateSlotSwap(matchId: string, slot: 1 | 2, playerName: string): void {
    pendingSlotSwap.value = { matchId, slot, playerName };
    showNotification(
      translate('bracket.notifications.swapSelected', { player: playerName || translate('common.bye') })
    );
  }

  /** Cancels an in-flight slot swap */
  function cancelSlotSwap(): void {
    pendingSlotSwap.value = null;
    showNotification(translate('bracket.notifications.swapCancelled'), 2500);
  }

  /**
   * Completes a slot swap between the pending competitor slot and the target slot.
   */
  async function executeSlotSwap(targetMatchId: string, targetSlot: 1 | 2): Promise<{ success: boolean; error?: string }> {
    if (!pendingSlotSwap.value) {
      return { success: false, error: translate('bracket.notifications.noPendingSwap') };
    }

    const { matchId: sourceMatchId, slot: sourceSlot, playerName: sourceName } = pendingSlotSwap.value;
    const result = swapMatchParticipants(matches.value, sourceMatchId, sourceSlot, targetMatchId, targetSlot);

    if (!result.success) {
      showNotification(result.error || translate('bracket.notifications.swapFailed'));
      pendingSlotSwap.value = null;
      return result;
    }

    try {
      await db.matches.bulkPut(toPlainRecord(result.updatedMatches));
      logger.info(`Persisted ${result.updatedMatches.length} swapped matches to Dexie.`);
    } catch (err) {
      logger.error('Failed to persist swapped matches to Dexie', err);
    }

    showNotification(
      translate('bracket.notifications.swappedSlot', { player: sourceName || translate('bracket.slot') })
    );
    pendingSlotSwap.value = null;
    return { success: true };
  }

  /**
   * Directly assigns a roster player (or BYE / TBD) to a slot on any uncompleted match.
   */
  async function assignMatchSlot(
    matchId: string,
    slot: 1 | 2,
    playerId: string | null,
    isBye = false
  ): Promise<{ success: boolean; error?: string }> {
    const result = assignMatchParticipantSlot(matches.value, players.value, matchId, slot, playerId, isBye);
    if (!result.success) {
      showNotification(result.error || translate('bracket.notifications.slotUpdateFailed'));
      return result;
    }

    try {
      await db.matches.bulkPut(toPlainRecord(result.updatedMatches));
    } catch (err) {
      logger.error('Failed to persist updated match slot to Dexie', err);
    }

    return { success: true };
  }

  /**
   * Substitutes an unplayed tournament player with a new competitor (walk-in).
   */
  async function substitutePlayer(
    oldPlayerId: string,
    newDetails: { name: string; nickname?: string; fargoRate?: number; skillLevel?: number }
  ): Promise<{ success: boolean; error?: string }> {
    const result = substituteTournamentPlayer(players.value, matches.value, oldPlayerId, newDetails);
    if (!result.success) {
      showNotification(result.error || translate('bracket.notifications.subFailed'));
      return result;
    }

    players.value = result.updatedPlayers;
    try {
      await db.players.bulkPut(toPlainRecord(result.updatedPlayers));
      await db.matches.bulkPut(toPlainRecord(result.updatedMatches));
      logger.info(`Substituted player ${oldPlayerId} and persisted to Dexie.`);
    } catch (err) {
      logger.error('Failed to persist substituted player to Dexie', err);
    }

    showNotification(translate('bracket.notifications.playerSubstituted', { name: newDetails.name }));
    return { success: true };
  }

  /**
   * Updates an enrolled player's profile info (name, nickname, FargoRate) across roster and matches.
   */
  async function updatePlayerDetails(
    playerId: string,
    updates: { name?: string; nickname?: string; fargoRate?: number; skillLevel?: number }
  ): Promise<{ success: boolean; error?: string }> {
    const result = updatePlayerRosterDetails(players.value, matches.value, playerId, updates);
    if (!result.success) {
      showNotification(result.error || translate('bracket.notifications.updatePlayerFailed'));
      return result;
    }

    players.value = result.updatedPlayers;
    try {
      await db.players.bulkPut(result.updatedPlayers);
      await db.matches.bulkPut(result.updatedMatches);
      logger.info(`Updated player ${playerId} details in Dexie.`);
    } catch (err) {
      logger.error('Failed to persist updated player details to Dexie', err);
    }

    showNotification(
      translate('bracket.notifications.rosterUpdated', { name: updates.name || translate('common.player') })
    );
    return { success: true };
  }

  function openRosterModal(): void {
    isRosterModalOpen.value = true;
  }

  function closeRosterModal(): void {
    isRosterModalOpen.value = false;
  }

  function openPreFlightReview(): void {
    isPreFlightReviewOpen.value = true;
  }

  function closePreFlightReview(): void {
    isPreFlightReviewOpen.value = false;
  }

  return {
    // State
    activeTournament,
    players,
    matches,
    selectedMatch,
    isScoreModalOpen,
    isRosterModalOpen,
    isPreFlightReviewOpen,
    pendingSlotSwap,
    activeBracketTab,
    notificationMessage,
    clearNotification,
    showNotification,
    deviceCreatorToken,

    // Computeds
    winnersRounds,
    losersRounds,
    finalsMatches,
    readyQueue,
    inProgressMatches,
    completedMatchesCount,
    playableMatchesTotal,
    progressPercent,
    champion,
    runnerUp,
    hasResumableTournament,
    isCurrentDeviceCreator,
    canEditMatches,

    // Actions
    initDemoTournament,
    createNewTournament,
    shuffleTournamentDraw,
    initiateSlotSwap,
    cancelSlotSwap,
    executeSlotSwap,
    assignMatchSlot,
    substitutePlayer,
    updatePlayerDetails,
    openRosterModal,
    closeRosterModal,
    openPreFlightReview,
    closePreFlightReview,
    openScoreModal,
    closeScoreModal,
    updateLiveScore,
    submitMatchScore,
    completeTournamentFromSplit,
    claimCreatorWithPin,
    resetTournament,
    loadActiveTournament,
    applyRemoteSnapshot,
  };
});
