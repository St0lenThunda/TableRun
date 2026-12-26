/**
 * @file types.ts
 * @description Domain models and TypeScript contracts for the Champ's 8-Ball League Addon Package.
 *
 * Modeled after the official Champ's 8-Ball Pool League 3-Player, 4-Round scoresheet.
 * Supports 10-point scoring (VNEA/BCA), handicap differential calculations,
 * achievement badges (10-0, ERO, 8-Ball Break), and dual captain digital signatures.
 */

/**
 * An individual league competitor with their assigned skill handicap rating.
 */
export interface LeaguePlayer {
  /** Unique identifier for the player */
  id: string;
  /** Player's full or roster name */
  name: string;
  /** Assigned numerical handicap rating (e.g. 6, 7, 8) */
  handicap: number;
  /** Whether the player is participating as an active substitute or fill-in */
  isSub?: boolean;
}

/**
 * A 3-person league team representing either Home or Away.
 */
export interface LeagueTeam {
  /** Team name (e.g. "Rack Runners", "Corner Pocket Elite") */
  name: string;
  /** Fixed 3-player roster participating in the match */
  players: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
}

/**
 * Special achievements and badges awarded during an individual rack.
 */
export interface RackAchievements {
  /** 10-0 Skunk / Shutout: Winner scored 10, opponent scored 0 balls pocketed */
  isTenZero: boolean;
  /** ERO (Earned Run Out): Table run from the break shot without opponent taking a turn */
  isERO: boolean;
  /** 8-Ball on Break: 8-ball legally pocketed on the break shot without scratching */
  isEightBallBreak: boolean;
}

/**
 * An individual game / rack pairing within a round.
 */
export interface LeagueRackMatchup {
  /** Unique identifier (e.g. "R1-M1") */
  id: string;
  /** Round number: 1, 2, 3, or 4 */
  roundNumber: number;
  /** Rack position within the round: 0, 1, or 2 */
  rackIndex: number;
  /** Index (0, 1, or 2) into the Home team player roster */
  homePlayerIndex: number;
  /** Index (0, 1, or 2) into the Away team player roster */
  awayPlayerIndex: number;
  /** Whether the Home team player breaks in this rack (true) or Away breaks (false) */
  homeBreaks: boolean;
  /** Home player points scored (0-10), or null if rack has not been played */
  homeScore: number | null;
  /** Away player points scored (0-10), or null if rack has not been played */
  awayScore: number | null;
  /** Home player's achievement badges for this rack */
  homeBadges: RackAchievements;
  /** Away player's achievement badges for this rack */
  awayBadges: RackAchievements;
}

/**
 * A completed or active round consisting of 3 individual player rack pairings.
 */
export interface LeagueRound {
  /** Round number: 1 through 4 */
  roundNumber: number;
  /** True if Home breaks all racks in this round; false if Away breaks */
  homeBreaks: boolean;
  /** The 3 individual match pairings scheduled for this round */
  matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup];
  /** Sum of raw points scored by Home players in this round (0-30) */
  homeRawPoints: number;
  /** Sum of raw points scored by Away players in this round (0-30) */
  awayRawPoints: number;
  /** Handicap differential points added to Home for this round */
  homeHandicapPoints: number;
  /** Handicap differential points added to Away for this round */
  awayHandicapPoints: number;
  /** Total points for Home: raw points + handicap points */
  homeTotalRoundPoints: number;
  /** Total points for Away: raw points + handicap points */
  awayTotalRoundPoints: number;
  /** Winner of the round based on total points */
  winner: 'home' | 'away' | 'tie' | null;
  /** Custom Home lineup snapshot for this specific round (for mid-match substitutions) */
  homeLineupSnapshot?: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  /** Custom Away lineup snapshot for this specific round (for mid-match substitutions) */
  awayLineupSnapshot?: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
}

/**
 * Complete Match Sheet entity tracking the entire 4-round match between Home and Away.
 */
