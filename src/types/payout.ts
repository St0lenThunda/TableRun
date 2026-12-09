/**
 * @file payout.ts
 * @description Domain models and TypeScript interfaces for the TableRun Financial & Payout Ledger.
 * Governs prize pool calculations, venue green fee deductions, sponsor added money,
 * automated placement schedules, cash bill rounding, and late-night chop agreements.
 */

/**
 * Standard industry payout distribution schedule templates.
 * - AUTO: Automatically selects the recommended depth based on registered player count.
 * - TOP_2: 1st (65%), 2nd (35%)
 * - TOP_3: 1st (50%), 2nd (30%), 3rd (20%)
 * - TOP_4: 1st (50%), 2nd (25%), 3rd (15%), 4th (10%)
 * - TOP_5: 1st (42%), 2nd (25%), 3rd (15%), 4th (10%), 5th (8%)
 * - TOP_8: 1st (40%), 2nd (25%), 3rd (15%), 4th (10%), 5th/6th (5% each)
 * - TOP_16: 1st (35%), 2nd (20%), 3rd (12%), 4th (8%), 5th/6th (5% each), 7th/8th (3% each), 9th-12th (1.75% each)
 * - CUSTOM: Custom director-specified percentage array.
 */
export type PayoutScheduleType =
  | 'AUTO'
  | 'TOP_2'
  | 'TOP_3'
  | 'TOP_4'
  | 'TOP_5'
  | 'TOP_8'
  | 'TOP_16'
  | 'CUSTOM';

/**
 * Payout configuration settings for a tournament.
 */
export interface PayoutConfig {
  /** Entry fee paid per player (e.g. $25) */
  entryFee: number;
  /** Added money contributed by venue or sponsors (e.g. $200) */
  addedMoney: number;
  /** Venue table rental / green fee deducted per player (e.g. $5) */
  venueGreenFeePerPlayer: number;
  /** Director / admin percentage deducted from gross entry fees (0–100%) */
  adminFeePercentage: number;
  /** Cash rounding increment to match physical cash bills (1 = exact dollar, 5 = $5 bill, 10 = $10 bill) */
  roundToBill: 1 | 5 | 10;
  /** Payout depth schedule type */
  scheduleType: PayoutScheduleType;
  /** Optional custom percentage distribution (sum must equal 100) */
  customPercentages?: number[];
}

/**
 * An individual prize payout tier.
 */
export interface PayoutTier {
  /** Numerical rank (1 for 1st, 2 for 2nd, 3 for 3rd, 5 for 5th/6th, etc.) */
  place: number;
  /** Human-readable label (e.g. "1st Place", "5th / 6th Place") */
  placeLabel: string;
  /** Percentage of net prize purse allocated to this tier (0.0 – 1.0) */
  percentage: number;
  /** Total dollar amount allocated to this tier */
  totalTierAmount: number;
  /** Number of players sharing this tier (1 for places 1–4; 2 for 5th/6th; 4 for 7th/8th) */
  recipientCount: number;
  /** Individual payout per player in this tier */
  payoutPerPlayer: number;
  /** IDs of players who achieved this placement */
  playerIds: string[];
  /** Names of players who achieved this placement */
  playerNames: string[];
  /** Confirmation flag indicating if the director disbursed cash to this tier */
  isDisbursed: boolean;
}

/**
 * Method for negotiating late-night tournament prize splits.
 */
export type ChopType = 'EQUAL' | 'POSITION_WEIGHTED';

/**
 * Individual player breakdown inside a chop agreement.
 */
export interface ChopPlayerBreakdown {
  playerId: string;
  playerName: string;
  bracketLife: 'WINNERS_CHAMP' | 'LOSERS_CHAMP' | 'ALIVE';
  calculatedAmount: number;
  finalAmount: number;
}

/**
 * Record of an agreed prize pool chop.
 */
export interface ChopAgreement {
  isActive: boolean;
  chopType: ChopType;
  remainingPot: number;
  players: ChopPlayerBreakdown[];
  timestamp: string;
}

/**
 * Complete financial summary of the tournament purse.
 */
export interface PayoutSummary {
  playerCount: number;
  grossEntryPot: number;
  addedMoney: number;
  greenFeeDeductions: number;
  adminFeeDeductions: number;
  totalDeductions: number;
  netPrizePurse: number;
  tiers: PayoutTier[];
  chopAgreement: ChopAgreement | null;
}
