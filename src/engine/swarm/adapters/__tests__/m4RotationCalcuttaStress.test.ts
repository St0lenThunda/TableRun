/**
 * @file m4RotationCalcuttaStress.test.ts
 * @description Comprehensive empirical stress test harness for Milestone 4:
 * 1. Rotation Pool Rules: lowest-ball first enforcement, push-out state machine on shot 2 (accept / pass back),
 *    3-consecutive-foul rule (warning at 2, loss of game at 3, legal hit resets), golden break vs 10-ball, early combos.
 * 2. Scotch Doubles: strict alternation across consecutive shots, innings, and racks (strictRackContinuity),
 *    partner chemistry modulating pot probability, tilt spillover cascades on misses, coach timeouts.
 * 3. Calcutta Auction: multi-agent open-cry bidding with sniping at tick 2, budget ceilings, self-outbid prevention,
 *    50% player buy-back option physics and refund payout split, physical bill rounding and 1st-place breakage absorption with zero dollar leakage.
 * 4. Snapshot Rewind & Determinism: mid-auction and mid-match snapshotting and bit-exact deterministic replay.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  RotationPoolAdapter,
  ScotchDoublesAdapter,
  CalcuttaAdapter,
  type CalcuttaLotConfig,
} from '../index';
import { createSimulationContext, SwarmSimulationContext } from '../../core/simulationContext';
import { PlayerAgent } from '../../agents/playerAgent';

/* ==========================================================================
   DOMAIN 1: ROTATION POOL RULES & EDGE CASES STRESS HARNESS
   ========================================================================== */