export interface ChampMatchSheet {
  /** Unique match identifier */
  id: string;
  /** Optional sync channel slug isolating multi-venue/multi-league Dexie rows */
  channelId?: string;
  /** Optional LeagueRuleKit ID governing this sheet */
  leagueKitId?: string;
  /** Associated schedule fixture identifier (e.g. "W10-T1") */
  fixtureId?: string;
  /** Schedule week number (1..14) */
  weekNumber?: number;
  /** Assigned billiard table number (1..4) or null */
  tableNumber?: number | null;
  /** League banner title (default: "Champ's 8-Ball Pool League") */
  leagueTitle: string;
  /** Match date string (YYYY-MM-DD) */
  date: string;
  /** Home team data */
  homeTeam: LeagueTeam;
  /** Away team data */
  awayTeam: LeagueTeam;
  /** Sum of Home player handicaps (e.g. 7 + 8 + 7 = 22) */
  homeTotalHandicap: number;
  /** Sum of Away player handicaps (e.g. 6 + 6 + 6 = 18) */
  awayTotalHandicap: number;
  /** The 4 scheduled rounds of the match */
  rounds: [LeagueRound, LeagueRound, LeagueRound, LeagueRound];
  /** Total aggregate match points across all 4 rounds */
  totalMatchPoints: {
    home: number;
    away: number;
  };
  /** Total number of rounds won by each team (0-4) */
  totalRoundWins: {
    home: number;
    away: number;
    ties: number;
  };
  /** Base64 PNG/SVG signature of the Home Team Captain */
  homeCaptainSignature: string | null;
  /** Base64 PNG/SVG signature of the Away Team Captain */
  awayCaptainSignature: string | null;
  /** ISO timestamp when the signed scoresheet was officially submitted */
  submittedAt?: string | null;
  /** Overall match lifecycle state */
  status: 'in_progress' | 'completed' | 'signed';
  /** Currently connected and claimed Home Team Captain */
  homeCaptain?: LeagueCaptain | null;
  /** Currently connected and claimed Away Team Captain */
  awayCaptain?: LeagueCaptain | null;
  /** Pending Changing of the Guard proposal requiring dual captain sign-off */
  pendingGuardProposal?: ChangingOfTheGuardProposal | null;
  /** Historical audit trail of approved captain replacements */
  guardAuditLog?: GuardAuditLogEntry[];
  /** Pending lineup change proposal requiring dual captain sign-off */
  pendingLineupProposal?: LineupChangeProposal | null;
  /** Pending round-specific lineup change proposal requiring dual captain sign-off */
  pendingRoundLineupProposal?: RoundLineupProposal | null;
  /** Audit log of approved lineup modifications for match integrity */
  lineupAuditLog?: LineupAuditLogEntry[];
  /** Timestamp when Home captain / Home lineup side was last modified (epoch ms) */
  homeSideUpdatedAt?: number;
  /** Timestamp when Away captain / Away lineup side was last modified (epoch ms) */
  awaySideUpdatedAt?: number;
  /** Timestamp when sheet was last mutated (epoch ms, ISO string, or Date) */
  updatedAt?: number | string | Date;
  /** Monotonically increasing revision counter for defensive synchronization */
  revision?: number;
}

/**
 * An active team captain who has claimed scoresheet control for the league night.
 */
export interface LeagueCaptain {
  /** Which team the captain represents ('home' or 'away') */
  team: 'home' | 'away';
  /** Display name of the claimed captain */
  name: string;
  /** Optional ID of the player in the roster */
  playerId?: string | null;
  /** ISO timestamp when captaincy was claimed */
  claimedAt: string;
  /** Whether the captain is currently connected and active */
  isConnected: boolean;
}

/**
 * Proposal to replace an active captain during the match (Changing of the Guard).
 * E.g. when a captain has to go home early, BOTH current captains must approve the handover.
 */
