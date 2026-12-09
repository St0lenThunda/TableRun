/**
 * @file rounds.ts
 * @description Bracket round grouping and categorization utilities.
 * Extracts round segmentation logic from stores into pure, testable domain functions.
 */

import type { Match, BracketRound, BracketFormat, Tournament, GameDiscipline } from '../../types/bracket';
import { randomUuid } from '../../utils/randomId';

/**
 * Groups matches belonging strictly to the Winners bracket into sequential BracketRound objects.
 *
 * @param matches - Array of tournament matches
 * @param format - Tournament format ('SINGLE_ELIMINATION' or 'DOUBLE_ELIMINATION')
 * @returns Ordered array of Winners bracket rounds with human-readable titles
 */
export function groupWinnersRounds(
  matches: Match[],
  format: BracketFormat = 'DOUBLE_ELIMINATION'
): BracketRound[] {
  if (!matches.length) return [];
  const wMatches = matches.filter((m) => m.bracketType === 'WINNERS');
  const roundsMap = new Map<number, Match[]>();

  for (const m of wMatches) {
    if (!roundsMap.has(m.round)) roundsMap.set(m.round, []);
    roundsMap.get(m.round)!.push(m);
  }

  const maxRound = Math.max(...Array.from(roundsMap.keys()), 1);
  const result: BracketRound[] = [];

  for (let r = 1; r <= maxRound; r++) {
    const isFinal = r === maxRound;
    const isDE = format === 'DOUBLE_ELIMINATION';
    const name = isFinal && isDE ? 'Winners Finals' : isFinal ? 'Championship' : `Round ${r}`;
    result.push({
      round: r,
      name,
      bracketType: 'WINNERS',
      matches: roundsMap.get(r) ?? [],
    });
  }

  return result;
}

/**
 * Groups matches belonging strictly to the Losers bracket into sequential BracketRound objects.
 *
 * @param matches - Array of tournament matches
 * @returns Ordered array of Losers bracket rounds
 */
export function groupLosersRounds(matches: Match[]): BracketRound[] {
  if (!matches.length) return [];
  const lMatches = matches.filter((m) => m.bracketType === 'LOSERS');
  const roundsMap = new Map<number, Match[]>();

  for (const m of lMatches) {
    if (!roundsMap.has(m.round)) roundsMap.set(m.round, []);
    roundsMap.get(m.round)!.push(m);
  }

  const maxRound = Math.max(...Array.from(roundsMap.keys()), 0);
  const result: BracketRound[] = [];

  for (let r = 1; r <= maxRound; r++) {
    const name =
      r === maxRound
        ? 'Losers Finals'
        : r === maxRound - 1
          ? 'Losers Semifinals'
          : `Losers Round ${r}`;
    result.push({
      round: r,
      name,
      bracketType: 'LOSERS',
      matches: roundsMap.get(r) ?? [],
    });
  }

  return result;
}

/**
 * Filters and returns championship and grand finals reset matches.
 *
 * @param matches - Array of tournament matches
 * @returns Finals matches array
 */
export function filterFinalsMatches(matches: Match[]): Match[] {
  return matches.filter(
    (m) => m.bracketType === 'FINALS' || m.bracketType === 'FINALS_RESET'
  );
}

/**
 * Filters matches ready for table scheduling (both players present, not finished, not on a table).
 */
export function filterReadyQueue(matches: Match[]): Match[] {
  const ready = matches.filter(
    (m) =>
      m.status !== 'COMPLETED' &&
      m.status !== 'BYE' &&
      !(m.tableId && (m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS')) &&
      !!(m.player1.player && m.player2.player)
  );

  const byRoundAndNumber = (a: Match, b: Match) => a.round - b.round || a.matchNumber - b.matchNumber;
  const losers = ready.filter((m) => m.bracketType === 'LOSERS').sort(byRoundAndNumber);
  const winners = ready.filter((m) => m.bracketType === 'WINNERS').sort(byRoundAndNumber);
  const finals = ready
    .filter((m) => m.bracketType !== 'LOSERS' && m.bracketType !== 'WINNERS')
    .sort(byRoundAndNumber);

  // Alternate Losers and Winners (Losers first since loser-side matches typically take longer)
  const interleaved: Match[] = [];
  const maxLen = Math.max(losers.length, winners.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < losers.length) interleaved.push(losers[i]);
    if (i < winners.length) interleaved.push(winners[i]);
  }
  return [...interleaved, ...finals];
}

/**
 * Filters matches that are currently on a table or in progress.
 */
export function filterInProgressMatches(matches: Match[]): Match[] {
  return matches.filter((m) => m.status === 'IN_PROGRESS' || m.status === 'ASSIGNED');
}

/**
 * Calculates overall tournament completion statistics.
 */
export function calculateTournamentProgress(matches: Match[]): {
  completed: number;
  playable: number;
  percent: number;
} {
  const completed = matches.filter((m) => m.status === 'COMPLETED').length;
  const playable = matches.filter((m) => m.status !== 'BYE').length;
  const percent = playable === 0 ? 0 : Math.round((completed / playable) * 100);
  return { completed, playable, percent };
}

/**
 * Helper to construct a standard tournament aggregate model with default tokens and pins.
 */
export function buildTournamentModel(fields: {
  id: string;
  name: string;
  format: BracketFormat;
  discipline: GameDiscipline;
  defaultRaceTo: number;
  handicapType?: 'NONE' | 'FARGO' | 'APA';
  creatorPin?: string;
  trackFinancials?: boolean;
  entryFee?: number;
}): Tournament {
  const now = new Date().toISOString();
  return {
    id: fields.id,
    name: fields.name,
    format: fields.format,
    discipline: fields.discipline,
    defaultRaceTo: fields.defaultRaceTo,
    handicapType: fields.handicapType ?? 'NONE',
    status: 'IN_PROGRESS',
    createdAt: now,
    updatedAt: now,
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
    creatorToken: `creator_${randomUuid()}`,
    creatorPin: fields.creatorPin || '8888',
    trackFinancials: fields.trackFinancials,
    entryFee: fields.entryFee,
  };
}