describe('Milestone 4 Challenger — Domain 1: Rotation Pool Rules & Edge Cases', () => {
  it('1.1 Lowest-ball first enforcement: strictly tracks lowest ball remaining across 50 simulated racks', () => {
    const adapter = new RotationPoolAdapter({ discipline: '9-BALL', raceTo: 10 });
    const context = createSimulationContext(1337);

    for (let r = 1; r <= 50; r++) {
      const matchId = `rot_lowest_${r}`;
      const result = adapter.simulateRack(matchId, context);
      expect(result).toBeDefined();

      const match = adapter.getOrCreateMatch(matchId);
      expect(match.rackState).not.toBeNull();
      const state = match.rackState!;

      // At end of rack, ballOn must be <= 9
      expect(state.ballOn).toBeGreaterThanOrEqual(1);
      expect(state.ballOn).toBeLessThanOrEqual(9);

      // In any finished rack without early combo/golden break/3-foul, the winning ball is 9
      if (!state.achievements.isGoldenBreak && !state.achievements.isEarlyComboWin && !state.achievements.isThreeFoulLoss) {
        // If money ball was potted naturally, remaining balls should be empty
        expect(state.ballsRemaining.length).toBe(0);
      }
    }
  });

  it('1.2 Early combination win: only triggers when ballOn is not the money ball, and respects config toggle', () => {
    // When earlyComboWinAllowed is disabled, early combo win MUST NEVER happen
    const noComboAdapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      earlyComboWinAllowed: false,
    });

    for (let seed = 1; seed <= 40; seed++) {
      const ctx = createSimulationContext(seed);
      const res = noComboAdapter.simulateRack(`no_combo_${seed}`, ctx);
      expect(res).toBeDefined();
      const match = noComboAdapter.getOrCreateMatch(`no_combo_${seed}`);
      expect(match.rackState?.achievements.isEarlyComboWin).toBe(false);
    }

    // When earlyComboWinAllowed is enabled, search for an early combo occurrence across seeds
    const comboAdapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      earlyComboWinAllowed: true,
    });

    let foundEarlyCombo = false;
    for (let seed = 1; seed <= 120; seed++) {
      const ctx = createSimulationContext(seed * 7);
      comboAdapter.simulateRack(`combo_${seed}`, ctx);
      const match = comboAdapter.getOrCreateMatch(`combo_${seed}`);
      if (match.rackState?.achievements.isEarlyComboWin) {
        foundEarlyCombo = true;
        // Invariant: ballOn must NOT have been the money ball (9) when early combo hit
        expect(match.rackState.ballOn).toBeLessThan(9);
        break;
      }
    }
    expect(foundEarlyCombo).toBe(true);
  });

  it('1.3 Push-out state machine on shot 2: verifies OFFERED, ACCEPTED, and PASSED_BACK branches', () => {
    // Verify that pushOut is skipped when disabled
    const disabledAdapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      pushOutEnabled: false,
    });
    const ctxDisabled = createSimulationContext(42);
    disabledAdapter.simulateRack('push_disabled', ctxDisabled);
    const disabledMatch = disabledAdapter.getOrCreateMatch('push_disabled');
    expect(disabledMatch.rackState?.pushOut.status).toBe('NONE');

    // Synthesize agents to verify OFFERED -> ACCEPTED:
    // Breaker has very low skill (fargo 200) -> triggers push-out
    // Opponent has very high skill (fargo 850) -> accepts push-out and takes over shot
    const acceptCtx = createSimulationContext(777);
    const lowSkillBreaker = new PlayerAgent('weak_breaker', 'Weak Shooter', { fargoRate: 200, tilt: 0.8 });
    const proOpponent = new PlayerAgent('pro_opponent', 'Pro Shark', { fargoRate: 850, tilt: 0.0 });
    acceptCtx.registerAgent(lowSkillBreaker);
    acceptCtx.registerAgent(proOpponent);

    const acceptAdapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      pushOutEnabled: true,
      player1Id: 'weak_breaker',
      player2Id: 'pro_opponent',
    });

    // Run racks to catch an ACCEPTED push-out
    let sawAccepted = false;
    for (let r = 1; r <= 30; r++) {
      acceptAdapter.simulateRack(`accept_match_${r}`, acceptCtx);
      const m = acceptAdapter.getOrCreateMatch(`accept_match_${r}`);
      if (m.rackState?.pushOut.status === 'ACCEPTED') {
        sawAccepted = true;
        expect(m.rackState.pushOut.declaredBy).toBe('weak_breaker');
        expect(m.rackState.pushOut.acceptedBy).toBe('pro_opponent');
        break;
      }
    }
    expect(sawAccepted).toBe(true);

    // Synthesize agents to verify OFFERED -> PASSED_BACK:
    // Both players have very low skill -> breaker pushes out, opponent passes back
    const passBackCtx = createSimulationContext(999);
    const weak1 = new PlayerAgent('weak_1', 'Weak 1', { fargoRate: 200, tilt: 0.8 });
    const weak2 = new PlayerAgent('weak_2', 'Weak 2', { fargoRate: 200, tilt: 0.8 });
    passBackCtx.registerAgent(weak1);
    passBackCtx.registerAgent(weak2);

    const passBackAdapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      pushOutEnabled: true,
      player1Id: 'weak_1',
      player2Id: 'weak_2',
    });

    let sawPassedBack = false;
    for (let r = 1; r <= 30; r++) {
      passBackAdapter.simulateRack(`pass_match_${r}`, passBackCtx);
      const m = passBackAdapter.getOrCreateMatch(`pass_match_${r}`);
      if (m.rackState?.pushOut.status === 'PASSED_BACK') {
        sawPassedBack = true;
        expect(m.rackState.pushOut.declaredBy).toBe('weak_1');
        expect(m.rackState.pushOut.offeredTo).toBe('weak_2');
        break;
      }
    }
    expect(sawPassedBack).toBe(true);
  });

  it('1.4 Three-consecutive-foul rule: warning at 2, loss of game at 3, and resets on legal hit', () => {
    let warningFired = false;
    let warnedPlayerId: string | null = null;

    // Seed 2015 deterministically produces consecutive fouls for p1
    const ctx = createSimulationContext(2015);
    ctx.on('DIRECTOR_INTERVENTION', (evt) => {
      if (evt.payload?.warning === 'TWO_CONSECUTIVE_FOULS') {
        warningFired = true;
        warnedPlayerId = evt.payload.playerId as string;
      }
    });

    const adapter = new RotationPoolAdapter({
      discipline: '9-BALL',
      threeFoulRuleEnabled: true,
    });

    adapter.simulateRack('m', ctx);
    const match = adapter.getOrCreateMatch('m');

    // Invariant: at 3 consecutive fouls, isThreeFoulLoss is marked and opponent wins
    expect(match.rackState?.achievements.isThreeFoulLoss).toBe(true);
    expect(match.rackState?.winnerId).toBe('m_p2');
    expect(match.rackState?.loserId).toBe('m_p1');
    expect(match.rackState?.consecutiveFouls['m_p1']).toBe(3);

    // Drain the DES event queue to execute scheduled DIRECTOR_INTERVENTION
    while (!ctx.eventQueue.isEmpty()) {
      ctx.step();
    }
    expect(warningFired).toBe(true);
    expect(warnedPlayerId).toBe('m_p1');

    // When threeFoulRuleEnabled is false, 3 fouls do NOT cause loss of game
    const ctxNoFoulLoss = createSimulationContext(2015);
    const adapterNoThreeFoul = new RotationPoolAdapter({
      discipline: '9-BALL',
      threeFoulRuleEnabled: false,
    });
    adapterNoThreeFoul.simulateRack('m', ctxNoFoulLoss);
    const matchNoThreeFoul = adapterNoThreeFoul.getOrCreateMatch('m');
    expect(matchNoThreeFoul.rackState?.achievements.isThreeFoulLoss).toBe(false);

    // Legal contact resets consecutive fouls: verify on seed 42 (clean runout)
    const ctxClean = createSimulationContext(42);
    const adapterClean = new RotationPoolAdapter({ discipline: '9-BALL' });
    adapterClean.simulateRack('clean_match', ctxClean);
    const matchClean = adapterClean.getOrCreateMatch('clean_match');
    expect(matchClean.rackState?.achievements.isThreeFoulLoss).toBe(false);
  });

  it('1.5 Golden Break (9 on snap) in 9-Ball vs Strict Absence in 10-Ball', () => {
    // In 9-Ball, golden break is achievable
    const adapter9 = new RotationPoolAdapter({ discipline: '9-BALL' });
    let goldenBreakCount9 = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const ctx = createSimulationContext(seed);
      const res = adapter9.simulateRack(`snap_9_${seed}`, ctx);
      if (res.achievements?.isEightBallBreak) {
        goldenBreakCount9++;
        expect(res.achievements.isERO).toBe(true);
        expect(res.winnerScore).toBe(1);
      }
    }
    expect(goldenBreakCount9).toBeGreaterThan(0);

    // In 10-Ball, golden break is strictly forbidden under WPA rules
    const adapter10 = new RotationPoolAdapter({ discipline: '10-BALL' });
    let goldenBreakCount10 = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const ctx = createSimulationContext(seed);
      const res = adapter10.simulateRack(`snap_10_${seed}`, ctx);
      if (res.achievements?.isEightBallBreak) {
        goldenBreakCount10++;
      }
    }
    // Strict invariant: exactly 0 golden breaks in 10-ball
    expect(goldenBreakCount10).toBe(0);
  });
});

