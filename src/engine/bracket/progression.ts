/**
 * @file progression.ts
 * @description Tournament match progression engine.
 * Handles recording rack scores, declaring winners/losers, updating match statuses,
 * advancing victors, routing losers in double elimination, and executing Grand Finals Reset logic.
 */

import type { Match, Tournament, Player } from '../../types/bracket';
import { randomUuid } from '../../utils/randomId';
import { logger } from '../../utils/logger';

/**
 * Result returned by the progression engine after recording a score.
 */
export interface MatchProgressionResult {
  /** The updated match entity */
  match: Match;
  /** All affected matches in the tournament bracket (e.g., target next matches) */
  updatedMatches: Match[];
  /** Updated tournament aggregate state if championship concluded */
  tournamentUpdated?: Partial<Tournament>;
  /** Notification message explaining what progression occurred */
  message: string;
}

/**
 * Routes a player into a destination match slot, activates the match if both competitors
 * are present, and recursively auto-advances the player if the opponent slot is a BYE.
 *
 * @param allMatches - Mutable array of all tournament matches
 * @param targetMatch - The match receiving the advancing player
 * @param slot - Slot index (1 or 2)
 * @param player - The player entering the match
 * @param updatedMatches - Accumulator of updated match references
 */
function routePlayerToMatch(
  allMatches: Match[],
  targetMatch: Match,
  slot: 1 | 2,
  player: Player,
  updatedMatches: Match[]
): void {
  if (slot === 1) {
    targetMatch.player1.player = player;
  } else {
    targetMatch.player2.player = player;
  }

  // If both players are now in place, mark the match READY
  if (targetMatch.player1.player && targetMatch.player2.player) {
    targetMatch.status = 'READY';
    if (!updatedMatches.includes(targetMatch)) updatedMatches.push(targetMatch);
    return;
  }

  // Check if the opponent slot is a BYE (isBye is true and player is null)
  const isOpponentBye =
    (slot === 1 && targetMatch.player2.isBye && !targetMatch.player2.player) ||
    (slot === 2 && targetMatch.player1.isBye && !targetMatch.player1.player);

  if (isOpponentBye) {
    targetMatch.status = 'BYE';
    targetMatch.winnerId = player.id;
    if (slot === 1) targetMatch.player1.isWinner = true;
    else targetMatch.player2.isWinner = true;
    if (!updatedMatches.includes(targetMatch)) updatedMatches.push(targetMatch);

    // Auto-advance player to the next match
    if (targetMatch.nextMatchId && targetMatch.nextMatchSlot) {
      const nextMatch = allMatches.find((m) => m.id === targetMatch.nextMatchId);
      if (nextMatch) {
        routePlayerToMatch(allMatches, nextMatch, targetMatch.nextMatchSlot, player, updatedMatches);
      }
    }
  } else {
    if (!updatedMatches.includes(targetMatch)) updatedMatches.push(targetMatch);
  }
}

/**
 * Records a match score and advances participants through the bracket tree.
 *
 * Billiards Rules & State Transitions:
 * 1. Checks that both player slots are filled.
 * 2. Compares rack scores to determine the victor.
 * 3. Marks the current match COMPLETED and logs completion time.
 * 4. Advances the winner to their designated `nextMatchId` slot.
 * 5. In Double Elimination, routes the loser into their `loserMatchId` slot.
 * 6. True Double Elimination Grand Finals Check:
 *    - If Winners Champion wins: Tournament COMPLETE.
 *    - If Losers Champion wins: GF-RESET match is armed and marked READY!
 *
 * @param allMatches - Mutable array of all tournament matches
 * @param matchId - Target match ID to record
 * @param score1 - Racks won by Player 1
 * @param score2 - Racks won by Player 2
 * @param tournament - The tournament aggregate model
 * @returns Details on updated matches and tournament state
 */
