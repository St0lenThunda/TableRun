/**
 * @file calcuttaCalculator.test.ts
 * @description Unit tests for Calcutta auction purse calculation, house cut deductions,
 * tiered bill rounding, and bidder vs player 50% buy-back equity distributions.
 */

import { describe, it, expect } from 'vitest';
import { calculateCalcuttaPurse } from '../calcuttaCalculator';
import type { CalcuttaLot, CalcuttaConfig } from '../../../types/calcutta';

describe('calcuttaCalculator', () => {
  const baseConfig: CalcuttaConfig = {
    houseCutPercentage: 0,
    roundToBill: 5,
    scheduleType: 'TOP_4',
  };

  const sampleLots: CalcuttaLot[] = [
    {
      playerId: 'p1',
      playerName: 'Joshua Filler',
      rating: 835,
      seed: 1,
      highestBid: 200,
      highestBidderName: 'Dave (Table 4)',
      playerEquity: 0.5, // Player took 50% buy-back
      status: 'SOLD',
    },
    {
      playerId: 'p2',
      playerName: 'Shane Van Boening',
      rating: 812,
      seed: 2,
      highestBid: 150,
      highestBidderName: 'Mike B.',
      playerEquity: 0, // Bidder owns 100%
      status: 'SOLD',
    },
    {
      playerId: 'p3',
      playerName: 'Jayson Shaw',
      rating: 810,
      seed: 3,
      highestBid: 100,
      highestBidderName: 'Sarah K.',
      playerEquity: 0.5,
      status: 'SOLD',
    },
    {
      playerId: 'p4',
      playerName: 'Skyler Woodward',
      rating: 785,
      seed: 4,
      highestBid: 50,
      highestBidderName: 'Dave (Table 4)',
      playerEquity: 0,
      status: 'SOLD',
    },
  ];

  it('computes gross purse, deductions, and balances tiers to exact net total', () => {
    // Gross = 200 + 150 + 100 + 50 = $500. House cut = 0.
    const summary = calculateCalcuttaPurse(sampleLots, baseConfig);

    expect(summary.totalLots).toBe(4);
    expect(summary.soldLotsCount).toBe(4);
    expect(summary.grossAuctionPurse).toBe(500);
    expect(summary.houseCutAmount).toBe(0);
    expect(summary.netAuctionPurse).toBe(500);

    const totalDistributed = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
    expect(totalDistributed).toBe(500);
  });

  it('deducts house/venue cut when configured', () => {
    const configWithCut: CalcuttaConfig = {
      ...baseConfig,
      houseCutPercentage: 10, // 10% of $500 = $50
    };

    const summary = calculateCalcuttaPurse(sampleLots, configWithCut);
    expect(summary.houseCutAmount).toBe(50);
    expect(summary.netAuctionPurse).toBe(450);

    const totalDistributed = summary.tiers.reduce((acc, t) => acc + t.totalTierAmount, 0);
    expect(totalDistributed).toBe(450);
  });

  it('splits payout between bidder and player when player buys back 50%', () => {
    // 1st place finishes Joshua Filler ('p1') who took 50%
    const mockPlacements = {
      1: [{ id: 'p1', name: 'Joshua Filler' }],
      2: [{ id: 'p2', name: 'Shane Van Boening' }],
    };

    const summary = calculateCalcuttaPurse(sampleLots, baseConfig, mockPlacements);
    const tier1 = summary.tiers.find((t) => t.place === 1);
    const tier2 = summary.tiers.find((t) => t.place === 2);

    expect(tier1).toBeDefined();
    expect(tier2).toBeDefined();

    // In 500 pot, 1st place (50%) is $250.
    // Joshua Filler took 50%, so bidder gets $125 and player gets $125
    expect(tier1?.payoutPerWinner).toBe(250);
    expect(tier1?.playerPayout).toBe(125);
    expect(tier1?.bidderPayout).toBe(125);
    expect(tier1?.bidderName).toBe('Dave (Table 4)');

    // Shane Van Boening (2nd place 25% = $125) took 0%, so bidder gets full $125
    expect(tier2?.payoutPerWinner).toBe(125);
    expect(tier2?.playerPayout).toBe(0);
    expect(tier2?.bidderPayout).toBe(125);
    expect(tier2?.bidderName).toBe('Mike B.');
  });

  it('handles empty lots gracefully', () => {
    const summary = calculateCalcuttaPurse([], baseConfig);
    expect(summary.grossAuctionPurse).toBe(0);
    expect(summary.netAuctionPurse).toBe(0);
    expect(summary.tiers.every((t) => t.totalTierAmount === 0)).toBe(true);
  });
});