export interface ChangingOfTheGuardProposal {
  /** Unique proposal identifier */
  id: string;
  /** Which team's captain is stepping down ('home' or 'away') */
  targetTeam: 'home' | 'away';
  /** Name of the current captain being replaced */
  currentCaptainName: string;
  /** Name of the incoming new captain */
  newCaptainName: string;
  /** Optional player ID of the incoming captain */
  newCaptainPlayerId?: string | null;
  /** Justification for the change (e.g. "Has to go home early") */
  reason: string;
  /** Name of the person or captain who initiated the request */
  initiatedBy: string;
  /** ISO timestamp when the change was initiated */
  initiatedAt: string;
  /** Home captain's approval status */
  homeApproval: CaptainLineupApproval;
  /** Away captain's approval status */
  awayApproval: CaptainLineupApproval;
  /** Proposal status */
  status: 'pending' | 'approved' | 'rejected';
}

/**
 * Historical record of an approved Changing of the Guard handover.
 */
export interface GuardAuditLogEntry {
  /** Unique audit identifier */
  id: string;
  /** ISO timestamp when both captains approved */
  timestamp: string;
  /** Friendly date and time label */
  timestampLabel: string;
  /** Target team whose captain stepped down */
  targetTeam: 'home' | 'away';
  /** Outgoing captain name */
  oldCaptainName: string;
  /** Incoming captain name */
  newCaptainName: string;
  /** Reason provided */
  reason: string;
  /** Approving Home captain name */
  homeApprovedBy: string;
  /** Approving Away captain name */
  awayApprovedBy: string;
}

/**
 * A pending lineup modification for a specific individual round (Round 1, 2, 3, or 4).
 * Allows captains to adjust the player pairings for that round with the approval of both captains.
 */
export interface RoundLineupProposal {
  /** Unique proposal identifier */
  id: string;
  /** Round number being adjusted (1, 2, 3, or 4) */
  roundNumber: number;
  /** Proposed matchups with updated player indices */
  proposedMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup];
  /** Original snapshot of matchups prior to this adjustment */
  originalMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup];
  /** Display name of the person or captain who proposed the round lineup */
  initiatedBy: string;
  /** ISO timestamp when the change was drafted */
  initiatedAt: string;
  /** Approval status from the Home team captain */
  homeApproval: CaptainLineupApproval;
  /** Approval status from the Away team captain */
  awayApproval: CaptainLineupApproval;
  /** Current status of the proposal */
  status: 'pending' | 'approved' | 'rejected';
  /** Optional notes */
  note?: string;
}

/**
 * An individual captain's approval record for a lineup or guard change.
 */
export interface CaptainLineupApproval {
  /** Whether the captain has approved this proposal */
  approved: boolean;
  /** ISO timestamp when approval was granted */
  approvedAt: string | null;
  /** Display name of the approving captain or team representative */
  captainName: string;
  /** Optional digital signature data URL or verification badge */
  signatureData?: string | null;
}

/**
 * A pending lineup modification requiring mutual consent from both team captains.
 * In cue-sports leagues, changing the lineup order affects the round-robin matchup matrix.
 * Both captains must sign off before the new roster rotation takes effect.
 */
export interface LineupChangeProposal {
  /** Unique proposal identifier */
  id: string;
  /** Which team's lineup was modified ('home' | 'away' | 'both') */
  targetTeam: 'home' | 'away' | 'both';
  /** Proposed player order for the Home team */
  proposedHomePlayers: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  /** Proposed player order for the Away team */
  proposedAwayPlayers: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  /** Original snapshot of Home team players before this proposal */
  originalHomePlayers: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  /** Original snapshot of Away team players before this proposal */
  originalAwayPlayers: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  /** Display name of the person or captain who drafted the reorder */
  initiatedBy: string;
  /** ISO timestamp when the change was drafted */
  initiatedAt: string;
  /** Approval status from the Home team captain */
  homeApproval: CaptainLineupApproval;
  /** Approval status from the Away team captain */
  awayApproval: CaptainLineupApproval;
  /** Current status of the proposal */
  status: 'pending' | 'approved' | 'rejected';
  /** Optional notes or justification (e.g. "Tactical reorder before start") */
  note?: string;
}