export function recordMatchScore(
  allMatches: Match[],
  matchId: string,
  score1: number,
  score2: number,
  tournament: Tournament
): MatchProgressionResult {
  const match = allMatches.find((m) => m.id === matchId);
  if (!match) {
    throw new Error(`Match with ID "${matchId}" not found in tournament bracket.`);
  }

  const p1 = match.player1.player;
  const p2 = match.player2.player;
  const hasBye = Boolean((p1 && match.player2.isBye) || (p2 && match.player1.isBye));

  if (!hasBye && (!p1 || !p2)) {
    throw new Error(
      `Cannot record score for match "${match.code}": both player slots must be populated.`
    );
  }

  if (!hasBye && score1 === score2) {
    throw new Error(
      `Ties are not permitted in knockout pool tournaments. A winner must reach their race threshold.`
    );
  }

  const updatedMatches: Match[] = [];
  const tournamentUpdates: Partial<Tournament> = {};

  // Update match participants' scores
  match.player1.score = score1;
  match.player2.score = score2;
  match.endTime = new Date().toISOString();
  match.status = 'COMPLETED';

  const isPlayer1Winner = hasBye ? Boolean(p1) : score1 > score2;
  const winner = (isPlayer1Winner ? p1 : p2)!;
  const loser = isPlayer1Winner ? p2 : p1;

  match.player1.isWinner = isPlayer1Winner;
  match.player2.isWinner = !isPlayer1Winner;
  match.winnerId = winner.id;
  match.loserId = loser?.id ?? null;

  updatedMatches.push(match);

  let message = loser
    ? `${winner.name} defeated ${loser.name} (${Math.max(score1, score2)}-${Math.min(score1, score2)}).`
    : `${winner.name} advanced via BYE.`;

  logger.info(`[Progression] Match ${match.code}: ${message}`);

  // ==========================================
  // 1. GRAND FINALS LOGIC
  // ==========================================
  if (match.bracketType === 'FINALS') {
    if (isPlayer1Winner) {
      // Winners Bracket Champion won Match 1!
      // Since they never lost, they are crowned undefeated tournament champion!
      tournamentUpdates.status = 'COMPLETED';
      tournamentUpdates.championId = winner.id;
      tournamentUpdates.runnerUpId = loser?.id ?? null;
      message += ` 🏆 ${winner.name} is the Tournament Champion!`;
    } else {
      // Losers Bracket Champion won Match 1!
      // In True Double Elimination, the Winners Champion now has 1 loss.
      // We must activate the Grand Finals Reset (Sudden Death) match!
      const resetMatch = allMatches.find((m) => m.bracketType === 'FINALS_RESET');
      if (resetMatch) {
        resetMatch.player1.player = p1;
        resetMatch.player2.player = p2;
        resetMatch.player1.score = 0;
        resetMatch.player2.score = 0;
        resetMatch.status = 'READY';
        updatedMatches.push(resetMatch);
        message += ` 🔥 Grand Finals Reset triggered! Both players have 1 loss. Final sudden-death match queued.`;
      }
    }
    return { match, updatedMatches, tournamentUpdated: tournamentUpdates, message };
  }

  // ==========================================
  // 2. GRAND FINALS RESET LOGIC
  // ==========================================
  if (match.bracketType === 'FINALS_RESET') {
    // Winner of the reset match is the undisputed champion
    tournamentUpdates.status = 'COMPLETED';
    tournamentUpdates.championId = winner.id;
    tournamentUpdates.runnerUpId = loser?.id ?? null;
    message += ` 🏆 ${winner.name} wins the Grand Finals Reset and is the Tournament Champion!`;
    return { match, updatedMatches, tournamentUpdated: tournamentUpdates, message };
  }

  // ==========================================
  // 3. ADVANCE WINNER TO NEXT MATCH
  // ==========================================
  if (match.nextMatchId && match.nextMatchSlot) {
    const nextMatch = allMatches.find((m) => m.id === match.nextMatchId);
    if (nextMatch) {
      routePlayerToMatch(allMatches, nextMatch, match.nextMatchSlot, winner, updatedMatches);
    }
  } else if (!match.nextMatchId && tournament.format === 'SINGLE_ELIMINATION') {
    // In Single Elimination, the final match with no nextMatchId is the Championship!
    tournamentUpdates.status = 'COMPLETED';
    tournamentUpdates.championId = winner.id;
    tournamentUpdates.runnerUpId = loser?.id ?? null;
    message += ` 🏆 ${winner.name} wins the Championship!`;
    return { match, updatedMatches, tournamentUpdated: tournamentUpdates, message };
  }

  // ==========================================
  // 4. ROUTE LOSER TO LOSERS BRACKET (DOUBLE ELIM)
  // ==========================================
  if (loser && match.loserMatchId && match.loserMatchSlot) {
    const loserMatch = allMatches.find((m) => m.id === match.loserMatchId);
    if (loserMatch) {
      routePlayerToMatch(allMatches, loserMatch, match.loserMatchSlot, loser, updatedMatches);
    }
  }

  return {
    match,
    updatedMatches,
    tournamentUpdated: tournamentUpdates,
    message,
  };
}

