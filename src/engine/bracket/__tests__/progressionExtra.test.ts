/**
 * @file progressionExtra.test.ts
 * @description Extra branch coverage for progression.ts (double-BYE, P1/P2 BYE, slot swap/assign/sub guards).
 */

import { describe, it, expect } from 'vitest';
import {
  recordMatchScore,
  swapRound1Participants,
  swapMatchParticipants,
  assignMatchParticipantSlot,
  substituteTournamentPlayer,
  updatePlayerRosterDetails,
  getEligibleSlotPlayers,
  isWinnersPreFinalReached,
  getWinnersBracketStandings,
  getSurvivingChopPlayers,
  syncCompletedFeeders,
} from '../progression';
import type { Match, Player, Tournament } from '../../../types/bracket';

function makeMatch(overrides: Partial<Match>): Match {
  return {
    id: 'm1',
    tournamentId: 't1',
    bracketType: 'WINNERS',
    round: 1,
    matchNumber: 1,
    code: 'W1-M1',
    label: 'R1 M1',
    player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
    player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
    winnerId: null,
    loserId: null,
    status: 'PENDING',
    tableId: null,
    tableName: null,
    startTime: null,
    endTime: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserMatchId: null,
    loserMatchSlot: null,
    ...overrides,
  };
}

describe('progression.ts extra branch coverage', () => {
  const p1: Player = { id: 'p1', name: 'Alice', seed: 1, fargoRate: 600 };
  const p2: Player = { id: 'p2', name: 'Bob', seed: 2, fargoRate: 550 };

  it('resolves BYEs via swapRound1Participants and exercises standings/chop/feeder helpers', () => {
    const nextM = makeMatch({ id: 'next-1', round: 2 });
    const loserM = makeMatch({ id: 'loser-1', bracketType: 'LOSERS', round: 1 });

    // P1 vs BYE in m1, BYE vs P2 in m2 -> swap m1 slot 1 with m2 slot 1 triggers resolveMatchByes
    const m1 = makeMatch({
      id: 'm-p1',
      nextMatchId: 'next-1',
      nextMatchSlot: 1,
      loserMatchId: 'loser-1',
      loserMatchSlot: 1,
      player1: { player: p1, score: 0, raceTo: 5, isWinner: false, isBye: false },
      player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: true },
    });
    const m2 = makeMatch({
      id: 'm-p2',
      nextMatchId: 'next-1',
      nextMatchSlot: 2,
      loserMatchId: 'loser-1',
      loserMatchSlot: 2,
      player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: true },
      player2: { player: p2, score: 0, raceTo: 5, isWinner: false, isBye: false },
    });

    const swapRes = swapRound1Participants([m1, m2, nextM, loserM], 'm-p1', 1, 'm-p2', 1);
    expect(swapRes.success).toBe(true);

    const eligible = getEligibleSlotPlayers([m1, m2, nextM, loserM], [p1, p2], nextM, 1, 'DOUBLE_ELIMINATION');
    expect(Array.isArray(eligible)).toBe(true);

    expect(typeof isWinnersPreFinalReached([m1, m2, nextM, loserM])).toBe('boolean');
    expect(Array.isArray(getWinnersBracketStandings([m1, m2, nextM, loserM], [p1, p2]))).toBe(true);
    expect(Array.isArray(getSurvivingChopPlayers([m1, m2, nextM, loserM], [p1, p2], 'DOUBLE_ELIMINATION'))).toBe(true);

    const completedFeeder = makeMatch({
      id: 'm-done',
      status: 'COMPLETED',
      winnerId: 'p1',
      loserId: 'p2',
      nextMatchId: 'next-1',
      nextMatchSlot: 1,
      player1: { player: p1, score: 5, raceTo: 5, isWinner: true, isBye: false },
      player2: { player: p2, score: 2, raceTo: 5, isWinner: false, isBye: false },
    });
    const synced = syncCompletedFeeders([completedFeeder, nextM]);
    expect(Array.isArray(synced)).toBe(true);
  });

  it('guards swapMatchParticipants, assignMatchParticipantSlot, substituteTournamentPlayer, and updatePlayerRosterDetails', () => {
    const m1 = makeMatch({
      id: 'm1',
      status: 'COMPLETED',
      winnerId: 'p1',
      player1: { player: p1, score: 5, raceTo: 5, isWinner: true, isBye: false },
      player2: { player: p2, score: 2, raceTo: 5, isWinner: false, isBye: false },
    });
    const m2 = makeMatch({ id: 'm2', status: 'PENDING' });

    expect(swapMatchParticipants([m1, m2], 'missing', 1, 'm2', 1).success).toBe(false);
    expect(swapMatchParticipants([m1, m2], 'm2', 1, 'm2', 1).success).toBe(false);
    expect(swapMatchParticipants([m1, m2], 'm1', 1, 'm2', 1).success).toBe(false);

    expect(assignMatchParticipantSlot([m2], [p1, p2], 'missing', 1, 'p1', false).success).toBe(false);
    expect(assignMatchParticipantSlot([m2], [p1, p2], 'm2', 1, null, true).success).toBe(true);
    expect(m2.player1.isBye).toBe(true);
    expect(assignMatchParticipantSlot([m2], [p1, p2], 'm2', 1, null, false).success).toBe(true);
    expect(m2.player1.player).toBeNull();

    expect(substituteTournamentPlayer([p1, p2], [m1], 'missing', { name: 'X' }).success).toBe(false);
    expect(substituteTournamentPlayer([p1, p2], [m1], 'p1', { name: 'X' }).success).toBe(false);
    expect(updatePlayerRosterDetails([p1, p2], [m1], 'missing', { name: 'X' }).success).toBe(false);

    // recordMatchScore error guards (missing match, tie score, missing player)
    const tourney = { id: 't1', format: 'DOUBLE_ELIMINATION' } as Tournament;
    expect(() => recordMatchScore([m1], 'missing', 5, 2, tourney)).toThrow();
    expect(() => recordMatchScore([m2], 'm2', 5, 2, tourney)).toThrow();
    const readyMatch = makeMatch({
      id: 'm-ready',
      status: 'READY',
      player1: { player: p1, score: 0, raceTo: 5, isWinner: false, isBye: false },
      player2: { player: p2, score: 0, raceTo: 5, isWinner: false, isBye: false },
    });
    expect(() => recordMatchScore([readyMatch], 'm-ready', 3, 3, tourney)).toThrow();

    // Double-BYE swap triggers double-BYE resolution
    const dblBye = makeMatch({
      id: 'm-dbl',
      nextMatchId: 'next-dbl',
      nextMatchSlot: 1,
      player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: true },
      player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: true },
    });
    const nextDbl = makeMatch({ id: 'next-dbl', round: 2 });
    const p1Bye = makeMatch({
      id: 'm-p1b',
      nextMatchId: 'next-dbl',
      nextMatchSlot: 2,
      player1: { player: p1, score: 0, raceTo: 5, isWinner: false, isBye: false },
      player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: true },
    });
    expect(swapRound1Participants([dblBye, p1Bye, nextDbl], 'm-dbl', 1, 'm-p1b', 1).success).toBe(true);
    expect(getEligibleSlotPlayers([m1], [p1, p2], m2, 1, 'SINGLE_ELIMINATION')).toHaveLength(1);
  });
});
