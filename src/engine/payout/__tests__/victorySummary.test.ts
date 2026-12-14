/**
 * @file victorySummary.test.ts
 * @description Unit tests verifying victory summary construction for both
 * outright Grand Finals champions and Late-Night Chop co-champions.
 */

import { describe, it, expect } from 'vitest';
import { buildTournamentVictorySummary } from '../victorySummary';
import type { Match, Player, Tournament } from '../../../types/bracket';
import type { ChopAgreement } from '../../../types/payout';

const baseTourney: Tournament = {
  id: 't-1',
  name: 'Champs tourney 11/29/26',
  format: 'DOUBLE_ELIMINATION',
  discipline: '8-BALL',
  status: 'COMPLETED',
  handicapType: 'NONE',
  defaultRaceTo: 3,
  championId: null,
  runnerUpId: null,
  thirdPlaceId: null,
  createdAt: '2026-11-29T18:00:00.000Z',
  updatedAt: '2026-11-29T23:30:00.000Z',
};

const players: Player[] = [
  { id: 'p-3', name: 'Mic', seed: 3 },
  { id: 'p-4', name: 'Bud', seed: 4 },
];

describe('buildTournamentVictorySummary', () => {
  it('builds a Co-Champions summary when a pot chop agreement is active', () => {
    const chop: ChopAgreement = {
      isActive: true,
      chopType: 'POSITION_WEIGHTED',
      remainingPot: 200,
      timestamp: '2026-11-29T23:30:00.000Z',
      players: [
        { playerId: 'p-3', playerName: 'Mic', bracketLife: 'WINNERS_CHAMP', calculatedAmount: 124, finalAmount: 125 },
        { playerId: 'p-4', playerName: 'Bud', bracketLife: 'LOSERS_CHAMP', calculatedAmount: 76, finalAmount: 75 },
      ],
    };

    const summary = buildTournamentVictorySummary({
      tournament: baseTourney,
      matches: [],
      players,
      chopAgreement: chop,
      netPrizePurse: 200,
    });

    expect(summary.isCompleted).toBe(true);
    expect(summary.isChop).toBe(true);
    expect(summary.headline).toBe('CO-CHAMPIONS • POT SPLIT');
    expect(summary.finalScoreline).toBe('Pot Split • $125 / $75');
    expect(summary.honorees).toHaveLength(2);
    expect(summary.honorees[0]).toMatchObject({ playerName: 'Mic', seed: 3, amount: 125, tone: 'gold' });
    expect(summary.honorees[1]).toMatchObject({ playerName: 'Bud', seed: 4, amount: 75, tone: 'cyan' });
  });

  it('builds 1st/2nd/3rd placements from completed bracket matches when no chop is active', () => {
    const gf1: Match = {
      id: 'm-gf1',
      tournamentId: 't-1',
      bracketType: 'FINALS',
      round: 1,
      matchNumber: 1,
      code: 'GF-1',
      label: 'Grand Finals',
      player1: { player: players[0], score: 3, raceTo: 3, isWinner: true, isBye: false },
      player2: { player: players[1], score: 1, raceTo: 3, isWinner: false, isBye: false },
      winnerId: 'p-3',
      loserId: 'p-4',
      status: 'COMPLETED',
      tableId: null,
      nextMatchId: null,
      nextMatchSlot: null,
      loserMatchId: null,
      loserMatchSlot: null,
      startTime: null,
      endTime: null,
    };

    const summary = buildTournamentVictorySummary({
      tournament: baseTourney,
      matches: [gf1],
      players,
    });

    expect(summary.isCompleted).toBe(true);
    expect(summary.isChop).toBe(false);
    expect(summary.headline).toBe('TOURNAMENT CHAMPION');
    expect(summary.finalScoreline).toBe('Final: Mic 3–1 Bud');
    expect(summary.honorees[0]).toMatchObject({ playerName: 'Mic', seed: 3, roleLabel: '1ST PLACE • CHAMPION' });
    expect(summary.honorees[1]).toMatchObject({ playerName: 'Bud', seed: 4, roleLabel: '2ND PLACE' });
  });
});