/**
 * Updates in-progress rack scores for a match in real time without advancing or concluding it.
 * This allows tournament directors, referees, and players to record rack-by-rack wins live.
 *
 * @param allMatches - Mutable array of all tournament matches
 * @param matchId - Target match ID
 * @param score1 - Real-time racks won by Player 1
 * @param score2 - Real-time racks won by Player 2
 * @returns The updated match entity
 */
export function updateMatchLiveScore(
  allMatches: Match[],
  matchId: string,
  score1: number,
  score2: number
): Match {
  const match = allMatches.find((m) => m.id === matchId);
  if (!match) {
    throw new Error(`Match with ID "${matchId}" not found in tournament bracket.`);
  }

  match.player1.score = Math.max(0, score1);
  match.player2.score = Math.max(0, score2);

  // If match was READY and now has games underway, transition to IN_PROGRESS
  if (match.status === 'READY' && (score1 > 0 || score2 > 0)) {
    match.status = 'IN_PROGRESS';
    if (!match.startTime) {
      match.startTime = new Date().toISOString();
    }
  }

  logger.info(`[Progression] Live score updated for Match ${match.code}: ${score1} - ${score2}`);
  return match;
}

/**
 * Result returned after swapping Round 1 competitor slots.
 */
export interface SwapSlotsResult {
  /** Whether the swap completed successfully */
  success: boolean;
  /** Human-readable error explanation if rejected */
  error?: string;
  /** All matches mutated by the swap (including Round 1 matches and updated BYE downstream matches) */
  updatedMatches: Match[];
}

/**
 * Result returned after player substitutions or roster updates.
 */
export interface RosterUpdateResult {
  /** Whether the roster mutation completed successfully */
  success: boolean;
  /** Human-readable error explanation if rejected */
  error?: string;
  /** Updated tournament player list */
  updatedPlayers: Player[];
  /** All matches where the player's profile or reference was mutated */
  updatedMatches: Match[];
}

/**
 * Recalculates match status and BYE advancements for a Round 1 match after slot modification.
 *
 * Cue Sports Rules:
 * - If both slots are empty/BYE, match is marked 'BYE' with no advancing player.
 * - If one slot is a player and one is a BYE, match is marked 'BYE', the active player is marked
 *   winner (`isWinner = true`), and their profile is forwarded into their Round 2 `nextMatchId`.
 *   In Double Elimination, the loser slot in Losers Round 1 is flagged as BYE.
 * - If both slots are active players, match is marked 'READY'. Any prior BYE forwarding into Round 2
 *   is cleanly removed so downstream slots revert to 'PENDING'.
 *
 * @param match - Round 1 match to re-evaluate
 * @param allMatches - Complete bracket matches array
 * @param affectedMatches - Set accumulating all modified match entities
 */
