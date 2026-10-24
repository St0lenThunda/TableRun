/**
 * @file calcutta.ts
 * @description Domain models and TypeScript interfaces for the TableRun Calcutta Auction Ledger.
 * Governs auction lots, live auctioneer bidding, player buy-backs (the standard 50% pool hall rule),
 * Calcutta prize purse deductions, and bidder/player payout distributions.
 */

import type { PayoutScheduleType } from './payout';

/**
 * Auction status of an individual competitor lot.
 */
export type CalcuttaLotStatus = 'UPCOMING' | 'ON_BLOCK' | 'SOLD' | 'PASSED';

/**
 * An individual competitor or team lot on the Calcutta auction block.
 */
export interface CalcuttaLot {
  /** Corresponding player ID from the tournament roster */
  playerId: string;
  /** Competitor name */
  playerName: string;
  /** Optional FargoRate or handicap rating */
  rating?: number | null;
  /** Seed or bracket draw number */
  seed?: number | null;
  /** Final or current winning bid in dollars */
  highestBid: number;
  /** Name or paddle number of the winning bidder */
  highestBidderName: string;
  /**
   * Fraction of ownership purchased by the competitor themselves
   * under the standard pool hall Calcutta rules (0 = bidder owns 100%, 0.5 = player bought 50%).
   */
  playerEquity: number;
  /** Current state in the auction progression */
  status: CalcuttaLotStatus;
  /** Optional director or auctioneer notes */
  notes?: string;
}

/**
 * Configuration options for the Calcutta auction.
 */
export interface CalcuttaConfig {
  /** Optional house / venue cut deducted from the Calcutta pool (0% – 20%) */
  houseCutPercentage: number;
  /** Bill denomination rounding for payouts ($1, $5, $10) */
  roundToBill: 1 | 5 | 10;
  /** Payout depth schedule template */
  scheduleType: PayoutScheduleType;
  /** Optional custom percentage array */
  customPercentages?: number[];
}

/**
 * An individual Calcutta prize payout tier mapping tournament finish to auction payout.
 */
export interface CalcuttaPayoutTier {
  place: number;
  placeLabel: string;
  percentage: number;
  totalTierAmount: number;
  payoutPerWinner: number;
  /** Player ID(s) who finished in this position */
  playerIds: string[];
  /** Competitor name(s) */
  playerNames: string[];
  /** Breakdown between bidder payout and player buy-back payout */
  bidderPayout: number;
  playerPayout: number;
  bidderName: string;
  isDisbursed: boolean;
}

/**
 * Complete summary of the Calcutta auction and prize purse.
 */
export interface CalcuttaSummary {
  totalLots: number;
  soldLotsCount: number;
  grossAuctionPurse: number;
  houseCutAmount: number;
  netAuctionPurse: number;
  tiers: CalcuttaPayoutTier[];
}