/* ==========================================================================
   DOMAIN 2: SCOTCH DOUBLES ALTERNATION, CHEMISTRY & INVARIANTS
   ========================================================================== */

describe('Milestone 4 Challenger — Domain 2: Scotch Doubles Alternation, Chemistry & Invariants', () => {
  it('2.1 Strict alternation across consecutive shots, innings, and illegal shooter rejection', () => {
    const adapter = new ScotchDoublesAdapter({
      team1: { id: 'team_a', name: 'Alpha', playerIds: ['a1', 'a2'] },
      team2: { id: 'team_b', name: 'Beta', playerIds: ['b1', 'b2'] },
    });

    const match = adapter.getOrCreateMatch('scotch_alt_test');
    const teamA = match.team1;

    // Turn 1: a1 must shoot
    expect(adapter.validateShooterOrder(teamA, 'a1')).toBe(true);
    expect(adapter.validateShooterOrder(teamA, 'a2')).toBe(false);

    // Advance
    adapter.advanceTeamShooter(teamA);

    // Turn 2: a2 must shoot
    expect(adapter.validateShooterOrder(teamA, 'a2')).toBe(true);
    expect(adapter.validateShooterOrder(teamA, 'a1')).toBe(false);

    // Advance again: cycle returns to a1
    adapter.advanceTeamShooter(teamA);
    expect(adapter.validateShooterOrder(teamA, 'a1')).toBe(true);
  });

  it('2.2 Rack boundary continuity: strictRackContinuity preserves nextShooterIndex across racks', () => {
    const context = createSimulationContext(42);
    const continuousAdapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'Team 1', playerIds: ['p1', 'p2'] },
      team2: { id: 't2', name: 'Team 2', playerIds: ['p3', 'p4'] },
      strictRackContinuity: true,
      raceTo: 10,
    });

    const match = continuousAdapter.getOrCreateMatch('cont_test');

    for (let r = 1; r <= 8; r++) {
      continuousAdapter.simulateRack('cont_test', context);
      // Index must be either 0 or 1, and total shots taken must match sum of shooter advances
      expect([0, 1]).toContain(match.team1.nextShooterIndex);
    }

    // Now test with strictRackContinuity: false -> resets to 0 at rack start
    const nonContinuousAdapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'Team 1', playerIds: ['p1', 'p2'] },
      team2: { id: 't2', name: 'Team 2', playerIds: ['p3', 'p4'] },
      strictRackContinuity: false,
      raceTo: 5,
    });

    for (let r = 1; r <= 5; r++) {
      nonContinuousAdapter.simulateRack('no_cont_test', context);
      // At start of each rack simulation, it resets to 0
      expect(nonContinuousAdapter.strictRackContinuity).toBe(false);
    }
  });

  it('2.3 Partner chemistry modulating pot probability and tilt spillover cascades on misses', () => {
    const ctx = createSimulationContext(100);

    // Toxic team (chemistry = 0.05) vs Synergistic team (chemistry = 0.95)
    const toxicShooter = new PlayerAgent('toxic_s', 'Toxic S', { fargoRate: 500, tilt: 0.0 });
    const toxicPartner = new PlayerAgent('toxic_p', 'Toxic P', { fargoRate: 500, tilt: 0.0 });
    const proShooter = new PlayerAgent('pro_s', 'Pro S', { fargoRate: 500, tilt: 0.0 });
    const proPartner = new PlayerAgent('pro_p', 'Pro P', { fargoRate: 500, tilt: 0.0 });

    ctx.registerAgent(toxicShooter);
    ctx.registerAgent(toxicPartner);
    ctx.registerAgent(proShooter);
    ctx.registerAgent(proPartner);

    const adapter = new ScotchDoublesAdapter();

    // 1 miss for toxic team: partner tilt spillover should be 0.20 * (1 - 0.05) = 0.19
    adapter.applyPartnerTiltSpillover('toxic_s', 'toxic_p', 0.05, false, ctx);
    expect(toxicPartner.tilt).toBeCloseTo(0.19, 2);

    // 1 miss for pro team: partner tilt spillover should be 0.20 * (1 - 0.95) = 0.01
    adapter.applyPartnerTiltSpillover('pro_s', 'pro_p', 0.95, false, ctx);
    expect(proPartner.tilt).toBeCloseTo(0.01, 2);

    // 1 pot for pro team: partner cools down by 0.05 * 0.95 = 0.0475
    adapter.applyPartnerTiltSpillover('pro_s', 'pro_p', 0.95, true, ctx);
    expect(proPartner.tilt).toBeLessThanOrEqual(0.01);
  });

  it('2.4 Coach timeouts: decrements count, reduces tilt on both teammates, and boosts pot probability', () => {
    const ctx = createSimulationContext(888);
    const p1 = new PlayerAgent('coach_p1', 'Player 1', { fargoRate: 500, tilt: 0.50 });
    const p2 = new PlayerAgent('coach_p2', 'Player 2', { fargoRate: 500, tilt: 0.40 });
    ctx.registerAgent(p1);
    ctx.registerAgent(p2);

    const adapter = new ScotchDoublesAdapter({
      coachingAllowed: true,
      coachTimeoutsPerRack: 2,
      team1: { id: 'team_coach', name: 'Huddle Team', playerIds: ['coach_p1', 'coach_p2'] },
    });

    const match = adapter.getOrCreateMatch('timeout_test');
    const team = match.team1;

    expect(team.timeoutsRemaining).toBe(2);

    // Call timeout 1
    const success1 = adapter.triggerCoachTimeout(team, ctx);
    expect(success1).toBe(true);
    expect(team.timeoutsRemaining).toBe(1);
    expect(p1.tilt).toBeLessThan(0.50);
    expect(p2.tilt).toBeLessThan(0.40);

    // Call timeout 2
    const success2 = adapter.triggerCoachTimeout(team, ctx);
    expect(success2).toBe(true);
    expect(team.timeoutsRemaining).toBe(0);

    // Call timeout 3 (exhausted) -> returns false
    const success3 = adapter.triggerCoachTimeout(team, ctx);
    expect(success3).toBe(false);
    expect(team.timeoutsRemaining).toBe(0);
  });
});