function recalculateRound1Match(
  match: Match,
  allMatches: Match[],
  affectedMatches: Set<Match>
): void {
  affectedMatches.add(match);

  const hasBye1 = match.player1.isBye || !match.player1.player;
  const hasBye2 = match.player2.isBye || !match.player2.player;

  const nextMatch = match.nextMatchId ? allMatches.find((m) => m.id === match.nextMatchId) : null;
  const loserMatch = match.loserMatchId ? allMatches.find((m) => m.id === match.loserMatchId) : null;

  if (hasBye1 && hasBye2) {
    match.status = 'BYE';
    match.winnerId = null;
    match.loserId = null;
    match.player1.isWinner = false;
    match.player2.isWinner = false;

    if (nextMatch && match.nextMatchSlot) {
      if (match.nextMatchSlot === 1) nextMatch.player1.player = null;
      else nextMatch.player2.player = null;
      nextMatch.status = 'PENDING';
      affectedMatches.add(nextMatch);
    }
  } else if (hasBye2 && match.player1.player) {
    // Player 1 advances via BYE to next round
    match.status = 'BYE';
    match.winnerId = match.player1.player.id;
    match.loserId = null;
    match.player1.isWinner = true;
    match.player2.isWinner = false;

    if (nextMatch && match.nextMatchSlot) {
      if (match.nextMatchSlot === 1) nextMatch.player1.player = match.player1.player;
      else nextMatch.player2.player = match.player1.player;

      if (nextMatch.player1.player && nextMatch.player2.player) {
        nextMatch.status = 'READY';
      } else {
        nextMatch.status = 'PENDING';
      }
      affectedMatches.add(nextMatch);
    }

    if (loserMatch && match.loserMatchSlot) {
      if (match.loserMatchSlot === 1) loserMatch.player1.isBye = true;
      else loserMatch.player2.isBye = true;
      affectedMatches.add(loserMatch);
    }
  } else if (hasBye1 && match.player2.player) {
    // Player 2 advances via BYE to next round
    match.status = 'BYE';
    match.winnerId = match.player2.player.id;
    match.loserId = null;
    match.player1.isWinner = false;
    match.player2.isWinner = true;

    if (nextMatch && match.nextMatchSlot) {
      if (match.nextMatchSlot === 1) nextMatch.player1.player = match.player2.player;
      else nextMatch.player2.player = match.player2.player;

      if (nextMatch.player1.player && nextMatch.player2.player) {
        nextMatch.status = 'READY';
      } else {
        nextMatch.status = 'PENDING';
      }
      affectedMatches.add(nextMatch);
    }

    if (loserMatch && match.loserMatchSlot) {
      if (match.loserMatchSlot === 1) loserMatch.player1.isBye = true;
      else loserMatch.player2.isBye = true;
      affectedMatches.add(loserMatch);
    }
  } else {
    // Both slots populated by active competitors
    match.status = 'READY';
    match.winnerId = null;
    match.loserId = null;
    match.player1.isWinner = false;
    match.player2.isWinner = false;

    // Reset nextMatch slot if this match previously held a BYE winner
    if (nextMatch && match.nextMatchSlot) {
      if (match.nextMatchSlot === 1) {
        nextMatch.player1.player = null;
      } else {
        nextMatch.player2.player = null;
      }
      nextMatch.status = 'PENDING';
      affectedMatches.add(nextMatch);
    }

    // Reset loserMatch slot if this match was previously a BYE
    if (loserMatch && match.loserMatchSlot) {
      if (match.loserMatchSlot === 1) loserMatch.player1.isBye = false;
      else loserMatch.player2.isBye = false;
      affectedMatches.add(loserMatch);
    }
  }
}

function recalculateMatchReadiness(
  match: Match,
  allMatches: Match[],
  affectedMatches: Set<Match>
): void {
  if (match.round === 1 && match.bracketType === 'WINNERS') {
    recalculateRound1Match(match, allMatches, affectedMatches);
    return;
  }
  const hasP1 = Boolean(match.player1.player) || match.player1.isBye;
  const hasP2 = Boolean(match.player2.player) || match.player2.isBye;
  match.status = hasP1 && hasP2 ? 'READY' : 'PENDING';
  match.winnerId = null;
  match.loserId = null;
  match.player1.isWinner = false;
  match.player2.isWinner = false;
  affectedMatches.add(match);
}

/**
 * Swaps two competitor slots between any two unstarted matches in the same bracket and round.
 */
export function swapMatchParticipants(
  allMatches: Match[],
  matchIdA: string,
  slotA: 1 | 2,
  matchIdB: string,
  slotB: 1 | 2
): SwapSlotsResult {
  if (matchIdA === matchIdB && slotA === slotB) {
    return { success: false, error: 'Cannot swap a slot with itself.', updatedMatches: [] };
  }

  const matchA = allMatches.find((m) => m.id === matchIdA);
  const matchB = allMatches.find((m) => m.id === matchIdB);

  if (!matchA || !matchB) {
    return { success: false, error: 'One or both target matches could not be found.', updatedMatches: [] };
  }

  if (matchA.bracketType !== matchB.bracketType || matchA.round !== matchB.round) {
    return {
      success: false,
      error: 'Swapped slots must be in the same bracket lane and round.',
      updatedMatches: [],
    };
  }

  if (
    matchA.status === 'COMPLETED' ||
    matchA.status === 'IN_PROGRESS' ||
    matchB.status === 'COMPLETED' ||
    matchB.status === 'IN_PROGRESS' ||
    matchA.player1.score > 0 ||
    matchA.player2.score > 0 ||
    matchB.player1.score > 0 ||
    matchB.player2.score > 0
  ) {
    return {
      success: false,
      error: 'Cannot swap slots: matches have already commenced or been recorded.',
      updatedMatches: [],
    };
  }

  const partA = slotA === 1 ? matchA.player1 : matchA.player2;
  const partB = slotB === 1 ? matchB.player1 : matchB.player2;

  const tempPlayer = partA.player;
  const tempIsBye = partA.isBye;
  partA.player = partB.player;
  partA.isBye = partB.isBye;
  partB.player = tempPlayer;
  partB.isBye = tempIsBye;

  const affectedMatches = new Set<Match>();
  recalculateMatchReadiness(matchA, allMatches, affectedMatches);
  recalculateMatchReadiness(matchB, allMatches, affectedMatches);

  logger.info(
    `[Progression] Swapped ${matchA.bracketType} R${matchA.round} slots: [${matchA.code} Slot ${slotA}] <-> [${matchB.code} Slot ${slotB}]. ${affectedMatches.size} matches updated.`
  );

  return {
    success: true,
    updatedMatches: Array.from(affectedMatches),
  };
}

