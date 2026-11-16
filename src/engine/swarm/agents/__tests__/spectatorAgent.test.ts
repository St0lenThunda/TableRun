/**
 * @file spectatorAgent.test.ts
 * @description Comprehensive unit tests for SpectatorAgent archetype.
 * Verifies Calcutta syndicate valuation estimation, bidding aggression curves,
 * self-outbid prevention, 50% player buyback equity mechanics, and crowd cheering reactions.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SpectatorAgent, createSpectatorAgent } from '../index';
import type { PRNG, SimulationContext, SimulationEvent } from '../../core/types';

describe('SpectatorAgent — Calcutta Syndicate Bidding Bot', () => {
  let spectator: SpectatorAgent;
  let mockContext: Partial<SimulationContext>;

  beforeEach(() => {
    mockContext = {
      currentTimestamp: 1000,
      prng: {
        next: () => 0.5,
        nextInt: () => 5,
        nextFloat: () => 0.5,
        nextBoolean: () => true,
        nextGaussian: () => 0,
        pick: (items) => items[0]!,
        shuffle: (items) => [...items],
        fork: () => ({} as PRNG),
        getState: () => 42,
        setState: () => {},
      },
    };

    spectator = createSpectatorAgent({
      id: 'spec_1',
      name: 'Syndicate Bob',
      totalBudget: 600,
      biddingAggression: 1.0,
      minBidIncrement: 10,
    });
  });

  it('estimates higher win probability and EV for higher FargoRate players', () => {
    const pLow = spectator.estimateWinProbability(450);
    const pMid = spectator.estimateWinProbability(520);
    const pHigh = spectator.estimateWinProbability(700);

    expect(pHigh).toBeGreaterThan(pMid);
    expect(pMid).toBeGreaterThan(pLow);

    const evLow = spectator.estimateLotEV(450);
    const evHigh = spectator.estimateLotEV(700);
    expect(evHigh).toBeGreaterThan(evLow);
  });

  it('scales maximum willingness to pay with bidding aggression factor', () => {
    const conservative = createSpectatorAgent({ id: 's_cons', name: 'Tight', totalBudget: 500, biddingAggression: 0.6 });
    const aggressive = createSpectatorAgent({ id: 's_aggr', name: 'Loose', totalBudget: 500, biddingAggression: 1.4 });

    const wtpCons = conservative.calculateMaxWillingnessToPay('p1', 600);
    const wtpAggr = aggressive.calculateMaxWillingnessToPay('p1', 600);

    expect(wtpAggr).toBeGreaterThan(wtpCons);
  });

  it('bids on lot when current bid is below willingness to pay and within budget', () => {
    const spawned = spectator.handleEvent(
      {
        id: 'e_block',
        timestamp: 1000,
        type: 'CALCUTTA_LOT_ON_BLOCK',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', playerId: 'p_star', fargoRate: 720, openingBid: 50 },
      },
      mockContext as SimulationContext
    );

    expect(spawned.length).toBe(1);
    expect(spawned[0].type).toBe('CALCUTTA_BID_PLACED');
    expect(spawned[0].payload.amount).toBe(60); // 50 + 10 increment
  });

  it('does NOT outbid own highest bid', () => {
    const spawned = spectator.handleEvent(
      {
        id: 'e_self',
        timestamp: 2000,
        type: 'CALCUTTA_BID_PLACED',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', playerId: 'p_star', fargoRate: 720, bidderId: 'spec_1', amount: 60 },
      },
      mockContext as SimulationContext
    );

    expect(spawned.length).toBe(0);
  });

  it('deducts hammer price from available budget upon CALCUTTA_LOT_SOLD', () => {
    spectator.handleEvent(
      {
        id: 'e_won',
        timestamp: 5000,
        type: 'CALCUTTA_LOT_SOLD',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', playerId: 'p_star', winnerId: 'spec_1', amount: 200 },
      },
      mockContext as SimulationContext
    );

    expect(spectator.availableBudget).toBe(400); // 600 - 200
    expect(spectator.getPurchasedLots().get('lot_1')?.equityShare).toBe(1.0);
  });

  it('handles 50% player buyback equity: refunds 50% hammer price and halves payout share', () => {
    // Win lot for $200
    spectator.handleEvent(
      {
        id: 'e_won',
        timestamp: 5000,
        type: 'CALCUTTA_LOT_SOLD',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', playerId: 'p_star', winnerId: 'spec_1', amount: 200 },
      },
      mockContext as SimulationContext
    );
    expect(spectator.availableBudget).toBe(400);

    // Player exercises 50% buyback
    spectator.handleEvent(
      {
        id: 'e_buyback',
        timestamp: 6000,
        type: 'CALCUTTA_BUYBACK_EXERCISED',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', playerId: 'p_star' },
      },
      mockContext as SimulationContext
    );

    expect(spectator.availableBudget).toBe(500); // 400 + 100 refund
    expect(spectator.getPurchasedLots().get('lot_1')?.equityShare).toBe(0.50);

    // Purse distributed: $1000 gross purse payout for 1st place
    spectator.handleEvent(
      {
        id: 'e_payout',
        timestamp: 10000,
        type: 'CALCUTTA_PURSE_DISTRIBUTED',
        targetId: 'lot_1',
        payload: { lotId: 'lot_1', grossPayout: 1000 },
      },
      mockContext as SimulationContext
    );

    expect(spectator.availableBudget).toBe(1000); // 500 + 500 (50% of 1000)
    expect(spectator.getPurchasedLots().get('lot_1')?.winningsPaid).toBe(500);
  });
});

describe('SpectatorAgent — Crowd Reaction Physics', () => {
  let spectator: SpectatorAgent;
  let mockContext: Partial<SimulationContext>;

  beforeEach(() => {
    mockContext = {
      currentTimestamp: 1000,
      prng: {
        next: () => 0.1, // Always passes probability check
        nextInt: () => 5,
        nextFloat: () => 0.1,
        nextBoolean: () => true,
        nextGaussian: () => 0,
        pick: (items) => items[0]!,
        shuffle: (items) => [...items],
        fork: () => ({} as PRNG),
        getState: () => 42,
        setState: () => {},
      },
    };
    spectator = createSpectatorAgent({ id: 's1', name: 'Crowd Sam', cheerProbability: 1.0 });
  });

  it('emits CROWD_CHEER on ERO (Earned Run Out) with decibel boost', () => {
    const spawned = spectator.handleEvent(
      {
        id: 'e_ero',
        timestamp: 1000,
        type: 'RACK_COMPLETED',
        targetId: 'table_1',
        payload: {
          winnerId: 'player_1',
          feats: { ero: true, breakAndRun: true },
        },
      },
      mockContext as SimulationContext
    );

    expect(spawned.length).toBe(1);
    expect(spawned[0].type).toBe('CROWD_CHEER');
    expect(spawned[0].payload.featType).toBe('ERO');
    expect(spawned[0].payload.decibelBoost).toBeGreaterThanOrEqual(15);
  });

  it('emits CROWD_CHEER on eight-ball on the break', () => {
    const spawned = spectator.handleEvent(
      {
        id: 'e_eight',
        timestamp: 2000,
        type: 'RACK_COMPLETED',
        targetId: 'table_1',
        payload: {
          winnerId: 'player_2',
          feats: { eightOnBreak: true },
        },
      },
      mockContext as SimulationContext
    );

    expect(spawned.length).toBe(1);
    expect(spawned[0].type).toBe('CROWD_CHEER');
    expect(spawned[0].payload.featType).toBe('EIGHT_ON_BREAK');
  });

  it('remains silent on standard rack without achievement feats', () => {
    const spawned = spectator.handleEvent(
      {
        id: 'e_std',
        timestamp: 3000,
        type: 'RACK_COMPLETED',
        targetId: 'table_1',
        payload: {
          winnerId: 'player_1',
          feats: { ero: false, breakAndRun: false, eightOnBreak: false },
        },
      },
      mockContext as SimulationContext
    );

    expect(spawned.length).toBe(0);
  });

  it('serializes and restores state snapshot accurately', () => {
    spectator.handleEvent(
      {
        id: 'e_won',
        timestamp: 1000,
        type: 'CALCUTTA_LOT_SOLD',
        targetId: 'lot_5',
        payload: { lotId: 'lot_5', playerId: 'p5', winnerId: 's1', amount: 150 },
      },
      mockContext as SimulationContext
    );

    const snapshot = spectator.getStateSnapshot();

    const targetSpec = createSpectatorAgent({ id: 's1', name: 'Crowd Sam' });
    targetSpec.restoreStateSnapshot(snapshot);

    expect(targetSpec.availableBudget).toBe(350); // 500 - 150
    expect(targetSpec.getPurchasedLots().get('lot_5')?.hammerPrice).toBe(150);
  });

  it('drops bidding and cheering when SUSPENDED', () => {
    spectator.transitionTo('SUSPENDED', 'Ejected for unruly conduct');
    expect(spectator.status).toBe('SUSPENDED');

    const bidEvt: SimulationEvent = {
      id: 'bid_susp',
      timestamp: 1000,
      type: 'CALCUTTA_BID_REQUESTED',
      targetId: 'lot_9',
      payload: { lotId: 'lot_9', playerId: 'p9', amount: 50 },
    };
    expect(spectator.handleEvent(bidEvt)).toEqual([]);

    const cheerEvt: SimulationEvent = {
      id: 'cheer_susp',
      timestamp: 2000,
      type: 'RACK_COMPLETED',
      targetId: 'table_1',
      payload: { winnerId: 'p9', feats: { ero: true } },
    };
    expect(spectator.handleEvent(cheerEvt)).toEqual([]);
  });
});