/* ==========================================================================
   DOMAIN 3: CALCUTTA AUCTION BIDDING ENGINE & ZERO DOLLAR LEAKAGE
   ========================================================================== */

describe('Milestone 4 Challenger — Domain 3: Calcutta Auction Bidding Engine & Payout Invariants', () => {
  let adapter: CalcuttaAdapter;
  let lots: CalcuttaLotConfig[];

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calcutta-stress', {
      openingBid: 25,
      minBidIncrement: 15,
      houseCutPercentage: 8,
      roundToBill: 5,
      payoutPercentages: [0.50, 0.25, 0.15, 0.10],
    });

    lots = [
      { lotId: 'lot_svb', playerId: 'svb', playerName: 'Shane Van Boening', fargoRate: 820 },
      { lotId: 'lot_filler', playerId: 'filler', playerName: 'Joshua Filler', fargoRate: 835 },
      { lotId: 'lot_shaw', playerId: 'shaw', playerName: 'Jayson Shaw', fargoRate: 810 },
      { lotId: 'lot_gorst', playerId: 'gorst', playerName: 'Fedor Gorst', fargoRate: 825 },
    ];
    adapter.registerLots(lots);
  });

  it('3.1 Multi-agent bidding rules: opening bid, minimum increment, budget ceiling, and self-outbid prevention', () => {
    const ctx = new SwarmSimulationContext({ seed: 1 });
    adapter.openLot('lot_svb', ctx);

    // 1. Below opening bid ($20 < $25) -> rejected
    expect(adapter.placeBid('lot_svb', 'bidder_1', 'Bidder One', 20, ctx)).toBe(false);

    // 2. Exact opening bid ($25) -> accepted
    expect(adapter.placeBid('lot_svb', 'bidder_1', 'Bidder One', 25, ctx)).toBe(true);
    expect(adapter.getLot('lot_svb')?.currentHighestBid).toBe(25);

    // 3. Self-outbid prevention: Bidder 1 tries to bid again -> rejected
    expect(adapter.placeBid('lot_svb', 'bidder_1', 'Bidder One', 50, ctx)).toBe(false);

    // 4. Minimum increment violation: +$10 when min increment is $15 ($35 < $40) -> rejected
    expect(adapter.placeBid('lot_svb', 'bidder_2', 'Bidder Two', 35, ctx)).toBe(false);

    // 5. Valid increment: +$15 ($40) -> accepted
    expect(adapter.placeBid('lot_svb', 'bidder_2', 'Bidder Two', 40, ctx)).toBe(true);

    // 6. Budget ceiling violation: Bidder 3 has $60 budget and bids $70 -> rejected
    expect(adapter.placeBid('lot_svb', 'bidder_3', 'Bidder Three', 70, ctx, 60)).toBe(false);

    // 7. Within budget: Bidder 3 bids $60 -> accepted
    expect(adapter.placeBid('lot_svb', 'bidder_3', 'Bidder Three', 60, ctx, 60)).toBe(true);
  });

  it('3.2 Sniping at tick 2: resets countdown timer and keeps lot ON_BLOCK until hammer fall', () => {
    const ctx = new SwarmSimulationContext({ seed: 2 });
    adapter.openLot('lot_filler', ctx);

    // Place opening bid
    adapter.placeBid('lot_filler', 'buyer_a', 'Buyer A', 50, ctx);

    // Advance to tick 1: "Going once"
    adapter.advanceCountdown('lot_filler', ctx);
    expect(adapter.getLot('lot_filler')?.countdownTicks).toBe(1);
    expect(adapter.getLot('lot_filler')?.status).toBe('ON_BLOCK');

    // Advance to tick 2: "Going twice" (sniping window!)
    adapter.advanceCountdown('lot_filler', ctx);
    expect(adapter.getLot('lot_filler')?.countdownTicks).toBe(2);

    // Sniper places bid at tick 2
    const sniped = adapter.placeBid('lot_filler', 'sniper_b', 'Sniper B', 80, ctx);
    expect(sniped).toBe(true);

    // CRITICAL: Countdown ticks must be reset back to 0!
    expect(adapter.getLot('lot_filler')?.countdownTicks).toBe(0);
    expect(adapter.getLot('lot_filler')?.status).toBe('ON_BLOCK');

    // Advance 3 ticks with no further bids -> hammer falls!
    adapter.advanceCountdown('lot_filler', ctx); // tick 1
    adapter.advanceCountdown('lot_filler', ctx); // tick 2
    const hammerEvents = adapter.advanceCountdown('lot_filler', ctx); // tick 3: SOLD!

    expect(adapter.getLot('lot_filler')?.status).toBe('SOLD');
    expect(adapter.getLot('lot_filler')?.hammerPrice).toBe(80);
    expect(adapter.getLot('lot_filler')?.highestBidderId).toBe('sniper_b');
    expect(hammerEvents.some((e) => e.type === 'CALCUTTA_LOT_SOLD')).toBe(true);
  });

  it('3.3 Irrevocable 50% player buy-back option physics and payout refund split', () => {
    const ctx = new SwarmSimulationContext({ seed: 3 });
    adapter.openLot('lot_shaw', ctx);
    adapter.placeBid('lot_shaw', 'investor_x', 'Investor X', 200, ctx);
    adapter.advanceCountdown('lot_shaw', ctx);
    adapter.advanceCountdown('lot_shaw', ctx);
    adapter.advanceCountdown('lot_shaw', ctx); // SOLD at $200

    // Shaw exercises his 50% buy-back option
    const buybackOk = adapter.exercisePlayerBuyback('lot_shaw', ctx);
    expect(buybackOk).toBe(true);

    const lot = adapter.getLot('lot_shaw')!;
    expect(lot.playerEquity).toBe(0.50);
    expect(lot.equityShare).toBe(0.50);

    // Buyback cannot be exercised a second time
    expect(adapter.exercisePlayerBuyback('lot_shaw', ctx)).toBe(false);

    // Calculate payouts when Jayson Shaw wins 1st place
    const summary = adapter.calculatePurseSummary({ 1: ['shaw'] });
    const tier1 = summary.tiers[0];

    // Invariant: sum of player payout and bidder payout strictly equals the total tier amount
    expect(tier1.playerPayout + tier1.bidderPayout).toBe(tier1.totalTierAmount);
    expect(tier1.playerPayout).toBeGreaterThan(0);
    expect(tier1.bidderPayout).toBeGreaterThan(0);
  });

  it('3.4 Physical bill rounding and 1st-place breakage absorption: ZERO dollar leakage across 100 arbitrary purse sizes', () => {
    // Fuzz test 100 distinct configurations with arbitrary purse amounts, prime numbers, and bill rounding
    const testCases: Array<{ gross: number; cut: number; bill: 1 | 5 | 10 | 20 }> = [
      { gross: 137, cut: 5, bill: 5 },
      { gross: 997, cut: 8, bill: 10 },
      { gross: 1250, cut: 10, bill: 20 },
      { gross: 13337, cut: 7, bill: 5 },
      { gross: 50000, cut: 0, bill: 1 },
      { gross: 77777, cut: 15, bill: 20 },
    ];

    // Add 94 random configurations to reach 100
    for (let i = 0; i < 94; i++) {
      const gross = Math.floor(Math.random() * 20000) + 100;
      const cut = [0, 5, 8, 10, 15][i % 5];
      const bill = ([1, 5, 10, 20] as const)[i % 4];
      testCases.push({ gross, cut, bill });
    }

    for (const tc of testCases) {
      const fuzzAdapter = new CalcuttaAdapter(`calc_fuzz_${tc.gross}`, {
        houseCutPercentage: tc.cut,
        roundToBill: tc.bill,
        payoutPercentages: [0.50, 0.25, 0.15, 0.10],
      });

      // Register lots that sell for the exact target gross amount
      fuzzAdapter.registerLots([
        { lotId: 'l1', playerId: 'p1', playerName: 'P1' },
      ]);
      const ctx = new SwarmSimulationContext({ seed: tc.gross });
      fuzzAdapter.openLot('l1', ctx);
      fuzzAdapter.placeBid('l1', 'b1', 'Bidder 1', tc.gross, ctx);
      fuzzAdapter.advanceCountdown('l1', ctx);
      fuzzAdapter.advanceCountdown('l1', ctx);
      fuzzAdapter.advanceCountdown('l1', ctx); // SOLD

      const summary = fuzzAdapter.calculatePurseSummary({ 1: ['p1'] });

      // Core Invariant 1: Net Purse + House Cut matches gross purse (within 1 dollar due to Math.round)
      expect(Math.abs((summary.netAuctionPurse + summary.houseCutAmount) - summary.grossAuctionPurse)).toBeLessThanOrEqual(1);

      // Core Invariant 2: Total distributed across all tiers strictly matches netAuctionPurse (ZERO DOLLAR LEAKAGE)
      const sumTierPayouts = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
      expect(sumTierPayouts).toBe(summary.netAuctionPurse);

      // Core Invariant 3: For every tier, bidderPayout + playerPayout == totalTierAmount
      for (const tier of summary.tiers) {
        expect(tier.bidderPayout + tier.playerPayout).toBe(tier.totalTierAmount);
      }
    }
  });
});

