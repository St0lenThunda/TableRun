/**
 * @file types.ts
 * @description Platform-agnostic domain contracts for TableRun pluggable League Rule Kits.
 * Decouples scoring math, round counts, roster sizes, schedule parameters, and dues
 * policies from any single hardcoded league (such as Champ's 8-Ball).
 */

export type LeagueScoringModel = '10_POINT_MUST' | 'RACE_POINTS' | 'WIN_LOSS';

export type LeagueHandicapFormula = 'TEAM_CUMULATIVE_DIFF' | 'PER_RACK_RACE' | 'FLAT_SCRATCH';

export interface LeagueFinancialRules {
  /** Whether weekly dues are strictly cash-only in hand / envelopes */
  cashOnly: boolean;
  /** Weekly team envelope or match fee in USD */
  weeklyTeamFee: number;
  /** Regular player season start fee in USD */
  playerStartFee: number;
  /** First-time substitute fee in USD */
  subFirstPlayFee: number;
  /** Per-night table/green fee portion in USD */
  tableFee: number;
}

export interface LeagueRuleKit {
  /** Unique machine-readable identifier (e.g. 'champs-8ball-10pt', 'bca-8ball-standard') */
  id: string;
  /** Human-readable kit name */
  name: string;
  /** Short badge label for compact UI chips */
  shortLabel: string;
  /** Linked SportPack identifier (e.g. 'billiards', 'darts') */
  sportId: string;
  /** Discipline inside the sport pack (e.g. '8-BALL', '9-BALL') */
  discipline: string;
  /** Semantic version of the rule kit */
  version: string;
  /** Short summary shown in the New League Wizard */
  description: string;
  /** Number of rounds per team match (typically 3, 4, or 5) */
  roundsPerMatch: number;
  /** Active starters per lineup per team */
  playersPerLineup: number;
  /** Scoring model governing rack/match point calculation */
  scoringModel: LeagueScoringModel;
  /** Handicap calculation strategy */
  handicapFormula: LeagueHandicapFormula;
  /** Default season length in weeks */
  defaultSeasonWeeks: number;
  /** Supported concurrent venue table range */
  tableRange: { min: number; max: number };
  /** Whether BYE teams are guaranteed zero table assignments */
  enforceByeNoTable: boolean;
  /** Financial and dues defaults */
  financials: LeagueFinancialRules;
}

export interface LeaguePresetBundle {
  /** Preset identifier */
  id: string;
  /** Display name */
  name: string;
  /** Linked LeagueRuleKit ID */
  kitId: string;
  /** Default room channel slug if venue uses shared default */
  defaultChannel: string;
  /** Numbered team directory (1..N) */
  teamDirectory: Record<number, string>;
  /** Season length in weeks */
  seasonWeeks: number;
}

export interface GenericLeagueConfig {
  /** Active league ID */
  leagueId: string;
  /** Display title (e.g. "Tuesday Open 8-Ball") */
  leagueName: string;
  /** Active LeagueRuleKit ID */
  kitId: string;
  /** Sync room channel slug */
  channelId: string;
  /** Active team count */
  teamCount: number;
  /** Active venue tables count */
  tableCount: number;
  /** Season start ISO date (YYYY-MM-DD) */
  seasonStartDate: string;
}
