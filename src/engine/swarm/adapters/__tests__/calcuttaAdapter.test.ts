/**
 * @file calcuttaAdapter.test.ts
 * @description Comprehensive unit and behavioral test suite for CalcuttaAdapter.
 * Verifies lot lifecycle, bidding mechanics, pacing and countdown resets, budget ceilings,
 * self-outbid prevention, sniping behavior, irrevocable 50% player buy-backs,
 * gross/net purse distribution math with physical bill rounding, 1st-place breakage absorption,
 * and state snapshot serialization.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CalcuttaAdapter,
  type CalcuttaLotConfig,
} from '../calcuttaAdapter';
import { SwarmSimulationContext } from '../../core/simulationContext';

describe('CalcuttaAdapter — Lot Lifecycle & Opening Bids', () => {
  let adapter: CalcuttaAdapter;
  let lots: CalcuttaLotConfig[];

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-test', {
      openingBid: 20,
      minBidIncrement: 10,
      houseCutPercentage: 5,
      roundToBill: 5,
    });
    lots = [
      { lotId: 'lot_1', playerId: 'p1', playerName: 'Shane Van Boening', fargoRate: 820, seed: 1 },
      { lotId: 'lot_2', playerId: 'p2', playerName: 'Fedov Gorst', fargoRate: 815, seed: 2 },
      { lotId: 'lot_3', playerId: 'p3', playerName: 'Jayson Shaw', fargoRate: 805, seed: 3 },
      { lotId: 'lot_4', playerId: 'p4', playerName: 'Skyler Woodward', fargoRate: 780, seed: 4 },
    ];
    adapter.registerLots(lots);
  });

  it('registers lots in UPCOMING status with default values', () => {
    expect(adapter.getAllLots()).toHaveLength(4);
    const lot1 = adapter.getLot('lot_1');
    expect(lot1).toBeDefined();
    expect(lot1?.status).toBe('UPCOMING');
    expect(lot1?.currentHighestBid).toBe(0);
    expect(lot1?.highestBidderId).toBeNull();
    expect(lot1?.countdownTicks).toBe(0);
    expect(lot1?.playerEquity).toBe(0.0);
    expect(lot1?.equityShare).toBe(1.0);
  });

  it('opens lot to ON_BLOCK and emits CALCUTTA_LOT_ON_BLOCK', () => {
    const context = new SwarmSimulationContext({ seed: 1 });
    const events = adapter.openLot('lot_1', context);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('CALCUTTA_LOT_ON_BLOCK');
    expect(events[0].targetId).toBe('lot_1');
    expect(events[0].payload).toMatchObject({
      lotId: 'lot_1',
      playerId: 'p1',
      openingBid: 20,
    });

    const lot1 = adapter.getLot('lot_1');
    expect(lot1?.status).toBe('ON_BLOCK');
    expect(adapter.getActiveLotId()).toBe('lot_1');
  });

  it('throws when attempting to open a non-existent or already active lot', () => {
    expect(() => adapter.openLot('unknown_lot')).toThrow(/not found/);

    adapter.openLot('lot_1');
    expect(() => adapter.openLot('lot_1')).toThrow(/Cannot open lot/);
  });
});

describe('CalcuttaAdapter — Bidding Mechanics, Increments & Budget Ceilings', () => {
  let adapter: CalcuttaAdapter;
  let context: SwarmSimulationContext;

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-bidding', {
      openingBid: 20,
      minBidIncrement: 10,
    });
    adapter.registerLots([
      { lotId: 'lot_1', playerId: 'p1', playerName: 'Joshua Filler', fargoRate: 830 },
    ]);
    context = new SwarmSimulationContext({ seed: 42 });
    adapter.openLot('lot_1', context);
  });

  it('requires opening bid to be at least openingBid ($20)', () => {
    // Under opening bid ($15 < $20)
    const rejected = adapter.placeBid('lot_1', 'bidder_A', 'Alice', 15, context);
    expect(rejected).toBe(false);

    // Exact opening bid ($20)
    const accepted = adapter.placeBid('lot_1', 'bidder_A', 'Alice', 20, context);
    expect(accepted).toBe(true);
    expect(adapter.getLot('lot_1')?.currentHighestBid).toBe(20);
    expect(adapter.getLot('lot_1')?.highestBidderId).toBe('bidder_A');
  });

  it('enforces minimum bid increment ($10)', () => {
    adapter.placeBid('lot_1', 'bidder_A', 'Alice', 50, context);

    // Increment < $10 ($55 is only +$5) -> rejected
    const underIncrement = adapter.placeBid('lot_1', 'bidder_B', 'Bob', 55, context);
    expect(underIncrement).toBe(false);

    // Increment >= $10 ($60 is +$10) -> accepted
    const validIncrement = adapter.placeBid('lot_1', 'bidder_B', 'Bob', 60, context);
    expect(validIncrement).toBe(true);
    expect(adapter.getLot('lot_1')?.currentHighestBid).toBe(60);
    expect(adapter.getLot('lot_1')?.highestBidderId).toBe('bidder_B');
  });

  it('prevents self-outbidding', () => {
    adapter.placeBid('lot_1', 'bidder_A', 'Alice', 50, context);

    // Alice tries to outbid herself
    const selfOutbid = adapter.placeBid('lot_1', 'bidder_A', 'Alice', 80, context);
    expect(selfOutbid).toBe(false);
    expect(adapter.getLot('lot_1')?.currentHighestBid).toBe(50);
  });

  it('enforces available budget ceiling', () => {
    // Bidder has $100 budget
    const overBudget = adapter.placeBid('lot_1', 'bidder_C', 'Charlie', 120, context, 100);
    expect(overBudget).toBe(false);

    const withinBudget = adapter.placeBid('lot_1', 'bidder_C', 'Charlie', 90, context, 100);
    expect(withinBudget).toBe(true);
    expect(adapter.getLot('lot_1')?.currentHighestBid).toBe(90);
  });
});

describe('CalcuttaAdapter — Countdown Pacing, Sniping & Hammer Fall', () => {
  let adapter: CalcuttaAdapter;
  let context: SwarmSimulationContext;

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-countdown', {
      openingBid: 20,
      minBidIncrement: 10,
    });
    adapter.registerLots([
      { lotId: 'lot_active', playerId: 'p1', playerName: 'Carlo Biado' },
      { lotId: 'lot_empty', playerId: 'p2', playerName: 'No Bids' },
    ]);
    context = new SwarmSimulationContext({ seed: 77 });
  });

  it('advances countdown ticks and resets to 0 on new bid (sniping defense)', () => {
    adapter.openLot('lot_active', context);
    adapter.placeBid('lot_active', 'bidder_1', 'Dave', 50, context);

    // Tick 1: "Going once"
    let events = adapter.advanceCountdown('lot_active', context);
    expect(events).toHaveLength(0);
    expect(adapter.getLot('lot_active')?.countdownTicks).toBe(1);

    // Tick 2: "Going twice"
    events = adapter.advanceCountdown('lot_active', context);
    expect(events).toHaveLength(0);
    expect(adapter.getLot('lot_active')?.countdownTicks).toBe(2);

    // Snipe bid placed at Tick 2 resets countdown to 0!
    const sniped = adapter.placeBid('lot_active', 'sniper_99', 'Sniper Sam', 70, context);
    expect(sniped).toBe(true);
    expect(adapter.getLot('lot_active')?.countdownTicks).toBe(0);
    expect(adapter.getLot('lot_active')?.highestBidderId).toBe('sniper_99');

    // Run countdown to 3
    adapter.advanceCountdown('lot_active', context); // Tick 1
    adapter.advanceCountdown('lot_active', context); // Tick 2
    events = adapter.advanceCountdown('lot_active', context); // Tick 3 => SOLD!

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('CALCUTTA_LOT_SOLD');
    expect(events[0].payload).toMatchObject({
      lotId: 'lot_active',
      highestBidderId: 'sniper_99',
      hammerPrice: 70,
    });

    const lot = adapter.getLot('lot_active');
    expect(lot?.status).toBe('SOLD');
    expect(lot?.hammerPrice).toBe(70);
    expect(adapter.getActiveLotId()).toBeNull();
  });

  it('marks lot as PASSED if 3 countdown ticks occur with no bids', () => {
    adapter.openLot('lot_empty', context);
    expect(adapter.getLot('lot_empty')?.countdownTicks).toBe(0);

    adapter.advanceCountdown('lot_empty', context); // 1
    adapter.advanceCountdown('lot_empty', context); // 2
    const events = adapter.advanceCountdown('lot_empty', context); // 3 => PASSED!

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('CALCUTTA_LOT_PASSED');
    expect(adapter.getLot('lot_empty')?.status).toBe('PASSED');
  });
});

describe('CalcuttaAdapter — Irrevocable 50% Player Equity Buy-Back', () => {
  let adapter: CalcuttaAdapter;
  let context: SwarmSimulationContext;

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-buyback');
    adapter.registerLots([
      { lotId: 'lot_1', playerId: 'p1', playerName: 'Francisco Sanchez Ruiz' },
    ]);
    context = new SwarmSimulationContext({ seed: 101 });
    adapter.openLot('lot_1', context);
    adapter.placeBid('lot_1', 'buyer_1', 'Investor Ken', 200, context);
    adapter.advanceCountdown('lot_1', context);
    adapter.advanceCountdown('lot_1', context);
    adapter.advanceCountdown('lot_1', context); // SOLD for $200
  });

  it('allows player to buy back 50% equity for half the hammer price ($100)', () => {
    const lot = adapter.getLot('lot_1');
    expect(lot?.status).toBe('SOLD');
    expect(lot?.hammerPrice).toBe(200);
    expect(lot?.playerEquity).toBe(0.0);
    expect(lot?.equityShare).toBe(1.0);

    // Player exercises buyback
    const exercised = adapter.exercisePlayerBuyback('lot_1', context);
    expect(exercised).toBe(true);

    expect(lot?.playerEquity).toBe(0.50);
    expect(lot?.equityShare).toBe(0.50);

    // Cannot buy back twice
    const secondBuyback = adapter.exercisePlayerBuyback('lot_1', context);
    expect(secondBuyback).toBe(false);
  });

  it('rejects buyback on unsold or non-existent lots', () => {
    adapter.registerLots([{ lotId: 'lot_unsold', playerId: 'p2', playerName: 'Unsold Player' }]);
    expect(adapter.exercisePlayerBuyback('lot_unsold', context)).toBe(false);
    expect(adapter.exercisePlayerBuyback('lot_fake', context)).toBe(false);
  });
});

describe('CalcuttaAdapter — Purse Accumulation, Rounding & Breakage Absorption', () => {
  let adapter: CalcuttaAdapter;
  let context: SwarmSimulationContext;

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-purse', {
      houseCutPercentage: 5,
      roundToBill: 5,
      payoutPercentages: [0.50, 0.25, 0.15, 0.10], // 1st, 2nd, 3rd, 4th
    });
    adapter.registerLots([
      { lotId: 'l1', playerId: 'p1', playerName: 'Player 1' },
      { lotId: 'l2', playerId: 'p2', playerName: 'Player 2' },
      { lotId: 'l3', playerId: 'p3', playerName: 'Player 3' },
      { lotId: 'l4', playerId: 'p4', playerName: 'Player 4' },
    ]);
    context = new SwarmSimulationContext({ seed: 555 });

    // Sell lots to generate exactly $1,000 gross purse
    // l1: $400, l2: $300, l3: $200, l4: $100
    const bids = [400, 300, 200, 100];
    ['l1', 'l2', 'l3', 'l4'].forEach((lotId, idx) => {
      adapter.openLot(lotId, context);
      adapter.placeBid(lotId, `bidder_${idx}`, `Buyer ${idx}`, bids[idx], context);
      adapter.advanceCountdown(lotId, context);
      adapter.advanceCountdown(lotId, context);
      adapter.advanceCountdown(lotId, context);
    });
  });

  it('calculates gross purse, 5% house cut, and net purse accurately', () => {
    const summary = adapter.calculatePurseSummary();
    expect(summary.totalLots).toBe(4);
    expect(summary.soldLotsCount).toBe(4);
    expect(summary.grossAuctionPurse).toBe(1000);
    expect(summary.houseCutAmount).toBe(50); // 5% of 1000
    expect(summary.netAuctionPurse).toBe(950);
  });

  it('balances total disbursed prizes to exact net purse via 1st-place breakage absorption', () => {
    const summary = adapter.calculatePurseSummary();

    // Sum of all tier payouts MUST strictly equal netAuctionPurse ($950)
    const sumTiers = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
    expect(sumTiers).toBe(summary.netAuctionPurse);
    expect(sumTiers + summary.houseCutAmount).toBe(summary.grossAuctionPurse);

    // Verify all tiers are rounded to $5 bills
    for (const tier of summary.tiers) {
      expect(tier.payoutPerWinner % 5).toBe(0);
      expect(tier.totalTierAmount % 5).toBe(0);
    }
  });

  it('correctly allocates 50% buy-back equity split when placed in prize tiers', () => {
    // Player 1 buys back 50%
    adapter.exercisePlayerBuyback('l1', context);

    // Tournament finish: p1 finishes 1st, p2 finishes 2nd
    const placements = {
      1: ['p1'],
      2: ['p2'],
    };

    const summary = adapter.calculatePurseSummary(placements);
    const firstPlace = summary.tiers[0];
    expect(firstPlace.place).toBe(1);
    expect(firstPlace.playerNames).toContain('Player 1');

    // 1st place total: $475 minus $5 breakage (since 2nd and 3rd rounded up) = $470
    expect(firstPlace.totalTierAmount).toBe(470);
    // Split 50/50 between bidder and player, rounded to $5
    expect(firstPlace.bidderPayout + firstPlace.playerPayout).toBe(firstPlace.payoutPerWinner);
    expect(firstPlace.playerPayout).toBeGreaterThan(0);
    expect(firstPlace.playerPayout % 5).toBe(0);
    expect(firstPlace.bidderPayout % 5).toBe(0);

    // 2nd place (p2 declined buyback)
    const secondPlace = summary.tiers[1];
    expect(secondPlace.playerNames).toContain('Player 2');
    expect(secondPlace.playerPayout).toBe(0);
    expect(secondPlace.bidderPayout).toBe(secondPlace.payoutPerWinner);
  });

  it('disburses purse and schedules appropriate simulation events', () => {
    const placements = { 1: ['p1'], 2: ['p2'], 3: ['p3'], 4: ['p4'] };
    const events = adapter.disbursePurse(placements, context);

    expect(events).toHaveLength(2);
    expect(events[0].type).toBe('CALCUTTA_PURSE_DISTRIBUTED');
    expect(events[1].type).toBe('PRIZE_PAYOUT_DISBURSED');
    expect(adapter.isPurseDisbursed).toBe(true);
  });
});

describe('CalcuttaAdapter — Snapshot Serialization & Deterministic Rewind', () => {
  let adapter: CalcuttaAdapter;
  let context: SwarmSimulationContext;

  beforeEach(() => {
    adapter = new CalcuttaAdapter('calc-snap', { openingBid: 20, minBidIncrement: 10 });
    adapter.registerLots([
      { lotId: 'l1', playerId: 'p1', playerName: 'Player 1' },
      { lotId: 'l2', playerId: 'p2', playerName: 'Player 2' },
      { lotId: 'l3', playerId: 'p3', playerName: 'Player 3' },
      { lotId: 'l4', playerId: 'p4', playerName: 'Player 4' },
    ]);
    context = new SwarmSimulationContext({ seed: 888 });
  });

  it('captures snapshot after selling 2 lots and rewinds cleanly', () => {
    // Sell lot 1
    adapter.openLot('l1', context);
    adapter.placeBid('l1', 'buyer_1', 'Alice', 100, context);
    adapter.advanceCountdown('l1', context);
    adapter.advanceCountdown('l1', context);
    adapter.advanceCountdown('l1', context);

    // Sell lot 2
    adapter.openLot('l2', context);
    adapter.placeBid('l2', 'buyer_2', 'Bob', 150, context);
    adapter.advanceCountdown('l2', context);
    adapter.advanceCountdown('l2', context);
    adapter.advanceCountdown('l2', context);

    expect(adapter.getLot('l1')?.status).toBe('SOLD');
    expect(adapter.getLot('l2')?.status).toBe('SOLD');
    expect(adapter.getLot('l3')?.status).toBe('UPCOMING');
    expect(adapter.getLot('l4')?.status).toBe('UPCOMING');

    // Capture snapshot
    const snapshot = adapter.getStateSnapshot();

    // Complete remaining lots
    adapter.openLot('l3', context);
    adapter.placeBid('l3', 'buyer_3', 'Charlie', 200, context);
    adapter.advanceCountdown('l3', context);
    adapter.advanceCountdown('l3', context);
    adapter.advanceCountdown('l3', context);

    adapter.openLot('l4', context);
    adapter.placeBid('l4', 'buyer_4', 'Dave', 250, context);
    adapter.advanceCountdown('l4', context);
    adapter.advanceCountdown('l4', context);
    adapter.advanceCountdown('l4', context);

    expect(adapter.isMatchComplete('calc', context)).toBe(true);

    // Restore snapshot (rewind to 2 lots sold)
    adapter.restoreStateSnapshot(snapshot);

    expect(adapter.getLot('l1')?.status).toBe('SOLD');
    expect(adapter.getLot('l2')?.status).toBe('SOLD');
    expect(adapter.getLot('l3')?.status).toBe('UPCOMING');
    expect(adapter.getLot('l4')?.status).toBe('UPCOMING');
    expect(adapter.isMatchComplete('calc', context)).toBe(false);
  });
});
