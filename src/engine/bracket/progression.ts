/**
 * @file progression.ts
 * @description Tournament match progression engine.
 * Handles recording rack scores, declaring winners/losers, updating match statuses,
 * advancing victors, routing losers in double elimination, and executing Grand Finals Reset logic.
 */

import type { Match, Tournament } from '../../types/bracket';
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
      if (match.nextMatchSlot === 1) {
        nextMatch.player1.player = winner;
      } else {
        nextMatch.player2.player = winner;
      }

      // If both players are now in place, mark the match READY
      if (nextMatch.player1.player && nextMatch.player2.player) {
        nextMatch.status = 'READY';
      }

      updatedMatches.push(nextMatch);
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
      if (match.loserMatchSlot === 1) {
        loserMatch.player1.player = loser;
      } else {
        loserMatch.player2.player = loser;
      }

      // Check if loser match is now ready to play
      if (loserMatch.player1.player && loserMatch.player2.player) {
        loserMatch.status = 'READY';
      }

      updatedMatches.push(loserMatch);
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

