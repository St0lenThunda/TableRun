/**
 * @file m4ChallengerStress.test.ts
 * @description Milestone 4 Challenger Empirical Stress Test Suite.
 * Adversarially challenges:
 * 1. Double Elimination & Grand Finals Reset (`GF-RESET` triggers when undefeated
 *    Winners Champ loses GF-1; winner of GF-RESET is crowned champion).
 * 2. Payout Math & Chop Zero-Leakage: Fuzzes player counts 2 to 128, varying buy-ins,
 *    added cash, deductions, and bill rounding ($1, $5, $10, $20). Zero-dollar breakage tolerance.
 * 3. 10-Point Must Scoring & Clamping: Winner is 10, loser in [0, 7], rack sum in [10, 17].
 *    Handicap differential bonus added every round. Cash envelope dues ledger.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { BracketAdapter, type BracketPayoutConfig } from '../bracketAdapter';
import { ChampsLeagueAdapter, type ChampsTeamConfig } from '../champsLeagueAdapter';
import { calculatePayoutPurse, calculateChop } from '../../../payout/payoutCalculator';
import { createSimulationContext } from '../../core/simulationContext';
import type { Player } from '../../../../types/bracket';
import type { PayoutConfig, PayoutScheduleType } from '../../../../types/payout';

/** Generates deterministic test competitors. */
function generatePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `competitor_${idx + 1}`,
    name: `Player ${idx + 1}`,
    seed: idx + 1,
    fargoRate: 400 + idx * 30,
    skillLevel: 5,
    hasPaid: true,
  }));
}

/** Helper to simulate an entire bracket tournament until completed. */
function playTournamentToCompletion(adapter: BracketAdapter): void {
  const context = createSimulationContext({ seed: 777 });
  let iterations = 0;
  while (adapter.getTournamentState()?.status !== 'COMPLETED' && iterations < 500) {
    iterations++;
    const readyMatch = adapter.getMatches().find((m) => m.status === 'READY');
    if (!readyMatch) break;
    while (!adapter.isMatchComplete(readyMatch.id, context)) {
      adapter.simulateRack(readyMatch.id, context);
    }
    adapter.onMatchComplete(readyMatch.id, context);
  }
}

