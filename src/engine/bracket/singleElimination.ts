/**
 * @file singleElimination.ts
 * @description Single Elimination bracket tree builder for TableRun.
 * Constructs a binary tree of matches from Round 1 through the Championship,
 * establishing forward links (`nextMatchId` and `nextMatchSlot`) and resolving
 * first-round BYEs automatically.
 */

import type {
  Match,
  BracketRound,
  Player,
} from '../../types/bracket';
import {
  calculateBracketSize,
  seedPlayers,
  pairRound1Slots,
} from './seeding';
import { logger } from '../../utils/logger';

/**
 * Returns a descriptive human-readable title for a bracket round based on distance from the final.
 *
 * @param round - Current 1-indexed round number
 * @param totalRounds - Total number of rounds in the tournament bracket
 * @returns Human-friendly round name (e.g., 'Championship', 'Semifinals')
 */
export function getSingleElimRoundName(round: number, totalRounds: number): string {
  const diff = totalRounds - round;
  switch (diff) {
    case 0:
      return 'Championship';
    case 1:
      return 'Semifinals';
    case 2:
      return 'Quarterfinals';
    case 3:
      return 'Round of 16';
    case 4:
      return 'Round of 32';
    default:
      return `Round ${round}`;
  }
}

/**
 * Generates a complete Single Elimination bracket tree.
 *
 * Architecture details:
 * 1. Seeds players and pads with BYEs up to the nearest power of 2.
 * 2. Generates all future rounds in advance so matches have concrete target IDs.
 * 3. Links Round N match winners into Round N+1 participant slots.
 * 4. Auto-resolves Round 1 BYE matches, placing seeded players directly into Round 2.
 *
 * @param tournamentId - Associated tournament identifier
 * @param rawPlayers - Registered players to be seeded
 * @param defaultRace - Default race-to target (e.g. Race to 3)
 * @returns Object containing all generated matches and organized rounds
 */
export function generateSingleEliminationBracket(
  tournamentId: string,
  rawPlayers: Player[],
  defaultRace: number = 3
): { matches: Match[]; rounds: BracketRound[] } {
  const bracketSize = calculateBracketSize(rawPlayers.length);
  const totalRounds = Math.log2(bracketSize);
  const seededPlayers = seedPlayers(rawPlayers);

  logger.info(
    `Generating Single Elimination bracket for ${rawPlayers.length} players. Bracket size: ${bracketSize}, Total rounds: ${totalRounds}`
  );

  const matchesByRound: Map<number, Match[]> = new Map();
  const allMatches: Match[] = [];

  // 1. Pre-instantiate matches for all rounds from Round 1 to Championship
  let matchCountInRound = bracketSize / 2;

  for (let r = 1; r <= totalRounds; r++) {
    const roundMatches: Match[] = [];

    for (let m = 1; m <= matchCountInRound; m++) {
      const matchId = `${tournamentId}-R${r}-M${m}`;
      const code = `R${r}-M${m}`;
      const label = `${getSingleElimRoundName(r, totalRounds)} Match ${m}`;

      const match: Match = {
        id: matchId,
        tournamentId,
        bracketType: 'WINNERS',
        round: r,
        matchNumber: m,
        code,
        label,
        player1: {
          player: null,
          score: 0,
          raceTo: defaultRace,
          isWinner: false,
          isBye: false,
        },
        player2: {
          player: null,
          score: 0,
          raceTo: defaultRace,
          isWinner: false,
          isBye: false,
        },
        winnerId: null,
        loserId: null,
        status: 'PENDING',
        tableId: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserMatchId: null,
        loserMatchSlot: null,
        startTime: null,
        endTime: null,
      };

      roundMatches.push(match);
      allMatches.push(match);
    }

    matchesByRound.set(r, roundMatches);
    // Each subsequent round has half the matches of the previous round
    matchCountInRound = matchCountInRound / 2;
  }

  // 2. Link each round's matches forward to the next round
  for (let r = 1; r < totalRounds; r++) {
    const currentRoundMatches = matchesByRound.get(r)!;
    const nextRoundMatches = matchesByRound.get(r + 1)!;

    for (let i = 0; i < currentRoundMatches.length; i++) {
      const currentMatch = currentRoundMatches[i];
      // Match 0 and 1 feed into NextRound Match 0; Match 2 and 3 feed into NextRound Match 1
      const nextMatchIndex = Math.floor(i / 2);
      const targetMatch = nextRoundMatches[nextMatchIndex];
      // Even index goes to slot 1 (top of next match), odd index goes to slot 2 (bottom)
      const targetSlot = (i % 2 === 0 ? 1 : 2) as 1 | 2;

      currentMatch.nextMatchId = targetMatch.id;
      currentMatch.nextMatchSlot = targetSlot;
    }
  }

  // 3. Populate Round 1 with seeded players and BYEs
  const round1Pairings = pairRound1Slots(seededPlayers, bracketSize, defaultRace);
  const round1Matches = matchesByRound.get(1)!;

  for (let i = 0; i < round1Matches.length; i++) {
    const match = round1Matches[i];
    const pairing = round1Pairings[i];

    match.player1 = { ...pairing.slot1 };
    match.player2 = { ...pairing.slot2 };

    const hasBye1 = match.player1.isBye;
    const hasBye2 = match.player2.isBye;

    if (hasBye1 && hasBye2) {
      // Both slots empty (rare edge case in tiny brackets)
      match.status = 'BYE';
    } else if (hasBye2 && match.player1.player) {
      // Player 1 advances directly via BYE!
      match.status = 'BYE';
      match.winnerId = match.player1.player.id;
      match.player1.isWinner = true;

      // Automatically advance player1 into Round 2 target match
      if (match.nextMatchId && match.nextMatchSlot) {
        const nextMatch = allMatches.find((m) => m.id === match.nextMatchId);
        if (nextMatch) {
          if (match.nextMatchSlot === 1) {
            nextMatch.player1.player = match.player1.player;
          } else {
            nextMatch.player2.player = match.player1.player;
          }
        }
      }
    } else if (hasBye1 && match.player2.player) {
      // Player 2 advances directly via BYE!
      match.status = 'BYE';
      match.winnerId = match.player2.player.id;
      match.player2.isWinner = true;

      if (match.nextMatchId && match.nextMatchSlot) {
        const nextMatch = allMatches.find((m) => m.id === match.nextMatchId);
        if (nextMatch) {
          if (match.nextMatchSlot === 1) {
            nextMatch.player1.player = match.player2.player;
          } else {
            nextMatch.player2.player = match.player2.player;
          }
        }
      }
    } else {
      // Both players are present and valid -> Match is READY for scheduling
      match.status = 'READY';
    }
  }

  // 4. Check Round 2 matches to see if BYE advancements made them READY
  if (totalRounds >= 2) {
    const round2Matches = matchesByRound.get(2) ?? [];
    for (const m of round2Matches) {
      if (m.player1.player && m.player2.player) {
        m.status = 'READY';
      }
    }
  }

  // 5. Structure into BracketRound objects
  const rounds: BracketRound[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    rounds.push({
      round: r,
      name: getSingleElimRoundName(r, totalRounds),
      bracketType: 'WINNERS',
      matches: matchesByRound.get(r)!,
    });
  }

  return { matches: allMatches, rounds };
}