/**
 * Directly assigns a player (or BYE / TBD) to a specific slot on any uncompleted match.
 */
export function assignMatchParticipantSlot(
  allMatches: Match[],
  players: Player[],
  matchId: string,
  slot: 1 | 2,
  playerId: string | null,
  isBye = false
): SwapSlotsResult {
  const match = allMatches.find((m) => m.id === matchId);
  if (!match) {
    return { success: false, error: 'Target match could not be found.', updatedMatches: [] };
  }
  if (match.status === 'COMPLETED') {
    return { success: false, error: 'Cannot edit players on a completed match.', updatedMatches: [] };
  }

  const targetSlot = slot === 1 ? match.player1 : match.player2;
  if (isBye) {
    targetSlot.player = null;
    targetSlot.isBye = true;
  } else if (playerId) {
    const found = players.find((p) => p.id === playerId) || null;
    if (!found) {
      return { success: false, error: 'Selected player not found in roster.', updatedMatches: [] };
    }
    targetSlot.player = found;
    targetSlot.isBye = false;
  } else {
    targetSlot.player = null;
    targetSlot.isBye = false;
  }

  const affectedMatches = new Set<Match>();
  recalculateMatchReadiness(match, allMatches, affectedMatches);

  // If one slot has a real player and the other is explicitly set to BYE, auto-advance the player
  const p1 = match.player1.player;
  const p2 = match.player2.player;
  if ((p1 && match.player2.isBye) || (p2 && match.player1.isBye)) {
    const byeWinner = p1 ?? p2!;
    match.status = 'BYE';
    match.winnerId = byeWinner.id;
    match.player1.isWinner = Boolean(p1);
    match.player2.isWinner = Boolean(p2);
    if (match.nextMatchId && match.nextMatchSlot) {
      const nextMatch = allMatches.find((m) => m.id === match.nextMatchId);
      if (nextMatch) {
        if (match.nextMatchSlot === 1) {
          nextMatch.player1.player = byeWinner;
          nextMatch.player1.isBye = false;
        } else {
          nextMatch.player2.player = byeWinner;
          nextMatch.player2.isBye = false;
        }
        recalculateMatchReadiness(nextMatch, allMatches, affectedMatches);
      }
    }
  }

  return {
    success: true,
    updatedMatches: Array.from(affectedMatches),
  };
}

/**
 * Swaps two competitor slots in Round 1 before play commences.
 * Kept for strict Round 1 callers and tests; delegates to {@link swapMatchParticipants}.
 */
export function swapRound1Participants(
  allMatches: Match[],
  matchIdA: string,
  slotA: 1 | 2,
  matchIdB: string,
  slotB: 1 | 2
): SwapSlotsResult {
  const matchA = allMatches.find((m) => m.id === matchIdA);
  const matchB = allMatches.find((m) => m.id === matchIdB);
  if (
    matchA &&
    matchB &&
    (matchA.round !== 1 || matchB.round !== 1 || matchA.bracketType !== 'WINNERS' || matchB.bracketType !== 'WINNERS')
  ) {
    return { success: false, error: 'Manual participant placement is strictly limited to Round 1 matches.', updatedMatches: [] };
  }
  return swapMatchParticipants(allMatches, matchIdA, slotA, matchIdB, slotB);
}