describe('Challenger M4.1 — Double Elimination & Grand Finals Reset', () => {
  it('triggers GF-RESET when Losers Champ beats Winners Champ in GF-1, and crowns GF-RESET winner (Losers Champ)', () => {
    const players = generatePlayers(4);
    const adapter = new BracketAdapter('de_gf_reset_losers_win', {
      format: 'double_elimination',
      tournamentId: 'de_gf_reset_losers_win',
      bracketFormat: 'DOUBLE_ELIMINATION',
      players,
      raceTo: 2,
    });
    const context = createSimulationContext({ seed: 101 });
    adapter.initialize({}, context);

    let gfResetTriggered = false;
    let gfResetPlayed = false;
    let expectedChampId: string | null = null;
    let expectedRunnerUpId: string | null = null;

    while (adapter.getTournamentState()?.status !== 'COMPLETED') {
      const match = adapter.getMatches().find((m) => m.status === 'READY');
      if (!match) break;

      if (match.bracketType === 'FINALS') {
        match.player1.score = 0;
        match.player2.score = match.player2.raceTo;
        expectedChampId = match.player2.player?.id ?? null;
        expectedRunnerUpId = match.player1.player?.id ?? null;
      } else if (match.bracketType === 'FINALS_RESET') {
        gfResetPlayed = true;
        match.player1.score = 1;
        match.player2.score = match.player2.raceTo;
      } else {
        while (!adapter.isMatchComplete(match.id, context)) adapter.simulateRack(match.id, context);
      }

      const events = adapter.onMatchComplete(match.id, context);
      if (events.some((e) => e.type === 'GRAND_FINALS_RESET')) gfResetTriggered = true;
    }

    const tourney = adapter.getTournamentState();
    expect(gfResetTriggered).toBe(true);
    expect(gfResetPlayed).toBe(true);
    expect(tourney?.status).toBe('COMPLETED');
    expect(tourney?.championId).toBe(expectedChampId);
    expect(tourney?.runnerUpId).toBe(expectedRunnerUpId);
  });

  it('triggers GF-RESET when Losers Champ beats Winners Champ in GF-1, and crowns Winners Champ when they rebound in GF-RESET', () => {
    const players = generatePlayers(4);
    const adapter = new BracketAdapter('de_gf_reset_winners_rebound', {
      format: 'double_elimination',
      tournamentId: 'de_gf_reset_winners_rebound',
      bracketFormat: 'DOUBLE_ELIMINATION',
      players,
      raceTo: 3,
    });
    const context = createSimulationContext({ seed: 202 });
    adapter.initialize({}, context);

    let gfResetTriggered = false;
    let gfResetPlayed = false;
    let expectedChampId: string | null = null;
    let expectedRunnerUpId: string | null = null;

    while (adapter.getTournamentState()?.status !== 'COMPLETED') {
      const match = adapter.getMatches().find((m) => m.status === 'READY');
      if (!match) break;

      if (match.bracketType === 'FINALS') {
        match.player1.score = 1;
        match.player2.score = match.player2.raceTo;
        expectedChampId = match.player1.player?.id ?? null;
        expectedRunnerUpId = match.player2.player?.id ?? null;
      } else if (match.bracketType === 'FINALS_RESET') {
        gfResetPlayed = true;
        match.player1.score = match.player1.raceTo;
        match.player2.score = 0;
      } else {
        while (!adapter.isMatchComplete(match.id, context)) adapter.simulateRack(match.id, context);
      }

      const events = adapter.onMatchComplete(match.id, context);
      if (events.some((e) => e.type === 'GRAND_FINALS_RESET')) gfResetTriggered = true;
    }

    const tourney = adapter.getTournamentState();
    expect(gfResetTriggered).toBe(true);
    expect(gfResetPlayed).toBe(true);
    expect(tourney?.status).toBe('COMPLETED');
    expect(tourney?.championId).toBe(expectedChampId);
    expect(tourney?.runnerUpId).toBe(expectedRunnerUpId);
  });

  it('does NOT trigger GF-RESET when Winners Champ wins GF-1 (straight sweep)', () => {
    const players = generatePlayers(8);
    const adapter = new BracketAdapter('de_sweep', {
      format: 'double_elimination',
      tournamentId: 'de_sweep',
      bracketFormat: 'DOUBLE_ELIMINATION',
      players,
      raceTo: 2,
    });
    const context = createSimulationContext({ seed: 303 });
    adapter.initialize({}, context);

    let gfResetTriggered = false;
    while (adapter.getTournamentState()?.status !== 'COMPLETED') {
      const match = adapter.getMatches().find((m) => m.status === 'READY');
      if (!match) break;

      if (match.bracketType === 'FINALS') {
        match.player1.score = match.player1.raceTo;
        match.player2.score = 0;
      } else {
        while (!adapter.isMatchComplete(match.id, context)) adapter.simulateRack(match.id, context);
      }

      const events = adapter.onMatchComplete(match.id, context);
      if (events.some((e) => e.type === 'GRAND_FINALS_RESET')) gfResetTriggered = true;
    }

    const resetMatch = adapter.getMatches().find((m) => m.bracketType === 'FINALS_RESET');
    expect(gfResetTriggered).toBe(false);
    expect(resetMatch?.status).toBe('PENDING');
    expect(adapter.getTournamentState()?.status).toBe('COMPLETED');
  });

  it('Monte Carlo Fuzzing: simulates 24 random double elimination brackets (sizes 4, 8, 16) to full completion', () => {
    const powerOfTwoSizes = [4, 8, 16];
    let tournamentRunCount = 0;

    for (const size of powerOfTwoSizes) {
      for (let run = 1; run <= 8; run++) {
        tournamentRunCount++;
        const adapter = new BracketAdapter(`fuzz_de_${size}_${run}`, {
          format: 'double_elimination',
          tournamentId: `fuzz_de_${size}_${run}`,
          bracketFormat: 'DOUBLE_ELIMINATION',
          players: generatePlayers(size),
          raceTo: 2,
        });
        const context = createSimulationContext({ seed: size * 100 + run });
        adapter.initialize({}, context);
        playTournamentToCompletion(adapter);

        const tourney = adapter.getTournamentState();
        expect(tourney?.status).toBe('COMPLETED');
        expect(tourney?.championId).toBeTruthy();
        expect(tourney?.runnerUpId).toBeTruthy();
        expect(tourney?.championId).not.toBe(tourney?.runnerUpId);

        for (const m of adapter.getMatches()) {
          if (m.bracketType === 'FINALS_RESET') {
            expect(['PENDING', 'COMPLETED']).toContain(m.status);
          } else {
            expect(['COMPLETED', 'BYE']).toContain(m.status);
          }
        }
      }
    }
    expect(tournamentRunCount).toBe(24);
  });

  it('Verifies non-power-of-2 DE (5 players) auto-advances through BYE matches to full tournament completion', () => {
    const adapter = new BracketAdapter('de_5p_bye_resolved', {
      format: 'double_elimination',
      tournamentId: 'de_5p_bye_resolved',
      bracketFormat: 'DOUBLE_ELIMINATION',
      players: generatePlayers(5),
      raceTo: 2,
    });
    const context = createSimulationContext({ seed: 505 });
    adapter.initialize({}, context);

    let iter = 0;
    while (iter < 100 && adapter.getTournamentState()?.status !== 'COMPLETED') {
      iter++;
      const readyMatch = adapter.getMatches().find((m) => m.status === 'READY');
      if (!readyMatch) break;
      while (!adapter.isMatchComplete(readyMatch.id, context)) adapter.simulateRack(readyMatch.id, context);
      adapter.onMatchComplete(readyMatch.id, context);
    }

    const tourney = adapter.getTournamentState();
    expect(tourney?.status).toBe('COMPLETED');
    expect(tourney?.championId).toBeTruthy();
    expect(tourney?.runnerUpId).toBeTruthy();
    const l1m1 = adapter.getMatches().find((m) => m.code === 'L1-M1');
    expect(l1m1).toBeDefined();
    expect(l1m1?.status).toBe('BYE');
  });
});