/**
 * Historical record of an approved lineup change.
 */
export interface LineupAuditLogEntry {
  /** Unique audit entry identifier */
  id: string;
  /** ISO timestamp when both captains approved and the change took effect */
  timestamp: string;
  /** Friendly date and time label */
  timestampLabel: string;
  /** Target team modified */
  targetTeam: 'home' | 'away' | 'both';
  /** Summary of the new lineup order */
  summary: string;
  /** Home captain approval details */
  homeCaptainName: string;
  /** Away captain approval details */
  awayCaptainName: string;
}

/**
 * An individual team's standing row in the division table.
 */
export interface LeagueTeamStanding {
  rank: number;
  teamName: string;
  roundPoints: number;
  owesAmount: number;
}

/**
 * An individual shooter's season performance record.
 */
export interface LeagueTopShooter {
  rank: number;
  teamName: string;
  playerName: string;
  totalWins: number;
  totalGamesPlayed: number;
  totalPoints: number;
  handicap: number;
  winPercentage: number;
  pointsPerGame: number;
}

/**
 * Player statistics within an individual team roster breakdown.
 */
export interface LeagueRosterMemberStats {
  playerName: string;
  totalPoints: number;
  totalGamesPlayed: number;
  totalWins: number;
  ero: number;
  eightOnBreak: number;
  tenZero: number;
  totalFeats: number;
  handicap: number;
  winPercentage: number;
}

/**
 * Full team breakdown with all 3-5 rostered players and substitutes.
 */
export interface LeagueTeamRosterBreakdown {
  teamNumber: number;
  teamName: string;
  members: LeagueRosterMemberStats[];
}

/**
 * Weekly honor awarded to top performers (e.g., Dustin & Michael, 40 pts, 100%).
 */
export interface ShooterOfTheWeekAward {
  weekLabel: string; // e.g. "Week 7 - Oct. 15, 2026"
  date: string;
  recipients: string[]; // e.g. ["Dustin", "Michael"]
  gamesPlayed: number; // 4
  points: number; // 40
  percentage: number; // 100%
}

/**
 * Season-wide awards and honors.
 */
export interface SeasonAwardsSummary {
  shooterOfTheWeek: ShooterOfTheWeekAward;
  topGunPoints: { playerName: string; teamName: string; points: number };
  sniperPPG: { playerName: string; teamName: string; ppg: number; winPct: number };
  featKing: { playerName: string; teamName: string; totalFeats: number; detail: string };
  goldenBreak: { playerName: string; teamName: string; description: string };
  skunkHunters: Array<{ playerName: string; teamName: string; count: number }>;
  superSub: { playerName: string; teamName: string; winPct: number; gamesPlayed: number };
  pureIronTrio: { teamName: string; players: string[]; gamesPlayed: number };
  heavyLifter: { playerName: string; teamName: string; points: number; teamRoundPoints: number; description: string };
  loyalGrinder: { playerName: string; teamName: string; gamesPlayed: number; winPct: number; description: string };
  ironManRecipients: string[];
}

/**
 * Complete division season statistics bundle.
 */
export interface LeagueSeasonStats {
  leagueTitle: string;
  seasonName: string; // e.g. "8-Ball Fall 2026"
  currentWeek: number;
  totalTeams: number;
  standings: LeagueTeamStanding[];
  topShooters: LeagueTopShooter[];
  teamRosters: LeagueTeamRosterBreakdown[];
  awards: SeasonAwardsSummary;
}

/**
 * A scheduled fixture on a specific table for a given league night.
 * Teams on "BYE" do NOT get assigned a table (tableNumber is null).
 */
export interface LeagueScheduleFixture {
  id: string;
  tableNumber: number | null; // null if BYE; 1, 2, 3, 4, 5, etc. when assigned
  homeTeamNumber: number;
  homeTeamName: string;
  awayTeamNumber: number | null; // null if BYE
  awayTeamName: string; // "BYE" if bye
  isBye: boolean;
}

/**
 * A complete week of matches across tables in the venue.
 */