/**
 * Substitutes an unplayed tournament player with a new competitor (walk-in substitution).
 * Replaces the player identity across the tournament roster and all pending match slots.
 *
 * @param players - Mutable array of tournament players
 * @param allMatches - Mutable array of all tournament matches
 * @param oldPlayerId - ID of player being substituted out
 * @param newDetails - Name and rating details of incoming substitute
 * @returns RosterUpdateResult with updated players and affected matches
 */
export function substituteTournamentPlayer(
  players: Player[],
  allMatches: Match[],
  oldPlayerId: string,
  newDetails: { name: string; nickname?: string; fargoRate?: number; skillLevel?: number }
): RosterUpdateResult {
  const playerIndex = players.findIndex((p) => p.id === oldPlayerId);
  if (playerIndex === -1) {
    return { success: false, error: 'Player not found in tournament roster.', updatedPlayers: [], updatedMatches: [] };
  }

  const oldPlayer = players[playerIndex];

  // Invariant: cannot substitute player who has already played or is playing
  const hasStarted = allMatches.some(
    (m) =>
      (m.status === 'COMPLETED' || m.status === 'IN_PROGRESS' || m.player1.score > 0 || m.player2.score > 0) &&
      (m.player1.player?.id === oldPlayerId || m.player2.player?.id === oldPlayerId)
  );

  if (hasStarted) {
    return {
      success: false,
      error: `Cannot substitute ${oldPlayer.name}: player has already commenced or completed matches.`,
      updatedPlayers: [],
      updatedMatches: [],
    };
  }

  // Create new player identity retaining seed and payment records
  const newPlayer: Player = {
    ...oldPlayer,
    id: `player-${randomUuid()}`,
    name: newDetails.name.trim(),
    nickname: newDetails.nickname?.trim() || undefined,
    fargoRate: newDetails.fargoRate !== undefined ? newDetails.fargoRate : oldPlayer.fargoRate,
    skillLevel: newDetails.skillLevel !== undefined ? newDetails.skillLevel : oldPlayer.skillLevel,
  };

  players[playerIndex] = newPlayer;

  const updatedMatches: Match[] = [];
  for (const match of allMatches) {
    let modified = false;
    if (match.player1.player?.id === oldPlayerId) {
      match.player1.player = newPlayer;
      modified = true;
    }
    if (match.player2.player?.id === oldPlayerId) {
      match.player2.player = newPlayer;
      modified = true;
    }
    if (match.winnerId === oldPlayerId) {
      match.winnerId = newPlayer.id;
      modified = true;
    }
    if (match.loserId === oldPlayerId) {
      match.loserId = newPlayer.id;
      modified = true;
    }
    if (modified) {
      updatedMatches.push(match);
    }
  }

  logger.info(`[Progression] Substituted player ${oldPlayer.name} with ${newPlayer.name}.`);

  return {
    success: true,
    updatedPlayers: [...players],
    updatedMatches,
  };
}

/**
 * Updates an enrolled player's profile information (name spelling, nickname, FargoRate, skill level)
 * and synchronizes changes across all tournament match slots.
 *
 * @param players - Mutable array of tournament players
 * @param allMatches - Mutable array of tournament matches
 * @param playerId - ID of the player to update
 * @param updates - Partial profile fields to update
 * @returns RosterUpdateResult with updated players and affected matches
 */
export function updatePlayerRosterDetails(
  players: Player[],
  allMatches: Match[],
  playerId: string,
  updates: { name?: string; nickname?: string; fargoRate?: number; skillLevel?: number }
): RosterUpdateResult {
  const player = players.find((p) => p.id === playerId);
  if (!player) {
    return { success: false, error: 'Player not found in tournament roster.', updatedPlayers: [], updatedMatches: [] };
  }

  if (updates.name !== undefined && updates.name.trim().length > 0) {
    player.name = updates.name.trim();
  }
  if (updates.nickname !== undefined) {
    player.nickname = updates.nickname.trim() || undefined;
  }
  if (updates.fargoRate !== undefined) {
    player.fargoRate = updates.fargoRate;
  }
  if (updates.skillLevel !== undefined) {
    player.skillLevel = updates.skillLevel;
  }

  const updatedMatches: Match[] = [];
  for (const match of allMatches) {
    let modified = false;
    if (match.player1.player?.id === playerId) {
      match.player1.player = { ...player };
      modified = true;
    }
    if (match.player2.player?.id === playerId) {
      match.player2.player = { ...player };
      modified = true;
    }
    if (modified) {
      updatedMatches.push(match);
    }
  }

  logger.info(`[Progression] Updated roster profile for ${player.name}.`);

  return {
    success: true,
    updatedPlayers: [...players],
    updatedMatches,
  };
}