describe('Challenger M4.1 — Payout Math & Chop Zero-Leakage Invariants', () => {
  it('Fuzzes player counts 2..128, varying buy-ins, fees, bill roundings ($1, $5, $10, $20) with 0 breakage leakage', () => {
    const playerCounts = [2, 3, 4, 5, 7, 8, 11, 16, 23, 32, 47, 64, 99, 128];
    const buyIns = [10, 25, 50, 100];
    const addedMoneys = [0, 50, 250, 1000];
    const greenFees = [0, 5, 10];
    const adminPcts = [0, 5, 10, 15];
    const billRoundings: Array<1 | 5 | 10 | 20> = [1, 5, 10, 20];
    const scheduleTypes: PayoutScheduleType[] = ['AUTO', 'TOP_2', 'TOP_3', 'TOP_4', 'TOP_8', 'TOP_16'];

    let sweepCount = 0;
    for (const count of playerCounts) {
      for (const bill of billRoundings) {
        const buyIn = buyIns[sweepCount % buyIns.length];
        const added = addedMoneys[sweepCount % addedMoneys.length];
        const green = greenFees[sweepCount % greenFees.length];
        const admin = adminPcts[sweepCount % adminPcts.length];
        const sched = scheduleTypes[sweepCount % scheduleTypes.length];
        sweepCount++;

        const cfg: BracketPayoutConfig = {
          entryFee: buyIn,
          addedMoney: added,
          venueGreenFeePerPlayer: green,
          adminFeePercentage: admin,
          roundToBill: bill,
          scheduleType: sched,
        };

        const summary = calculatePayoutPurse(count, cfg as PayoutConfig);

        // Invariant 1: Sum of tier payouts MUST exactly equal net prize purse to the dollar
        const totalAwarded = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
        expect(totalAwarded).toBe(summary.netPrizePurse);

        // Invariant 2: Gross pot calculation exactness
        expect(summary.grossEntryPot).toBe(count * buyIn);
        expect(summary.greenFeeDeductions).toBe(count * green);

        // Invariant 3: No negative payouts anywhere
        expect(summary.netPrizePurse).toBeGreaterThanOrEqual(0);
        for (const tier of summary.tiers) {
          expect(tier.totalTierAmount).toBeGreaterThanOrEqual(0);
          expect(tier.payoutPerPlayer).toBeGreaterThanOrEqual(0);
        }

        // Invariant 4: Non-first place tiers (which do not absorb breakage) must respect bill rounding
        for (let i = 1; i < summary.tiers.length; i++) {
          const tier = summary.tiers[i];
          if (tier.payoutPerPlayer > 0 && bill > 1) {
            expect(tier.payoutPerPlayer % bill).toBe(0);
          }
        }
      }
    }
    expect(sweepCount).toBeGreaterThanOrEqual(56);
  });

  it('Fuzzes EQUAL chop agreements across 2 to 4 surviving finalists: exact sum and zero dollar leakage', () => {
    const survivingCounts = [2, 3, 4];
    const pots = [300, 450, 750, 1000, 2500, 10000];
    const bills: Array<1 | 5 | 10> = [1, 5, 10];

    for (const count of survivingCounts) {
      for (const pot of pots) {
        for (const bill of bills) {
          const players = Array.from({ length: count }, (_, i) => ({
            playerId: `survivor_${i + 1}`,
            playerName: `Survivor ${i + 1}`,
            bracketLife: 'ALIVE' as const,
          }));

          const chop = calculateChop(pot, players, 'EQUAL', bill);
          expect(chop.isActive).toBe(true);
          expect(chop.players).toHaveLength(count);

          const sumFinal = chop.players.reduce((acc, p) => acc + p.finalAmount, 0);
          expect(sumFinal).toBe(pot);

          for (let i = 1; i < chop.players.length; i++) {
            const p = chop.players[i];
            expect(p.finalAmount).toBeGreaterThanOrEqual(0);
            if (bill > 1 && p.finalAmount > 0) {
              expect(p.finalAmount % bill).toBe(0);
            }
          }
        }
      }
    }
  });

  it('EQUAL chop preserves exact purse sum and zero cash leakage across small pots and high player counts', () => {
    // Verified: With 8 players and $100 pot, base each is $10.00 ($5 bill rounded floor).
    // Remainder of $20.00 is distributed as $5 bonus to first 4 players.
    // Top 4 players receive $15 each; remaining 4 receive $10 each. Total = $100.00 (0 leakage).
    const players = Array.from({ length: 8 }, (_, i) => ({
      playerId: `s_${i + 1}`,
      playerName: `Player ${i + 1}`,
      bracketLife: 'ALIVE' as const,
    }));

    const chop = calculateChop(100, players, 'EQUAL', 5);
    const sumFinal = chop.players.reduce((acc, p) => acc + p.finalAmount, 0);

    expect(sumFinal).toBe(100);
    expect(chop.players[0].finalAmount).toBe(15);
    expect(chop.players[1].finalAmount).toBe(15);
    expect(chop.players[2].finalAmount).toBe(15);
    expect(chop.players[3].finalAmount).toBe(15);
    expect(chop.players[4].finalAmount).toBe(10);
    expect(chop.players[7].finalAmount).toBe(10);
  });

  it('Fuzzes POSITION_WEIGHTED chop for Double Elimination: Winners Champ receives equity premium', () => {
    const pots = [100, 350, 600, 1000, 2500, 5000];
    const bills: Array<1 | 5 | 10> = [1, 5, 10];

    for (const pot of pots) {
      for (const bill of bills) {
        const finalists = [
          { playerId: 'w1', playerName: 'Undefeated Champ', bracketLife: 'WINNERS_CHAMP' as const },
          { playerId: 'l1', playerName: 'Losers Survivor', bracketLife: 'LOSERS_CHAMP' as const },
        ];

        const chop = calculateChop(pot, finalists, 'POSITION_WEIGHTED', bill);
        expect(chop.isActive).toBe(true);

        const winnersShare = chop.players.find((p) => p.bracketLife === 'WINNERS_CHAMP')!;
        const losersShare = chop.players.find((p) => p.bracketLife === 'LOSERS_CHAMP')!;

        expect(winnersShare.finalAmount + losersShare.finalAmount).toBe(pot);
        expect(winnersShare.finalAmount).toBeGreaterThanOrEqual(losersShare.finalAmount);

        if (bill > 1 && losersShare.finalAmount > 0) {
          expect(losersShare.finalAmount % bill).toBe(0);
        }
      }
    }
  });
});

