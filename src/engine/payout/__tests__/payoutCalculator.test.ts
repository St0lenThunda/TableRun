/**
 * @file payoutCalculator.test.ts
 * @description Unit tests for tournament financial calculation engine,
 * verifying gross/net purse, tiered bill rounding, breakage handling, chops, and placement extraction.
 */

import { describe, it, expect } from 'vitest';
import {
  getDefaultScheduleType,
  getScheduleTierSpecs,
  calculatePayoutPurse,
  calculateChop,
  extractPlacementsFromMatches,
} from '../payoutCalculator';
import type { PayoutConfig } from '../../../types/payout';
import type { Match } from '../../../types/bracket';

describe('payoutCalculator', () => {
  describe('getDefaultScheduleType', () => {
    it('returns TOP_2 for 8 or fewer players', () => {
      expect(getDefaultScheduleType(4)).toBe('TOP_2');
      expect(getDefaultScheduleType(8)).toBe('TOP_2');
    });

    it('returns TOP_4 for 9 to 16 players', () => {
      expect(getDefaultScheduleType(9)).toBe('TOP_4');
      expect(getDefaultScheduleType(16)).toBe('TOP_4');
    });

    it('returns TOP_8 for 17 to 32 players', () => {
      expect(getDefaultScheduleType(17)).toBe('TOP_8');
      expect(getDefaultScheduleType(32)).toBe('TOP_8');
    });

    it('returns TOP_16 for more than 32 players', () => {
      expect(getDefaultScheduleType(33)).toBe('TOP_16');
      expect(getDefaultScheduleType(64)).toBe('TOP_16');
    });
  });

  describe('getScheduleTierSpecs', () => {
    it('resolves AUTO based on player count', () => {
      const tiers8 = getScheduleTierSpecs('AUTO', 8);
      expect(tiers8.length).toBe(2);
      expect(tiers8[0].place).toBe(1);

      const tiers16 = getScheduleTierSpecs('AUTO', 16);
      expect(tiers16.length).toBe(4);
    });

    it('returns correct percentage specs for TOP_4', () => {
      const specs = getScheduleTierSpecs('TOP_4');
      expect(specs).toEqual([
        { place: 1, label: '1st Place', percentage: 0.50, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.25, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.15, recipients: 1 },
        { place: 4, label: '4th Place', percentage: 0.10, recipients: 1 },
      ]);
    });
  });

  describe('calculatePayoutPurse', () => {
    const baseConfig: PayoutConfig = {
      entryFee: 25,
      addedMoney: 100,
      venueGreenFeePerPlayer: 5,
      adminFeePercentage: 0,
      roundToBill: 5,
      scheduleType: 'TOP_4',
    };

    it('accurately computes gross, deductions, and net purse', () => {
      // 16 players * $25 = $400 gross
      // Added = $100
      // Green fees = 16 * $5 = $80
      // Net = 400 + 100 - 80 = $420
      const summary = calculatePayoutPurse(16, baseConfig);

      expect(summary.playerCount).toBe(16);
      expect(summary.grossEntryPot).toBe(400);
      expect(summary.addedMoney).toBe(100);
      expect(summary.greenFeeDeductions).toBe(80);
      expect(summary.adminFeeDeductions).toBe(0);
      expect(summary.totalDeductions).toBe(80);
      expect(summary.netPrizePurse).toBe(420);
    });

    it('deducts admin fee percentage when configured', () => {
      const configWithAdmin: PayoutConfig = {
        ...baseConfig,
        adminFeePercentage: 10, // 10% of $400 = $40
      };

      const summary = calculatePayoutPurse(16, configWithAdmin);
      expect(summary.adminFeeDeductions).toBe(40);
      expect(summary.totalDeductions).toBe(120); // 80 + 40
      expect(summary.netPrizePurse).toBe(380);
    });

    it('rounds payouts to bill denominations and balances breakage to 1st place', () => {
      // Net purse = $420. Tiers: 50% ($210), 25% ($105), 15% ($63 -> rounded to $65), 10% ($42 -> rounded to $40)
      // Rounded sum: 210 + 105 + 65 + 40 = 420.
      const summary = calculatePayoutPurse(16, baseConfig);

      const totalDistributed = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
      expect(totalDistributed).toBe(summary.netPrizePurse);
    });

    it('balances breakage when rounding creates a discrepancy', () => {
      // 7 players * $23 entry = $161 gross + $0 added. Round to $10 bill.
      const oddConfig: PayoutConfig = {
        entryFee: 23,
        addedMoney: 0,
        venueGreenFeePerPlayer: 0,
        adminFeePercentage: 0,
        roundToBill: 10,
        scheduleType: 'TOP_2', // 65% ($104.65 -> $100), 35% ($56.35 -> $60)
      };

      const summary = calculatePayoutPurse(7, oddConfig);
      expect(summary.netPrizePurse).toBe(161);

      const totalDistributed = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
      expect(totalDistributed).toBe(161);
    });

    it('handles zero or negative player counts gracefully', () => {
      const summary = calculatePayoutPurse(0, baseConfig);
      expect(summary.netPrizePurse).toBe(0);
      expect(summary.tiers.every((t) => t.totalTierAmount === 0)).toBe(true);
    });
  });

  describe('calculateChop', () => {
    it('divides remaining purse equally across players', () => {
      const players = [
        { playerId: 'p1', playerName: 'Alice', bracketLife: 'ALIVE' as const },
        { playerId: 'p2', playerName: 'Bob', bracketLife: 'ALIVE' as const },
        { playerId: 'p3', playerName: 'Charlie', bracketLife: 'ALIVE' as const },
      ];

      // $600 split 3 ways = $200 each
      const chop = calculateChop(600, players, 'EQUAL', 5);
      expect(chop.isActive).toBe(true);
      expect(chop.chopType).toBe('EQUAL');
      expect(chop.players[0].finalAmount).toBe(200);
      expect(chop.players[1].finalAmount).toBe(200);
      expect(chop.players[2].finalAmount).toBe(200);
    });

    it('absorbs rounding remainder to player 1 on unequal split', () => {
      const players = [
        { playerId: 'p1', playerName: 'Alice', bracketLife: 'ALIVE' as const },
        { playerId: 'p2', playerName: 'Bob', bracketLife: 'ALIVE' as const },
        { playerId: 'p3', playerName: 'Charlie', bracketLife: 'ALIVE' as const },
      ];

      // $500 split 3 ways with $5 bills: raw is 166.67 -> rounds to 165 each (495 total). Remainder $5 goes to p1 -> 170
      const chop = calculateChop(500, players, 'EQUAL', 5);
      const total = chop.players.reduce((sum, p) => sum + p.finalAmount, 0);
      expect(total).toBe(500);
      expect(chop.players[0].finalAmount).toBe(170);
      expect(chop.players[1].finalAmount).toBe(165);
      expect(chop.players[2].finalAmount).toBe(165);
    });

    it('calculates position-weighted chop for Double Elimination finals', () => {
      const players = [
        { playerId: 'p1', playerName: 'Undefeated Champ', bracketLife: 'WINNERS_CHAMP' as const },
        { playerId: 'p2', playerName: 'One-Loss Finalist', bracketLife: 'LOSERS_CHAMP' as const },
      ];

      // $1000 pot. Base fraction 0.38 for losers champ ($380), winners champ gets balance ($620)
      const chop = calculateChop(1000, players, 'POSITION_WEIGHTED', 10);
      expect(chop.isActive).toBe(true);
      expect(chop.chopType).toBe('POSITION_WEIGHTED');
      expect(chop.players[0].finalAmount).toBe(620);
      expect(chop.players[1].finalAmount).toBe(380);
      expect(chop.players[0].finalAmount + chop.players[1].finalAmount).toBe(1000);
    });

    it('returns inactive agreement when pot is 0 or players empty', () => {
      const chop = calculateChop(0, [], 'EQUAL');
      expect(chop.isActive).toBe(false);
    });
  });

  describe('extractPlacementsFromMatches', () => {
    it('extracts 1st and 2nd place from completed Double Elimination GF-1 when no reset needed', () => {
      const mockMatches: Match[] = [
        {
          id: 'm-gf1',
          tournamentId: 't-1',
          matchNumber: 15,
          code: 'GF-1',
          label: 'Grand Finals',
          round: 1,
          bracketType: 'FINALS',
          status: 'COMPLETED',
          player1: { player: { id: 'p1', name: 'Alice' }, score: 5, raceTo: 5, isWinner: true, isBye: false },
          player2: { player: { id: 'p2', name: 'Bob' }, score: 2, raceTo: 5, isWinner: false, isBye: false },
          winnerId: 'p1',
          loserId: 'p2',
          tableId: null,
          startTime: null,
          endTime: null,
          nextMatchId: null,
          nextMatchSlot: null,
          loserMatchId: null,
          loserMatchSlot: null,
        },
      ];

      const placements = extractPlacementsFromMatches(mockMatches, 'DOUBLE_ELIMINATION');
      expect(placements[1]).toEqual([{ id: 'p1', name: 'Alice' }]);
      expect(placements[2]).toEqual([{ id: 'p2', name: 'Bob' }]);
    });

    it('extracts 3rd place from Losers Finals (LF) loser', () => {
      const mockMatches: Match[] = [
        {
          id: 'm-lf',
          tournamentId: 't-1',
          matchNumber: 14,
          code: 'LF',
          label: 'Losers Finals',
          round: 1,
          bracketType: 'LOSERS',
          status: 'COMPLETED',
          player1: { player: { id: 'p2', name: 'Bob' }, score: 4, raceTo: 4, isWinner: true, isBye: false },
          player2: { player: { id: 'p3', name: 'Charlie' }, score: 1, raceTo: 4, isWinner: false, isBye: false },
          winnerId: 'p2',
          loserId: 'p3',
          tableId: null,
          startTime: null,
          endTime: null,
          nextMatchId: 'm-gf1',
          nextMatchSlot: 2,
          loserMatchId: null,
          loserMatchSlot: null,
        },
      ];

      const placements = extractPlacementsFromMatches(mockMatches, 'DOUBLE_ELIMINATION');
      expect(placements[3]).toEqual([{ id: 'p3', name: 'Charlie' }]);
    });

    it('computes position-weighted chop for 3+ surviving players with exact purse conservation', () => {
      const chop = calculateChop(
        200,
        [
          { playerId: 'p1', playerName: 'Undefeated', bracketLife: 'WINNERS_CHAMP' },
          { playerId: 'p2', playerName: 'OneLossA', bracketLife: 'LOSERS_CHAMP' },
          { playerId: 'p3', playerName: 'OneLossB', bracketLife: 'LOSERS_CHAMP' },
        ],
        'POSITION_WEIGHTED',
        5,
      );
      expect(chop.isActive).toBe(true);
      expect(chop.chopType).toBe('POSITION_WEIGHTED');
      const total = chop.players.reduce((sum, p) => sum + p.finalAmount, 0);
      expect(total).toBe(200);
      expect(chop.players[0].finalAmount).toBeGreaterThan(chop.players[1].finalAmount);
    });

    it('supports TOP_3 and TOP_5 payout curves summing to 100%', () => {
      const top3 = calculatePayoutPurse(10, {
        entryFee: 20,
        addedMoney: 0,
        venueGreenFeePerPlayer: 0,
        adminFeePercentage: 0,
        roundToBill: 5,
        scheduleType: 'TOP_3',
      });
      expect(top3.tiers).toHaveLength(3);
      expect(top3.tiers.reduce((s, t) => s + t.totalTierAmount, 0)).toBe(200);

      const top5 = calculatePayoutPurse(10, {
        entryFee: 20,
        addedMoney: 0,
        venueGreenFeePerPlayer: 0,
        adminFeePercentage: 0,
        roundToBill: 5,
        scheduleType: 'TOP_5',
      });
      expect(top5.tiers).toHaveLength(5);
      expect(top5.tiers.reduce((s, t) => s + t.totalTierAmount, 0)).toBe(200);
    });
  });
});