/**
 * Counts completed-match losses per player across the tournament.
 */
function countPlayerLosses(allMatches: Match[]): Map<string, number> {
  const losses = new Map<string, number>();
  for (const m of allMatches) {
    if (m.status !== 'COMPLETED' || !m.winnerId) continue;
    const p1 = m.player1.player?.id;
    const p2 = m.player2.player?.id;
    if (p1 && p1 !== m.winnerId) losses.set(p1, (losses.get(p1) ?? 0) + 1);
    if (p2 && p2 !== m.winnerId) losses.set(p2, (losses.get(p2) ?? 0) + 1);
  }
  return losses;
}

/**
 * Returns eligible players for editing a specific match slot:
 * - Still in the competition (not eliminated for the format)
 * - In the same bracket lane (WINNERS = 0 losses, LOSERS = 1 loss)
 * - Not already assigned to another active/upcoming match or the opposite slot
 */
export function getEligibleSlotPlayers(
  allMatches: Match[],
  players: Player[],
  targetMatch: Match,
  slot: 1 | 2,
  format: 'SINGLE_ELIMINATION' | 'DOUBLE_ELIMINATION' = 'DOUBLE_ELIMINATION'
): Player[] {
  const losses = countPlayerLosses(allMatches);
  const maxAllowedLosses = format === 'SINGLE_ELIMINATION' ? 0 : 1;
  const currentSlotId = (slot === 1 ? targetMatch.player1.player?.id : targetMatch.player2.player?.id) ?? null;
  const otherSlotId = (slot === 1 ? targetMatch.player2.player?.id : targetMatch.player1.player?.id) ?? null;

  const assignedElsewhere = new Set<string>();
  for (const m of allMatches) {
    if (m.id === targetMatch.id || m.status === 'COMPLETED') continue;
    if (m.player1.player?.id) assignedElsewhere.add(m.player1.player.id);
    if (m.player2.player?.id) assignedElsewhere.add(m.player2.player.id);
  }

  return players
    .filter((p) => {
      if (p.id === currentSlotId) return true;
      if (p.id === otherSlotId || assignedElsewhere.has(p.id)) return false;

      const playerLosses = losses.get(p.id) ?? 0;
      if (playerLosses > maxAllowedLosses) return false;
      if (targetMatch.bracketType === 'WINNERS') return playerLosses === 0;
      if (targetMatch.bracketType === 'LOSERS') return playerLosses === 1;
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Returns true when the Winners bracket has reached the round immediately before Winners Finals
 * (or Winners Finals itself).
 */
export function isWinnersPreFinalReached(allMatches: Match[]): boolean {
  const winnersMatches = allMatches.filter((m) => m.bracketType === 'WINNERS');
  if (winnersMatches.length === 0) return false;

  const maxRound = Math.max(...winnersMatches.map((m) => m.round));
  const finalsMatches = winnersMatches.filter((m) => m.round === maxRound);
  if (finalsMatches.some((m) => m.player1.player || m.player2.player || m.status !== 'PENDING')) {
    return true;
  }
  if (maxRound <= 1) return false;

  const preFinalMatches = winnersMatches.filter((m) => m.round === maxRound - 1);
  return preFinalMatches.some(
    (m) => Boolean(m.player1.player && m.player2.player) || m.status !== 'PENDING',
  );
}

/**
 * Surviving player entry in the Winners bracket with their current round position.
 */
export interface WinnersStandingEntry {
  playerId: string;
  playerName: string;
  positionLabel: string;
  round: number;
}

/**
 * Returns the surviving (0-loss) players in the Winners bracket and their current position.
 */
export function getWinnersBracketStandings(allMatches: Match[], players: Player[]): WinnersStandingEntry[] {
  const losses = countPlayerLosses(allMatches);
  const winnersMatches = allMatches.filter((m) => m.bracketType === 'WINNERS');
  if (winnersMatches.length === 0) return [];

  const maxRound = Math.max(...winnersMatches.map((m) => m.round));
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const latestByPlayer = new Map<string, { round: number; label: string }>();

  for (const m of winnersMatches) {
    const label =
      m.round === maxRound
        ? m.status === 'COMPLETED' && m.winnerId
          ? 'Winners Champion'
          : 'Winners Finals'
        : m.round === maxRound - 1
          ? 'Winners Semifinals'
          : `Winners Round ${m.round}`;

    for (const p of [m.player1.player, m.player2.player]) {
      if (!p || (losses.get(p.id) ?? 0) > 0) continue;
      const prev = latestByPlayer.get(p.id);
      if (!prev || m.round >= prev.round) {
        latestByPlayer.set(p.id, { round: m.round, label });
      }
    }
    if (m.status === 'COMPLETED' && m.winnerId && (losses.get(m.winnerId) ?? 0) === 0) {
      const winner = playerMap.get(m.winnerId);
      if (winner) {
        const nextRound = m.round === maxRound ? maxRound + 1 : m.round;
        const winLabel = m.round === maxRound ? 'Winners Champion' : label;
        const prev = latestByPlayer.get(winner.id);
        if (!prev || nextRound >= prev.round) {
          latestByPlayer.set(winner.id, { round: nextRound, label: winLabel });
        }
      }
    }
  }

  return Array.from(latestByPlayer.entries())
    .map(([playerId, info]) => ({
      playerId,
      playerName: playerMap.get(playerId)?.name ?? 'Unknown',
      positionLabel: info.label,
      round: info.round,
    }))
    .sort((a, b) => b.round - a.round || a.playerName.localeCompare(b.playerName));
}

/**
 * Returns all surviving (non-eliminated) players eligible for an early chop split.
 */
export function getSurvivingChopPlayers(
  allMatches: Match[],
  players: Player[],
  format: 'SINGLE_ELIMINATION' | 'DOUBLE_ELIMINATION' = 'DOUBLE_ELIMINATION',
): Array<{
  playerId: string;
  playerName: string;
  bracketLife: 'WINNERS_CHAMP' | 'LOSERS_CHAMP' | 'ALIVE';
}> {
  const losses = countPlayerLosses(allMatches);
  const maxAllowedLosses = format === 'SINGLE_ELIMINATION' ? 0 : 1;

  return players
    .filter((p) => (losses.get(p.id) ?? 0) <= maxAllowedLosses)
    .map((p) => {
      const playerLosses = losses.get(p.id) ?? 0;
      const bracketLife: 'WINNERS_CHAMP' | 'LOSERS_CHAMP' | 'ALIVE' =
        format === 'DOUBLE_ELIMINATION'
          ? playerLosses === 0
            ? 'WINNERS_CHAMP'
            : 'LOSERS_CHAMP'
          : 'ALIVE';
      return {
        playerId: p.id,
        playerName: p.name,
        bracketLife,
        _losses: playerLosses,
      };
    })
    .sort((a, b) => a._losses - b._losses || a.playerName.localeCompare(b.playerName))
    .map(({ playerId, playerName, bracketLife }) => ({ playerId, playerName, bracketLife }));
}

/**
 * Repairs any missing downstream winner/loser slots from already-completed feeder matches.
 * Returns the list of downstream matches that were updated.
 */
export function syncCompletedFeeders(allMatches: Match[]): Match[] {
  const updated = new Set<Match>();

  for (const m of allMatches) {
    if (m.status !== 'COMPLETED') continue;

    if (m.winnerId && m.nextMatchId && m.nextMatchSlot) {
      const winner =
        m.player1.player?.id === m.winnerId
          ? m.player1.player
          : m.player2.player?.id === m.winnerId
            ? m.player2.player
            : null;
      const nextM = allMatches.find((t) => t.id === m.nextMatchId);
      if (winner && nextM) {
        const slotObj = m.nextMatchSlot === 1 ? nextM.player1 : nextM.player2;
        if (!slotObj.player && !slotObj.isBye) {
          slotObj.player = winner;
          recalculateMatchReadiness(nextM, allMatches, updated);
        }
      }
    }

    if (m.loserId && m.loserMatchId && m.loserMatchSlot) {
      const loser =
        m.player1.player?.id === m.loserId
          ? m.player1.player
          : m.player2.player?.id === m.loserId
            ? m.player2.player
            : null;
      const loserM = allMatches.find((t) => t.id === m.loserMatchId);
      if (loser && loserM) {
        const slotObj = m.loserMatchSlot === 1 ? loserM.player1 : loserM.player2;
        if (!slotObj.player && !slotObj.isBye) {
          slotObj.player = loser;
          recalculateMatchReadiness(loserM, allMatches, updated);
        }
      }
    }
  }

  return Array.from(updated);
}