export interface LeagueScheduleWeek {
  weekNumber: number;
  half: 1 | 2;
  date: string; // e.g. "2026-09-03"
  dateLabel: string; // e.g. "Sept. 3, 2026"
  isCompleted: boolean;
  isCurrent: boolean;
  fixtures: LeagueScheduleFixture[];
  byeTeamNumber: number | null;
  byeTeamName: string | null;
}

/**
 * Complete 14-week season schedule model.
 */
export interface LeagueSeasonSchedule {
  seasonTitle: string;
  totalWeeks: number;
  currentWeekNumber: number;
  venueTableCount: number; // 3, 4, 5 or more tables
  weeks: LeagueScheduleWeek[];
}

/**
 * Payment method for league dues.
 * All league business is conducted strictly in cash (Cash Envelopes & Direct Cash in Hand).
 */
export type DuesPaymentMethod =
  | 'CASH'
  | 'CASH_ENVELOPE'
  | 'VENMO'
  | 'CASHAPP'
  | 'ZELLE'
  | 'CHECK'
  | 'BAR_TAB';

/**
 * Official fee categories for Champ's 8-Ball League.
 */
export type DuesCategory =
  | 'WEEKLY_TEAM' // $20.00 team dues ($15 player dues + $5 table fee)
  | 'PLAYER_START' // $35.00 per regular player to start league
  | 'SUB_START' // $10.00 per sub first time they play (not the $35)
  | 'PLAYER_WEEKLY' // $5.00 per player per league night
  | 'TABLE_FEE'; // $5.00 team table fee per match

/**
 * Standard fee schedule constant for Champ's 8-Ball League.
 */
export const CHAMPS_FEE_SCHEDULE = {
  playerSeasonStart: 35.0, // $35 to start league
  subFirstPlay: 10.0, // $10 first time sub plays (not $35)
  playerWeeklyNight: 5.0, // $5 per player per night (3 players = $15)
  teamTableFee: 5.0, // $5 team table fee per night
  teamWeeklyTotal: 20.0, // $15 players + $5 table fee = $20 envelope
} as const;

/**
 * An individual payment transaction recorded in the league dues ledger.
 */
export interface DuesPaymentRecord {
  id: string;
  timestamp: string; // ISO date-time
  dateLabel: string; // e.g. "Oct 22, 2026, 7:45 PM"
  weekNumber: number; // 1 to 14
  teamNumber: number;
  teamName: string;
  playerId?: string | null; // null if whole team payment
  playerName?: string | null; // null if whole team payment
  amount: number; // in USD
  paymentMethod: DuesPaymentMethod;
  category?: DuesCategory;
  notes?: string;
  recordedBy: string; // e.g. "League Secretary"
}

/**
 * Team dues account balance and summary.
 */
export interface TeamDuesAccount {
  teamNumber: number;
  teamName: string;
  expectedTotal: number; // $140 through W7, $280 full season ($20/wk)
  collectedTotal: number; // total payments received
  balanceOwed: number; // positive if owed, negative if prepaid credit (per sheet convention)
  status: 'PAID' | 'OWING' | 'PREPAID';
}

/**
 * Division-wide dues financial summary.
 */
export interface DivisionDuesSummary {
  weeklyTeamRate: number; // standard $20.00 ($15 players + $5 table)
  playerWeeklyRate: number; // $5.00
  tableFeeRate: number; // $5.00
  playerStartFee: number; // $35.00
  subStartFee: number; // $10.00
  totalTeams: number; // 7
  currentWeek: number; // 8
  totalExpectedToDate: number; // expected collection to date
  totalCollected: number; // total cash collected
  totalOwed: number; // sum of positive balances
  totalPrepaid: number; // sum of prepayments
  divisionPotTotal: number; // prize fund pot
  registrationFeesTotal: number; // $35 regulars ($735) + $10 subs ($90) = $825
  matchDuesTotal: number; // $980 ($735 players + $245 table fees)
  tableFeesTotal: number; // $245 table fees to venue
}




