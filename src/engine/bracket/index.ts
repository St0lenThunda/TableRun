/**
 * @file index.ts
 * @description Unified barrel export and public facade for the TableRun Bracket Elimination Engine.
 * Combines Seeding, Single Elimination, True Double Elimination, and Match Progression
 * into a cohesive, plug-and-play architectural module.
 */

export * from './seeding';
export * from './singleElimination';
export * from './doubleElimination';
export * from './progression';
export * from './demoPlayers';
export * from './rounds';

import type { Tournament, Player, Match, BracketRound } from '../../types/bracket';
import { generateSingleEliminationBracket } from './singleElimination';
import { generateDoubleEliminationBracket } from './doubleElimination';

export interface GeneratedBracketResult {
  matches: Match[];
  rounds: BracketRound[];
  winnersRounds?: BracketRound[];
  losersRounds?: BracketRound[];
  finalsRound?: BracketRound;
}

/**
 * High-level factory function to generate a bracket for any tournament based on its format.
 *
 * @param tournament - Tournament aggregate model
 * @param players - Array of registered players
 * @returns Complete bracket matches and organized round groupings
 */
export function generateTournamentBracket(
  tournament: Tournament,
  players: Player[]
): GeneratedBracketResult {
  if (tournament.format === 'SINGLE_ELIMINATION') {
    const { matches, rounds } = generateSingleEliminationBracket(
      tournament.id,
      players,
      tournament.defaultRaceTo
    );
    return { matches, rounds };
  } else {
    const { matches, winnersRounds, losersRounds, finalsRound } =
      generateDoubleEliminationBracket(
        tournament.id,
        players,
        tournament.defaultRaceTo
      );
    return {
      matches,
      rounds: [...winnersRounds, ...losersRounds, finalsRound],
      winnersRounds,
      losersRounds,
      finalsRound,
    };
  }
}
