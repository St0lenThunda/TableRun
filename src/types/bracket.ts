/**
 * @file bracket.ts
 * @description Comprehensive domain models and TypeScript types for the TableRun Bracket Elimination Engine.
 * Supports both standard Single Elimination tournaments and comprehensive True Double Elimination
 * with Losers Bracket crossover routing and Grand Finals Reset logic.
 */

/**
 * The fundamental tournament elimination structure.
 * - SINGLE_ELIMINATION: Standard knockout tree. One loss eliminates a participant.
 * - DOUBLE_ELIMINATION: Every participant must lose twice before being eliminated.
 *   Consists of a Winners Bracket, a Losers Bracket, and Grand Finals.
 */
export type BracketFormat = 'SINGLE_ELIMINATION' | 'DOUBLE_ELIMINATION';

/**
 * Which segment of a bracket a specific match belongs to.
 * - WINNERS: The primary path. Undefeated players advance here.
 * - LOSERS: The redemption path. Players drop here after their first defeat.
 * - FINALS: The championship showdown between the Winners Bracket winner and Losers Bracket winner.
 * - FINALS_RESET: In True Double Elimination, if the Losers Bracket champion wins the first
 *   finals match, the Winners champion has only 1 loss. A sudden-death reset match is triggered!
 */
export type BracketType = 'WINNERS' | 'LOSERS' | 'FINALS' | 'FINALS_RESET';

/**
 * Tab view options in the Knockout Bracket UI.
 * Supports viewing Winners alone, Losers alone, Both simultaneously, or Grand Finals.
 */
export type BracketTab = 'WINNERS' | 'BOTH' | 'LOSERS' | 'FINALS';

/**
 * Lifecycle state machine of an individual tournament match.
 * - BYE: Automatically resolved match because one slot was empty or unassigned.
 * - PENDING: Waiting on prerequisite matches to finish before participants are known.
 * - READY: Both participants are confirmed and the match is queued for an open table.
 * - ASSIGNED: An active table has been reserved for this match by the Table Scheduler.
 * - IN_PROGRESS: Players are currently at the table competing.
 * - COMPLETED: Match finished, scores logged, winner advanced.
 */
export type MatchStatus =
  | 'BYE'
  | 'PENDING'
  | 'READY'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

/**
 * Billiards / Cue Sports discipline played in the tournament.
 */
export type GameDiscipline =
  | '8-BALL'
  | '9-BALL'
  | '10-BALL'
  | 'STRAIGHT_POOL'
  | 'ONE_POCKET';

/**
 * Tournament participant profile.
 */
export interface Player {
  /** Unique identifier for the player (UUID or timestamp-based) */
  id: string;
  /** Full player display name */
  name: string;
  /** Optional cue-hall nickname (e.g., "The Rocket", "Earthquake") */
  nickname?: string;
  /** Tournament seed (1 = top seed) */
  seed?: number;
  /** Global FargoRate rating (typically 200 - 850) */
  fargoRate?: number;
  /** APA or local league skill level (typically 2 - 7) */
  skillLevel?: number;
  /** Optional avatar or profile image URL */
  avatarUrl?: string;
  /** Whether the player has paid their entry fee */
  hasPaid?: boolean;
  /** Amount of entry fee collected from the player */
  feePaid?: number;
}

/**
 * Represents one side of a match (Player 1 or Player 2).
 */
export interface MatchParticipant {
  /** Player profile data, or null if the slot is waiting for a prior match to conclude */
  player: Player | null;
  /** Games/racks won in this specific match */
  score: number;
  /** Target number of racks needed to win the match (allows for handicap races) */
  raceTo: number;
  /** Whether this participant has officially won the match */
  isWinner: boolean;
  /** True if this slot was granted a bye in Round 1 */
  isBye: boolean;
}

/**
 * An individual match in the bracket tree.
 * Implements a doubly-linked node structure directing winners and losers
 * to their next respective match nodes.
 */
export interface Match {
  /** Unique identifier for the match */
  id: string;
  /** Reference to the parent tournament */
  tournamentId: string;
  /** Sub-bracket segment this match resides in */
  bracketType: BracketType;
  /** 1-indexed round number within its respective bracket segment */
  round: number;
  /** Sequential match number within the round (1-indexed) */
  matchNumber: number;
  /** Human-readable short identifier (e.g., 'W1-M1', 'L2-M4', 'GF', 'GF-RESET') */
  code: string;
  /** Descriptive stage label (e.g., 'Winners Quarterfinals', 'Losers Semifinals') */
  label: string;
  /** Top or first competitor slot */
  player1: MatchParticipant;
  /** Bottom or second competitor slot */
  player2: MatchParticipant;
  /** Player ID of the match winner, or null if undecided */
  winnerId: string | null;
  /** Player ID of the match loser, or null if undecided */
  loserId: string | null;
  /** Current state of the match */
  status: MatchStatus;
  /** Physical table assigned to this match (if currently placed) */
  tableId: string | null;
  /** Friendly label for the assigned table (e.g. 'Table 3 (Diamond 9ft)') */
  tableName?: string | null;
  /** Match ID where the winner advances */
  nextMatchId: string | null;
  /** Slot in the next match the winner will occupy (1 for player1, 2 for player2) */
  nextMatchSlot: 1 | 2 | null;
  /** Match ID where the loser drops down (for Double Elimination) */
  loserMatchId: string | null;
  /** Slot in the loser match the defeated player occupies (1 or 2) */
  loserMatchSlot: 1 | 2 | null;
  /** ISO timestamp when the match began */
  startTime: string | null;
  /** ISO timestamp when the final rack was recorded */
  endTime: string | null;
  /** Optional operator or referee notes */
  notes?: string;
}

/**
 * A logical column / grouping of matches in the bracket view.
 */
export interface BracketRound {
  /** 1-indexed round index */
  round: number;
  /** Descriptive title (e.g., 'Round of 16', 'Quarterfinals', 'Championship') */
  name: string;
  /** Bracket segment */
  bracketType: BracketType;
  /** Array of match entities belonging to this round */
  matches: Match[];
}

/**
 * Overall tournament aggregate model.
 */
export interface Tournament {
  /** Unique tournament ID */
  id: string;
  /** Tournament name (e.g., 'Friday Night 9-Ball Open') */
  name: string;
  /** Single vs Double Elimination */
  format: BracketFormat;
  /** Cue sport discipline */
  discipline: GameDiscipline;
  /** Default race length (e.g., Race to 5) */
  defaultRaceTo: number;
  /** Handicap calculation scheme */
  handicapType: 'NONE' | 'FARGO' | 'APA';
  /** Overall tournament state */
  status: 'DRAFT' | 'SEEDED' | 'IN_PROGRESS' | 'COMPLETED';
  /** ISO timestamp of tournament creation */
  createdAt: string;
  /** ISO timestamp of last update */
  updatedAt: string;
  /** First place champion player ID */
  championId: string | null;
  /** Second place runner-up player ID */
  runnerUpId: string | null;
  /** Third place player ID */
  thirdPlaceId: string | null;
  /** Unique creator token issued to the device/person who created this tournament */
  creatorToken?: string;
  /** Optional 4-digit Creator PIN for verifying reset capabilities (default: '8888') */
  creatorPin?: string;
  /** True when transmitted over the public sync channel with private creator credentials stripped */
  creatorLocked?: boolean;
  /** Whether the tournament tracks entry fees and payouts */
  trackFinancials?: boolean;
  /** Entry fee per player in dollars */
  entryFee?: number;
}
