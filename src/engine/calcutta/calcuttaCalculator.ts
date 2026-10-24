/**
 * @file calcuttaCalculator.ts
 * @description Pure mathematical engine for the Calcutta Auction Ledger.
 * Governs gross purse accumulation from live bids, house/charity deductions, tiered payout curves,
 * physical bill rounding, breakage allocation, and bidder vs player 50% buy-back split calculations.
 */

import type {
  CalcuttaLot,
  CalcuttaConfig,
  CalcuttaSummary,
  CalcuttaPayoutTier,
} from '../../types/calcutta';
import { getScheduleTierSpecs } from '../payout/payoutCalculator';

/**
 * Calculates the complete Calcutta prize purse, net payout tiers,
 * and bidder/player equity splits based on bracket placements.
 *
 * @param lots - All auction lots (players/teams)
 * @param config - Financial settings (house cut, bill rounding, schedule depth)
 * @param placements - Map of finishing rank -> placed player objects from bracket DAG
 * @returns Complete CalcuttaSummary
 */
export function calculateCalcuttaPurse(
  lots: CalcuttaLot[],
  config: CalcuttaConfig,
  placements: Record<number, { id: string; name: string }[]> = {}
): CalcuttaSummary {
  const soldLots = lots.filter((l) => l.status === 'SOLD' && l.highestBid > 0);
  const totalLots = lots.length;
  const soldLotsCount = soldLots.length;

  // Sum of all winning bids placed in the auction
  const grossAuctionPurse = soldLots.reduce((sum, l) => sum + Math.max(0, l.highestBid), 0);

  // House cut deduction (e.g. 5% for venue, green fees, or charity)
  const houseCutPercentage = Math.max(0, Math.min(100, config.houseCutPercentage || 0));
  const houseCutAmount = Math.round((grossAuctionPurse * houseCutPercentage) / 100);
  const netAuctionPurse = Math.max(0, grossAuctionPurse - houseCutAmount);

  const roundIncrement = config.roundToBill || 5;
  const tierSpecs = getScheduleTierSpecs(config.scheduleType, totalLots);

  if (netAuctionPurse === 0 || tierSpecs.length === 0) {
    const emptyTiers: CalcuttaPayoutTier[] = tierSpecs.map((spec) => ({
      place: spec.place,
      placeLabel: spec.label,
      percentage: spec.percentage,
      totalTierAmount: 0,
      payoutPerWinner: 0,
      playerIds: [],
      playerNames: [],
      bidderPayout: 0,
      playerPayout: 0,
      bidderName: '',
      isDisbursed: false,
    }));

    return {
      totalLots,
      soldLotsCount,
      grossAuctionPurse,
      houseCutAmount,
      netAuctionPurse: 0,
      tiers: emptyTiers,
    };
  }

  // Calculate raw amounts per tier
  const rawTiers = tierSpecs.map((spec) => {
    const rawTotal = netAuctionPurse * spec.percentage;
    const rawPerWinner = rawTotal / spec.recipients;
    let roundedPerWinner = Math.round(rawPerWinner / roundIncrement) * roundIncrement;
    if (roundedPerWinner === 0 && rawPerWinner > 0 && roundIncrement === 1) {
      roundedPerWinner = 1;
    }
    const roundedTotal = roundedPerWinner * spec.recipients;
    return {
      spec,
      roundedPerWinner,
      roundedTotal,
    };
  });

  // Calculate breakage delta (discrepancy between rounded sum and net purse)
  const sumOfRoundedTiers = rawTiers.reduce((acc, t) => acc + t.roundedTotal, 0);
  const breakageDelta = netAuctionPurse - sumOfRoundedTiers;

  // Absorb breakage into 1st place tier so ledger balances to the exact dollar
  if (rawTiers.length > 0 && breakageDelta !== 0) {
    rawTiers[0].roundedTotal += breakageDelta;
    rawTiers[0].roundedPerWinner += Math.round(breakageDelta / rawTiers[0].spec.recipients);
  }

  // Build final Calcutta tiers with placed player and bidder buy-back splits
  const tiers: CalcuttaPayoutTier[] = rawTiers.map(({ spec, roundedPerWinner, roundedTotal }) => {
    const placedPlayers = placements[spec.place] || [];
    const playerIds = placedPlayers.map((p) => p.id);
    const playerNames = placedPlayers.map((p) => p.name);

    // If a player finished in this tier, determine bidder vs player payout
    let bidderPayout = roundedPerWinner;
    let playerPayout = 0;
    let bidderName = '';

    if (playerIds.length > 0) {
      const primaryPlayerId = playerIds[0];
      const lot = lots.find((l) => l.playerId === primaryPlayerId);
      if (lot) {
        bidderName = lot.highestBidderName || 'Unknown Buyer';
        const equity = Math.max(0, Math.min(1, lot.playerEquity || 0));

        // Player buy-back calculation (e.g. 50% split)
        if (equity > 0) {
          playerPayout = Math.round((roundedPerWinner * equity) / roundIncrement) * roundIncrement;
          bidderPayout = roundedPerWinner - playerPayout;
        } else {
          bidderPayout = roundedPerWinner;
          playerPayout = 0;
        }
      }
    }

    return {
      place: spec.place,
      placeLabel: spec.label,
      percentage: spec.percentage,
      totalTierAmount: Math.max(0, roundedTotal),
      payoutPerWinner: Math.max(0, roundedPerWinner),
      playerIds,
      playerNames,
      bidderPayout: Math.max(0, bidderPayout),
      playerPayout: Math.max(0, playerPayout),
      bidderName,
      isDisbursed: false,
    };
  });

  return {
    totalLots,
    soldLotsCount,
    grossAuctionPurse,
    houseCutAmount,
    netAuctionPurse,
    tiers,
  };
}
