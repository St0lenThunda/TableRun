/**
 * @file bracketAdapter.test.ts
 * @description Comprehensive test suite for BracketAdapter: Single Elimination,
 * True Double Elimination, Grand Finals Reset (GF-RESET), purse accounting ($1, $5, $10, $20),
 * late-night chop consensus, and bit-exact snapshot time-travel replay.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BracketAdapter, type BracketAdapterConfig } from '../bracketAdapter';
import { createLeagueAdapter } from '../leagueAdapter';
import { createSimulationContext } from '../../core/simulationContext';
import type { SimulationContext } from '../../core/contracts/context';
import type { Player } from '../../../../types/bracket';

function createMockPlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Player ${idx + 1}`,
    seed: idx + 1,
    fargoRate: 500 + idx * 25,
    skillLevel: 5,
    hasPaid: true,
  }));
}

describe('BracketAdapter (Milestone 4.1)', () => {
  let context: SimulationContext;

  beforeEach(() => {
    context = createSimulationContext({ seed: 42 });
  });

  describe('1. Factory Resolution & Initialization', () => {
    it('resolves BracketAdapter via createLeagueAdapter for single and double elimination', () => {
      const single = createLeagueAdapter('single_elimination', { leagueId: 'se_1', name: 'Single Elim Open' });
      expect(single).toBeInstanceOf(BracketAdapter);
      expect((single as BracketAdapter).bracketFormat).toBe('SINGLE_ELIMINATION');

      const double = createLeagueAdapter('double_elimination', { leagueId: 'de_1', name: 'Double Elim Open' });
      expect(double).toBeInstanceOf(BracketAdapter);
      expect((double as BracketAdapter).bracketFormat).toBe('DOUBLE_ELIMINATION');
    });

    it('emits BRACKET_SEEDED and initial BRACKET_MATCH_READY on initialize', () => {
      const adapter = new BracketAdapter('tourney_1', {
        format: 'single_elimination',
        tournamentId: 'tourney_1',
        bracketFormat: 'SINGLE_ELIMINATION',
        players: createMockPlayers(4),
        raceTo: 3,
      });
      adapter.initialize({}, context);

      const events = context.eventQueue.toArray();
      const seeded = events.find((e) => e.type === 'BRACKET_SEEDED');
      expect(seeded).toBeDefined();
      expect(seeded?.payload.playerCount).toBe(4);
      expect(seeded?.payload.matchCount).toBe(3);

      const readyEvents = events.filter((e) => e.type === 'BRACKET_MATCH_READY');
      expect(readyEvents.length).toBe(2);
    });
  });

  describe('2. Single Elimination & BYE Auto-Advancement', () => {
    it('handles non-power-of-2 player counts with automatic BYEs without table scheduling', () => {
      const adapter = new BracketAdapter('tourney_5p', {
        format: 'single_elimination',
        tournamentId: 'tourney_5p',
        bracketFormat: 'SINGLE_ELIMINATION',
        players: createMockPlayers(5), // 5 players in 8-slot bracket -> 3 BYEs
        raceTo: 3,
      });
      adapter.initialize({}, context);

      const r1Matches = adapter.getMatches().filter((m) => m.round === 1);
      expect(r1Matches.length).toBe(4);

      const byeMatches = r1Matches.filter((m) => m.status === 'BYE');
      expect(byeMatches.length).toBe(3);
      for (const bm of byeMatches) {
        expect(bm.tableId).toBeNull();
        expect(bm.winnerId).not.toBeNull();
      }
      expect(r1Matches.filter((m) => m.status === 'READY').length).toBe(1);
    });

    it('simulates 4-player Single Elimination through Championship', () => {
      const adapter = new BracketAdapter('se_4p', {
        format: 'single_elimination',
        tournamentId: 'se_4p',
        bracketFormat: 'SINGLE_ELIMINATION',
        players: createMockPlayers(4),
        raceTo: 2,
      });
      adapter.initialize({}, context);

      while (adapter.getTournamentState()?.status !== 'COMPLETED') {
        const readyMatch = adapter.getMatches().find((m) => m.status === 'READY');
        if (!readyMatch) break;
        while (!adapter.isMatchComplete(readyMatch.id, context)) adapter.simulateRack(readyMatch.id, context);
        adapter.onMatchComplete(readyMatch.id, context);
      }

      const tourney = adapter.getTournamentState();
      expect(tourney?.status).toBe('COMPLETED');
      expect(tourney?.championId).not.toBeNull();
      expect(tourney?.runnerUpId).not.toBeNull();
      expect(tourney?.championId).not.toBe(tourney?.runnerUpId);
      expect(adapter.getAllCompletedMatches().length).toBe(3);
    });
  });

  describe('3. True Double Elimination & Grand Finals Reset (GF-RESET)', () => {
    it('Scenario A: Undefeated Winners Champion wins GF-1 (No reset triggered)', () => {
      const adapter = new BracketAdapter('de_4p', {
        format: 'double_elimination',
        tournamentId: 'de_4p',
        bracketFormat: 'DOUBLE_ELIMINATION',
        players: createMockPlayers(4),
        raceTo: 2,
      });
      adapter.initialize({}, context);

      while (adapter.getTournamentState()?.status !== 'COMPLETED') {
        const readyMatch = adapter.getMatches().find((m) => m.status === 'READY');
        if (!readyMatch) break;
        if (readyMatch.bracketType === 'FINALS') {
          readyMatch.player1.score = readyMatch.player1.raceTo;
          readyMatch.player2.score = 0;
        } else {
          while (!adapter.isMatchComplete(readyMatch.id, context)) adapter.simulateRack(readyMatch.id, context);
        }
        adapter.onMatchComplete(readyMatch.id, context);
      }

      expect(adapter.getTournamentState()?.status).toBe('COMPLETED');
      const resetMatch = adapter.getMatches().find((m) => m.bracketType === 'FINALS_RESET');
      expect(resetMatch?.status).toBe('PENDING'); // No reset triggered
    });

    it('Scenario B: Losers Champion wins GF-1 -> Triggers GRAND_FINALS_RESET event and sudden death', () => {
      const adapter = new BracketAdapter('de_reset', {
        format: 'double_elimination',
        tournamentId: 'de_reset',
        bracketFormat: 'DOUBLE_ELIMINATION',
        players: createMockPlayers(4),
        raceTo: 2,
      });
      adapter.initialize({}, context);

      let gfResetTriggered = false;
      while (adapter.getTournamentState()?.status !== 'COMPLETED') {
        const readyMatch = adapter.getMatches().find((m) => m.status === 'READY');
        if (!readyMatch) break;
        if (readyMatch.bracketType === 'FINALS') {
          readyMatch.player1.score = 0;
          readyMatch.player2.score = readyMatch.player2.raceTo; // Losers champ wins GF-1!
        } else {
          while (!adapter.isMatchComplete(readyMatch.id, context)) adapter.simulateRack(readyMatch.id, context);
        }
        const events = adapter.onMatchComplete(readyMatch.id, context);
        if (events.some((e) => e.type === 'GRAND_FINALS_RESET')) gfResetTriggered = true;
      }

      expect(gfResetTriggered).toBe(true);
      expect(adapter.getTournamentState()?.status).toBe('COMPLETED');
      expect(adapter.getTournamentState()?.championId).not.toBeNull();
      const resetMatch = adapter.getMatches().find((m) => m.bracketType === 'FINALS_RESET');
      expect(resetMatch?.status).toBe('COMPLETED');
    });
  });

  describe('4. Payout Ledger Accounting & Cash Bill Rounding ($1, $5, $10, $20)', () => {
    const basePayoutConfig: BracketAdapterConfig['payoutConfig'] = {
      entryFee: 30,
      addedMoney: 200,
      venueGreenFeePerPlayer: 5,
      adminFeePercentage: 10,
      roundToBill: 5,
      scheduleType: 'TOP_4',
    };

    it('calculates gross, deductions, net purse, and preserves zero-leakage balance', () => {
      const adapter = new BracketAdapter('tourney_payout', {
        format: 'single_elimination',
        tournamentId: 'tourney_payout',
        bracketFormat: 'SINGLE_ELIMINATION',
        players: createMockPlayers(16),
        payoutConfig: basePayoutConfig,
      });

      const purse = adapter.calculatePurse(16);
      expect(purse).not.toBeNull();
      expect(purse?.grossEntryPot).toBe(480);
      expect(purse?.addedMoney).toBe(200);
      expect(purse?.greenFeeDeductions).toBe(80);
      expect(purse?.adminFeeDeductions).toBe(48);
      expect(purse?.totalDeductions).toBe(128);
      expect(purse?.netPrizePurse).toBe(552);

      const sumTiers = purse!.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
      expect(sumTiers).toBe(purse?.netPrizePurse);
    });

    it('supports physical bill rounding for $1, $5, $10, and $20 denominations with breakage absorption', () => {
      const denominations: Array<1 | 5 | 10 | 20> = [1, 5, 10, 20];
      for (const bill of denominations) {
        const adapter = new BracketAdapter(`tourney_bill_${bill}`, {
          format: 'single_elimination',
          tournamentId: `tourney_bill_${bill}`,
          bracketFormat: 'SINGLE_ELIMINATION',
          players: createMockPlayers(16),
          payoutConfig: { ...basePayoutConfig, roundToBill: bill },
        });

        const purse = adapter.calculatePurse(16);
        expect(purse).not.toBeNull();
        for (let i = 1; i < purse!.tiers.length; i++) {
          const tier = purse!.tiers[i];
          if (tier.payoutPerPlayer > 0) expect(tier.payoutPerPlayer % bill).toBe(0);
        }
        const totalAwarded = purse!.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
        expect(totalAwarded).toBe(purse!.netPrizePurse);
      }
    });
  });

  describe('5. Late-Night Prize Chop Consensus', () => {
    it('executes EQUAL chop dividing pot equally with remainder absorbed by Player 1', () => {
      const adapter = new BracketAdapter('chop_eq', {
        format: 'single_elimination',
        tournamentId: 'chop_eq',
        bracketFormat: 'SINGLE_ELIMINATION',
        players: createMockPlayers(8),
      });

      const surviving = [
        { playerId: 'p1', playerName: 'Alice', bracketLife: 'ALIVE' as const },
        { playerId: 'p2', playerName: 'Bob', bracketLife: 'ALIVE' as const },
        { playerId: 'p3', playerName: 'Charlie', bracketLife: 'ALIVE' as const },
      ];

      const agreement = adapter.executeChop(surviving, 'EQUAL', 5, context);
      expect(agreement.isActive).toBe(true);
      expect(agreement.chopType).toBe('EQUAL');
      const sumFinal = agreement.players.reduce((acc, p) => acc + p.finalAmount, 0);
      expect(sumFinal).toBe(1000);
      expect(adapter.getChopAgreement()).toEqual(agreement);
    });

    it('executes POSITION_WEIGHTED chop for Double Elimination finals (undefeated equity premium)', () => {
      const adapter = new BracketAdapter('chop_weighted', {
        format: 'double_elimination',
        tournamentId: 'chop_weighted',
        bracketFormat: 'DOUBLE_ELIMINATION',
        players: createMockPlayers(8),
      });

      const finalists = [
        { playerId: 'p1', playerName: 'Undefeated Champ', bracketLife: 'WINNERS_CHAMP' as const },
        { playerId: 'p2', playerName: 'Losers Survivor', bracketLife: 'LOSERS_CHAMP' as const },
      ];

      const agreement = adapter.executeChop(finalists, 'POSITION_WEIGHTED', 20, context);
      expect(agreement.isActive).toBe(true);
      expect(agreement.chopType).toBe('POSITION_WEIGHTED');

      const winnersShare = agreement.players.find((p) => p.bracketLife === 'WINNERS_CHAMP')!;
      const losersShare = agreement.players.find((p) => p.bracketLife === 'LOSERS_CHAMP')!;
      expect(losersShare.finalAmount).toBe(380);
      expect(winnersShare.finalAmount).toBe(620);
      expect(winnersShare.finalAmount + losersShare.finalAmount).toBe(1000);
    });
  });

  describe('6. Deterministic Snapshot Serialization & Replay', () => {
    it('restores mid-bracket state snapshot and produces identical tournament completion', () => {
      const players = createMockPlayers(4);
      const adapterA = new BracketAdapter('det_tourney', {
        format: 'single_elimination',
        tournamentId: 'det_tourney',
        bracketFormat: 'SINGLE_ELIMINATION',
        players,
        raceTo: 2,
      });
      adapterA.initialize({}, context);

      const m1 = adapterA.getMatches().find((m) => m.status === 'READY')!;
      while (!adapterA.isMatchComplete(m1.id, context)) adapterA.simulateRack(m1.id, context);
      adapterA.onMatchComplete(m1.id, context);

      const snapshot = adapterA.getStateSnapshot();
      expect((snapshot.customState.tournamentState as Record<string, unknown>).status).toBe('IN_PROGRESS');

      while (adapterA.getTournamentState()?.status !== 'COMPLETED') {
        const nextM = adapterA.getMatches().find((m) => m.status === 'READY');
        if (!nextM) break;
        while (!adapterA.isMatchComplete(nextM.id, context)) adapterA.simulateRack(nextM.id, context);
        adapterA.onMatchComplete(nextM.id, context);
      }
      const championA = adapterA.getTournamentState()?.championId;
      expect(adapterA.getTournamentState()?.status).toBe('COMPLETED');
      // Crucial: snapshot state must NOT have been mutated in place when adapterA completed
      expect((snapshot.customState.tournamentState as Record<string, unknown>).status).toBe('IN_PROGRESS');

      const adapterB = new BracketAdapter('det_tourney', {
        format: 'single_elimination',
        tournamentId: 'det_tourney',
        bracketFormat: 'SINGLE_ELIMINATION',
        players,
        raceTo: 2,
      });
      adapterB.restoreStateSnapshot(snapshot);

      expect(adapterB.getTournamentState()?.status).toBe('IN_PROGRESS');
      expect(adapterB.getCompletedMatch(m1.id)).toBeDefined();
      expect(adapterB.getMatch(m1.id)?.status).toBe('COMPLETED');
      expect(adapterB.getRacks(m1.id).length).toBe(adapterA.getRacks(m1.id).length);

      let matchesSimulatedByB = 0;
      while (adapterB.getTournamentState()?.status !== 'COMPLETED') {
        const nextM = adapterB.getMatches().find((m) => m.status === 'READY');
        if (!nextM) break;
        matchesSimulatedByB++;
        while (!adapterB.isMatchComplete(nextM.id, context)) adapterB.simulateRack(nextM.id, context);
        adapterB.onMatchComplete(nextM.id, context);
      }
      expect(matchesSimulatedByB).toBeGreaterThan(0);
      const championB = adapterB.getTournamentState()?.championId;

      expect(championB).toBe(championA);
    });
  });
});
