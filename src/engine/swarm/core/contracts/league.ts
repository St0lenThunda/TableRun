/**
 * @file contracts/league.ts
 * @description League adapter & competition — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationEvent } from './events';
import type { SimulationContext } from './context';

/* ==========================================================================
   5. LEAGUE ADAPTER & COMPETITION CONTRACTS
   ========================================================================== */

/** Supported league and tournament format types. */
export type SimulationLeagueFormat =
  | 'KNOCKOUT_SINGLE'
  | 'KNOCKOUT_DOUBLE'
  | 'CHAMPS_8BALL'
  | 'ROTATION_9BALL'
  | 'ROTATION_10BALL'
  | 'SCOTCH_DOUBLES'
  | 'CALCUTTA_AUCTION';

/** Configuration parameters for an active league or tournament format. */
export interface LeagueConfig {
  readonly format: string;
  readonly leagueId?: string;
  readonly name?: string;
  readonly raceTo?: number;
  readonly handicapEnabled?: boolean;
  readonly divisionId?: string;
  readonly venueIds?: string[];
  readonly tableIds?: string[];
  readonly rules?: Record<string, unknown>;
}

/** Achievement feats recorded in cue sports racks. */
export interface RackAchievements {
  readonly isERO: boolean;
  readonly isTenZero: boolean;
  readonly isEightBallBreak: boolean;
  readonly breakAndRun?: boolean;
  readonly shutout?: boolean;
}

/** Outcome result of simulating an individual rack. */
export interface RackResult {
  readonly rackNumber: number;
  readonly winnerId: string;
  readonly loserId: string;
  readonly winnerScore: number;
  readonly loserScore: number;
  readonly durationMs?: number;
  readonly shotCount?: number;
  readonly foulCount?: number;
  readonly ballsPottedWinner?: number;
  readonly ballsPottedLoser?: number;
  readonly achievements?: RackAchievements;
  readonly feats?: {
    ero: boolean;
    breakAndRun: boolean;
    eightOnBreak: boolean;
    shutout: boolean;
  };
}

/** Serializable snapshot of league format adapter state. */
export interface LeagueStateSnapshot {
  readonly id: string;
  readonly format: string;
  readonly seasonWeek?: number;
  readonly activeMatches: Record<string, unknown>;
  readonly completedMatches: Record<string, unknown>;
  readonly matchRacks?: Record<string, RackResult[]>;
  readonly customState: Record<string, unknown>;
}

/** Standardized plug-and-play adapter contract for any league or tournament format. */
export interface SimulationLeagueAdapter {
  readonly id?: string;
  readonly format: string;
  initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void;
  simulateRack(matchId: string, context: SimulationContext): RackResult;
  isMatchComplete(matchId: string, context: SimulationContext): boolean;
  onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[];
  handleEvent?(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  getStateSnapshot?(): LeagueStateSnapshot;
  restoreStateSnapshot?(snapshot: LeagueStateSnapshot): void;
}

/** Calcutta auction bid and purse accounting model. */
export interface CalcuttaPurse {
  grossPurse: number;
  houseFeePercent: number;
  netPurse: number;
  winningBids: Record<string, { bidderId: string; amount: number }>;
  playerEquities: Record<string, boolean>;
  payouts: Record<string, number>;
}