describe('Challenger M4.1 — 10-Point Must Scoring, Clamping, & Dues Invariants', () => {
  const homeTeam: ChampsTeamConfig = {
    id: 'team_alpha', name: 'Alpha Masters', teamNumber: 10,
    players: [
      { id: 'p1', name: 'Ace', handicap: 8, fargoRate: 620 },
      { id: 'p2', name: 'Bob', handicap: 7, fargoRate: 580 },
      { id: 'p3', name: 'Cal', handicap: 8, fargoRate: 610 },
    ],
  };

  const awayTeam: ChampsTeamConfig = {
    id: 'team_beta', name: 'Beta Challengers', teamNumber: 11,
    players: [
      { id: 'p4', name: 'Dan', handicap: 6, fargoRate: 490 },
      { id: 'p5', name: 'Eli', handicap: 6, fargoRate: 500 },
      { id: 'p6', name: 'Fox', handicap: 5, fargoRate: 460 },
    ],
  };

  it('Stress tests 50 complete matches (600 racks): winner score is strictly 10, loser score is in [0, 7], rack sum in [10, 17]', () => {
    let totalRacksChecked = 0;

    for (let matchIdx = 1; matchIdx <= 50; matchIdx++) {
      const adapter = new ChampsLeagueAdapter(`champs_stress_${matchIdx}`);
      const context = createSimulationContext({ seed: matchIdx * 1234 });
      const matchId = `match_${matchIdx}`;
      adapter.createMatchSheet(matchId, homeTeam, awayTeam);

      for (let rackIdx = 0; rackIdx < 12; rackIdx++) {
        const rack = adapter.simulateRack(matchId, context);
        totalRacksChecked++;

        expect(rack.winnerScore).toBe(10);
        expect(rack.loserScore).toBeGreaterThanOrEqual(0);
        expect(rack.loserScore).toBeLessThanOrEqual(7);

        const rackTotal = rack.winnerScore + rack.loserScore;
        expect(rackTotal).toBeGreaterThanOrEqual(10);
        expect(rackTotal).toBeLessThanOrEqual(17);

        if (rack.feats?.shutout) {
          expect(rack.loserScore).toBe(0);
        }
      }

      expect(adapter.isMatchComplete(matchId, context)).toBe(true);
      const matchState = adapter.getMatchState(matchId);
      expect(matchState?.currentRackIndex).toBe(12);
      expect(matchState?.isComplete).toBe(true);
    }
    expect(totalRacksChecked).toBe(600);
  });

  it('Verifies handicap differential bonus (|H_home - H_away|) is awarded EVERY round to underdog team', () => {
    const adapter = new ChampsLeagueAdapter('hdcp_bonus_verifier');
    const homeTotalHdcp = homeTeam.players.reduce((s, p) => s + p.handicap, 0); // 8+7+8 = 23
    const awayTotalHdcp = awayTeam.players.reduce((s, p) => s + p.handicap, 0); // 6+6+5 = 17
    const expectedDiff = Math.abs(homeTotalHdcp - awayTotalHdcp); // 23 - 17 = 6

    expect(expectedDiff).toBe(6);
    const sheet = adapter.createMatchSheet('m_hdcp', homeTeam, awayTeam);
    expect(sheet.homeHandicapPoints).toBe(0);
    expect(sheet.awayHandicapPoints).toBe(6);

    for (const round of sheet.roundTotals) {
      expect(round.homeHandicapBonus).toBe(0);
      expect(round.awayHandicapBonus).toBe(6);
    }

    expect(sheet.totalMatchPointsAway).toBe(24);
    expect(sheet.totalMatchPointsHome).toBe(0);
  });

  it('Tracks cash envelope dues across multiple teams, substitutions, partial turn-ins, and credit rollovers', () => {
    const adapter = new ChampsLeagueAdapter('dues_multi_team');

    // 1. Team Alpha: 3 regular player start fees ($35 each = $105) + 2 sub fees ($10 each = $20)
    const accAlpha = adapter.assessSeasonStart(1, 'Alpha', 3, 2);
    expect(accAlpha.expectedTotal).toBe(125.0);
    expect(accAlpha.status).toBe('OWING');

    // Pay $100 cash envelope -> partial OWING ($25 remaining)
    adapter.recordDuesPayment(1, 100.0, 'CASH_ENVELOPE', 'Initial season turn-in');
    expect(accAlpha.collectedTotal).toBe(100.0);
    expect(accAlpha.balanceOwed).toBe(25.0);
    expect(accAlpha.status).toBe('OWING');

    // Pay $25 cash envelope -> exact PAID
    adapter.recordDuesPayment(1, 25.0, 'CASH_ENVELOPE', 'Remaining start fee');
    expect(accAlpha.balanceOwed).toBe(0.0);
    expect(accAlpha.status).toBe('PAID');

    // 2. Assess 3 weeks of weekly dues ($20 * 3 = $60)
    adapter.assessWeeklyDues(1, 'Alpha', 3);
    expect(accAlpha.expectedTotal).toBe(185.0);
    expect(accAlpha.balanceOwed).toBe(60.0);
    expect(accAlpha.status).toBe('OWING');

    // Team overpays by putting $100 in the cash envelope -> PREPAID credit of -$40
    adapter.recordDuesPayment(1, 100.0, 'CASH_ENVELOPE', 'Advance envelope');
    expect(accAlpha.collectedTotal).toBe(225.0);
    expect(accAlpha.balanceOwed).toBe(-40.0);
    expect(accAlpha.status).toBe('PREPAID');

    // Next 2 weeks assessed ($40) -> absorbs prepayment and balances back to exact $0.00 PAID
    adapter.assessWeeklyDues(1, 'Alpha', 2);
    expect(accAlpha.expectedTotal).toBe(225.0);
    expect(accAlpha.balanceOwed).toBe(0.0);
    expect(accAlpha.status).toBe('PAID');
  });
});
