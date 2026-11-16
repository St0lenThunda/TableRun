/**
 * @file progression.ts
 * @description Tournament match progression engine.
 * Handles recording rack scores, declaring winners/losers, updating match statuses,
 * advancing victors, routing losers in double elimination, and executing Grand Finals Reset logic.
 */

import type { Match, Tournament, Player } from '../../types/bracket';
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

  if (!p1 || !p2) {
    throw new Error(
      `Cannot record score for match "${match.code}": both player slots must be populated.`
    );
  }

  if (score1 === score2) {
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

  const isPlayer1Winner = score1 > score2;
  const winner = isPlayer1Winner ? p1 : p2;
  const loser = isPlayer1Winner ? p2 : p1;

  match.player1.isWinner = isPlayer1Winner;
  match.player2.isWinner = !isPlayer1Winner;
  match.winnerId = winner.id;
  match.loserId = loser.id;

  updatedMatches.push(match);

  let message = `${winner.name} defeated ${loser.name} (${Math.max(score1, score2)}-${Math.min(score1, score2)}).`;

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
      tournamentUpdates.runnerUpId = loser.id;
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
    tournamentUpdates.runnerUpId = loser.id;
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
    tournamentUpdates.runnerUpId = loser.id;
    message += ` 🏆 ${winner.name} wins the Championship!`;
    return { match, updatedMatches, tournamentUpdated: tournamentUpdates, message };
  }

  // ==========================================
  // 4. ROUTE LOSER TO LOSERS BRACKET (DOUBLE ELIM)
  // ==========================================
  if (match.loserMatchId && match.loserMatchSlot) {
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

/**
 * Swaps two competitor slots in Round 1 before play commences.
 * Allows tournament directors to mirror physical wall brackets, resolve chip draw assignments,
 * or fix accidental pairings without restarting the tournament.
 *
 * Constraints & Invariants:
 * - Restricted strictly to Round 1 in the WINNERS bracket (`round === 1 && bracketType === 'WINNERS'`).
 * - Matches must be unplayed (`status !== 'IN_PROGRESS' && status !== 'COMPLETED'`).
 * - Both slots must have zero rack score (`score === 0`).
 * - If a swap involves a BYE, downstream advancement is recalculated dynamically.
 *
 * @param allMatches - Mutable array of tournament bracket matches
 * @param matchIdA - ID of the first match
 * @param slotA - First match participant slot (1 or 2)
 * @param matchIdB - ID of the second match
 * @param slotB - Second match participant slot (1 or 2)
 * @returns Result object with success flag and array of updated matches
 */
export function swapRound1Participants(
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

  if (matchA.round !== 1 || matchB.round !== 1 || matchA.bracketType !== 'WINNERS' || matchB.bracketType !== 'WINNERS') {
    return { success: false, error: 'Manual participant placement is strictly limited to Round 1 matches.', updatedMatches: [] };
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

  // Swap participant references
  const tempPlayer = partA.player;
  const tempIsBye = partA.isBye;

  partA.player = partB.player;
  partA.isBye = partB.isBye;

  partB.player = tempPlayer;
  partB.isBye = tempIsBye;

  const affectedMatches = new Set<Match>();
  recalculateRound1Match(matchA, allMatches, affectedMatches);
  recalculateRound1Match(matchB, allMatches, affectedMatches);

  logger.info(
    `[Progression] Swapped Round 1 slots: [${matchA.code} Slot ${slotA}] <-> [${matchB.code} Slot ${slotB}]. ${affectedMatches.size} matches updated.`
  );

  return {
    success: true,
    updatedMatches: Array.from(affectedMatches),
  };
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
    id: `player-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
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