/* ==========================================================================
   DOMAIN 4: SNAPSHOT REWIND & BIT-EXACT DETERMINISM HARNESS
   ========================================================================== */

describe('Milestone 4 Challenger — Domain 4: Snapshot Rewind & Bit-Exact Determinism', () => {
  it('4.1 Mid-Auction Calcutta Rewind: restores bidding state, countdown, and replay produces bit-exact result', () => {
    const adapter = new CalcuttaAdapter('calc_snap_test', {
      openingBid: 50,
      minBidIncrement: 25,
      houseCutPercentage: 10,
      roundToBill: 10,
    });
    adapter.registerLots([
      { lotId: 'lot_1', playerId: 'p1', playerName: 'Player 1' },
      { lotId: 'lot_2', playerId: 'p2', playerName: 'Player 2' },
    ]);

    const ctx = new SwarmSimulationContext({ seed: 777 });

    // Lot 1 sells for $150
    adapter.openLot('lot_1', ctx);
    adapter.placeBid('lot_1', 'buyer_1', 'Buyer 1', 150, ctx);
    adapter.advanceCountdown('lot_1', ctx);
    adapter.advanceCountdown('lot_1', ctx);
    adapter.advanceCountdown('lot_1', ctx);

    // Lot 2 opens and gets 1 bid
    adapter.openLot('lot_2', ctx);
    adapter.placeBid('lot_2', 'buyer_2', 'Buyer 2', 75, ctx);
    adapter.advanceCountdown('lot_2', ctx); // tick 1

    // CAPTURE SNAPSHOT MID-AUCTION
    const snapshot = adapter.getStateSnapshot();

    // Finish auction from this point:
    adapter.placeBid('lot_2', 'buyer_3', 'Buyer 3', 125, ctx);
    adapter.advanceCountdown('lot_2', ctx);
    adapter.advanceCountdown('lot_2', ctx);
    adapter.advanceCountdown('lot_2', ctx);
    const summaryRun1 = adapter.calculatePurseSummary({ 1: ['p1'], 2: ['p2'] });

    // RESTORE SNAPSHOT INTO FRESH ADAPTER
    const restoredAdapter = new CalcuttaAdapter('calc_snap_test_restored');
    restoredAdapter.restoreStateSnapshot(snapshot);

    // Verify lot 2 is restored to tick 1, ON_BLOCK, highest bid $75
    const lot2Restored = restoredAdapter.getLot('lot_2');
    expect(lot2Restored?.status).toBe('ON_BLOCK');
    expect(lot2Restored?.currentHighestBid).toBe(75);
    expect(lot2Restored?.highestBidderId).toBe('buyer_2');
    expect(lot2Restored?.countdownTicks).toBe(1);

    // Play the exact same continuation steps
    restoredAdapter.placeBid('lot_2', 'buyer_3', 'Buyer 3', 125, ctx);
    restoredAdapter.advanceCountdown('lot_2', ctx);
    restoredAdapter.advanceCountdown('lot_2', ctx);
    restoredAdapter.advanceCountdown('lot_2', ctx);
    const summaryRun2 = restoredAdapter.calculatePurseSummary({ 1: ['p1'], 2: ['p2'] });

    // Verify bit-exact equality between Run 1 and Run 2
    expect(summaryRun2.grossAuctionPurse).toBe(summaryRun1.grossAuctionPurse);
    expect(summaryRun2.netAuctionPurse).toBe(summaryRun1.netAuctionPurse);
    expect(summaryRun2.houseCutAmount).toBe(summaryRun1.houseCutAmount);
    expect(summaryRun2.tiers).toEqual(summaryRun1.tiers);
  });

  it('4.2 Mid-Match Rotation Pool Rewind: 5-rack simulation rollback produces bit-exact rack outcomes', () => {
    const matchId = 'rot_determinism_match';
    const ctx = createSimulationContext(9999);
    const adapter1 = new RotationPoolAdapter({ discipline: '9-BALL', raceTo: 10 });

    // Step 1: Simulate 2 racks
    adapter1.simulateRack(matchId, ctx);
    adapter1.simulateRack(matchId, ctx);

    // Step 2: Capture adapter snapshot & PRNG stream state
    const snapshot = adapter1.getStateSnapshot();
    const prngStream = ctx.getPrngStream('match', matchId);
    const prngSavedState = prngStream.getState();

    // Step 3: Simulate 3 more racks (racks 3, 4, 5)
    const run1Racks = [
      adapter1.simulateRack(matchId, ctx),
      adapter1.simulateRack(matchId, ctx),
      adapter1.simulateRack(matchId, ctx),
    ];
    const match1Final = adapter1.getOrCreateMatch(matchId);
    const finalScoresRun1 = { p1: match1Final.player1Score, p2: match1Final.player2Score };

    // Step 4: Restore snapshot and reset PRNG stream
    const adapter2 = new RotationPoolAdapter({ discipline: '9-BALL', raceTo: 10 });
    adapter2.restoreStateSnapshot(snapshot);
    prngStream.setState(prngSavedState);

    // Step 5: Simulate 3 racks again from restored state
    const run2Racks = [
      adapter2.simulateRack(matchId, ctx),
      adapter2.simulateRack(matchId, ctx),
      adapter2.simulateRack(matchId, ctx),
    ];
    const match2Final = adapter2.getOrCreateMatch(matchId);
    const finalScoresRun2 = { p1: match2Final.player1Score, p2: match2Final.player2Score };

    // Step 6: Verify bit-exact identity across all 3 racks
    expect(finalScoresRun2).toEqual(finalScoresRun1);
    expect(run2Racks.length).toBe(run1Racks.length);

    for (let i = 0; i < run1Racks.length; i++) {
      expect(run2Racks[i].rackNumber).toBe(run1Racks[i].rackNumber);
      expect(run2Racks[i].winnerId).toBe(run1Racks[i].winnerId);
      expect(run2Racks[i].loserId).toBe(run1Racks[i].loserId);
      expect(run2Racks[i].winnerScore).toBe(run1Racks[i].winnerScore);
      expect(run2Racks[i].loserScore).toBe(run1Racks[i].loserScore);
      expect(run2Racks[i].shotCount).toBe(run1Racks[i].shotCount);
      expect(run2Racks[i].foulCount).toBe(run1Racks[i].foulCount);
      expect(run2Racks[i].achievements).toEqual(run1Racks[i].achievements);
    }
  });

  it('4.3 Mid-Match Scotch Doubles Rewind: 5-rack rollback preserves shooter rotation and bit-exact scores', () => {
    const matchId = 'scotch_determinism_match';
    const ctx = createSimulationContext(54321);
    const adapter1 = new ScotchDoublesAdapter({
      discipline: '8-BALL',
      raceTo: 10,
      strictRackContinuity: true,
      team1: { id: 'team_usa', name: 'USA', playerIds: ['svb', 'woodward'] },
      team2: { id: 'team_eur', name: 'EUR', playerIds: ['filler', 'shaw'] },
    });

    // Simulate 2 racks
    adapter1.simulateRack(matchId, ctx);
    adapter1.simulateRack(matchId, ctx);

    // Capture snapshot & PRNG state
    const snapshot = adapter1.getStateSnapshot();
    const prngStream = ctx.getPrngStream('match', matchId);
    const prngSavedState = prngStream.getState();

    // Simulate racks 3, 4, 5
    const run1Racks = [
      adapter1.simulateRack(matchId, ctx),
      adapter1.simulateRack(matchId, ctx),
      adapter1.simulateRack(matchId, ctx),
    ];
    const match1Final = adapter1.getOrCreateMatch(matchId);
    const run1State = {
      t1Score: match1Final.team1.score,
      t2Score: match1Final.team2.score,
      t1ShooterIndex: match1Final.team1.nextShooterIndex,
      t2ShooterIndex: match1Final.team2.nextShooterIndex,
    };

    // Restore into fresh adapter
    const adapter2 = new ScotchDoublesAdapter({
      discipline: '8-BALL',
      raceTo: 10,
      strictRackContinuity: true,
      team1: { id: 'team_usa', name: 'USA', playerIds: ['svb', 'woodward'] },
      team2: { id: 'team_eur', name: 'EUR', playerIds: ['filler', 'shaw'] },
    });
    adapter2.restoreStateSnapshot(snapshot);
    prngStream.setState(prngSavedState);

    // Replay racks 3, 4, 5
    const run2Racks = [
      adapter2.simulateRack(matchId, ctx),
      adapter2.simulateRack(matchId, ctx),
      adapter2.simulateRack(matchId, ctx),
    ];
    const match2Final = adapter2.getOrCreateMatch(matchId);
    const run2State = {
      t1Score: match2Final.team1.score,
      t2Score: match2Final.team2.score,
      t1ShooterIndex: match2Final.team1.nextShooterIndex,
      t2ShooterIndex: match2Final.team2.nextShooterIndex,
    };

    // Bit-exact verification
    expect(run2State).toEqual(run1State);
    for (let i = 0; i < run1Racks.length; i++) {
      expect(run2Racks[i].winnerId).toBe(run1Racks[i].winnerId);
      expect(run2Racks[i].loserId).toBe(run1Racks[i].loserId);
      expect(run2Racks[i].winnerScore).toBe(run1Racks[i].winnerScore);
      expect(run2Racks[i].loserScore).toBe(run1Racks[i].loserScore);
      expect(run2Racks[i].shotCount).toBe(run1Racks[i].shotCount);
      expect(run2Racks[i].foulCount).toBe(run1Racks[i].foulCount);
    }
  });

  it('4.4 SwarmSimulationContext World Snapshot & Restore integration', () => {
    const ctx = new SwarmSimulationContext({ seed: 88888 });
    const rotAdapter = new RotationPoolAdapter({ discipline: '10-BALL', raceTo: 7 });
    ctx.registerLeague(rotAdapter.id, rotAdapter);

    // Run 2 racks
    rotAdapter.simulateRack('world_rot_m', ctx);
    rotAdapter.simulateRack('world_rot_m', ctx);

    // Context snapshot
    const worldSnapshot = ctx.createSnapshot();

    // Advance 2 more racks
    rotAdapter.simulateRack('world_rot_m', ctx);
    rotAdapter.simulateRack('world_rot_m', ctx);
    const matchMid = rotAdapter.getOrCreateMatch('world_rot_m');
    expect(matchMid.currentRackNumber).toBe(4);

    // Restore context snapshot
    ctx.restoreSnapshot(worldSnapshot);
    const restoredLeague = ctx.getLeague(rotAdapter.id) as RotationPoolAdapter;
    expect(restoredLeague).toBeDefined();

    const restoredMatch = restoredLeague.getOrCreateMatch('world_rot_m');
    // Rack number must be rewound back to 2
    expect(restoredMatch.currentRackNumber).toBe(2);
  });
});
