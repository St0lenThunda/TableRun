/**
 * @file champsRosterPopulationEngine.ts
 * @description Automatic league roster and handicap auto-population engine for Champ's 8-Ball League.
 *
 * Implements:
 * 1. Automatic population: When starting a new scoresheet, the system looks up the teams
 *    and automatically populates players and their official numerical handicaps.
 * 2. Arithmetic initialization: Accurately computes cumulative handicaps and per-round
 *    handicap differential bonus points without manual data entry.
 * 3. Fresh captain slate: Initializes Home and Away captain states to unclaimed so
 *    the two captains connect at the start of the match.
 */

import type {
  ChampMatchSheet,
  LeagueTeam,
  LeaguePlayer,
  LeagueTeamRosterBreakdown,
} from '../types';
import { createDefaultChampMatchSheet } from './champsLeagueEngine';
import { createChampsPhotoSeasonDemo } from './champsSeasonEngine';
import { getChampsSeasonSchedule } from './champsScheduleEngine';
import { computeScheduleCalendarStatus } from './champsScheduleCalendarEngine';

/**
 * Resolved matchup metadata when a player or captain picks a single league team.
 * Allows the #league Team Picker to automatically populate both teams and lineups.
 */
export interface ResolvedLeagueMatchup {
  homeTeamName: string;
  awayTeamName: string;
  selectedSide: 'home' | 'away';
  tableNumber: number | null;
  weekNumber: number;
  date: string;
}

/**
 * Resolves the official scheduled matchup (Home vs Away, Table, and Date) for any
 * chosen league team. Checks the active/upcoming calendar week first, and falls back
 * to the nearest scheduled non-BYE week if the selected team happens to be on a BYE.
 *
 * @param teamQuery - Team name (e.g. "The Spank Bankers") or team number (1..7)
 * @param referenceDateIso - Optional ISO date override (YYYY-MM-DD)
 * @returns ResolvedLeagueMatchup with both teams ready for lineup auto-population
 */
export function resolveScheduledMatchupForTeam(
  teamQuery: string | number,
  referenceDateIso?: string,
): ResolvedLeagueMatchup {
  const roster = findTeamRoster(teamQuery);
  const targetName = roster ? roster.teamName : String(teamQuery).trim();
  const schedule = getChampsSeasonSchedule();
  const calendarStatus = computeScheduleCalendarStatus(schedule.weeks, referenceDateIso);

  // Order weeks so we inspect the current/upcoming week first, then remaining weeks
  const orderedWeeks = calendarStatus.activeWeek
    ? [
        calendarStatus.activeWeek,
        ...schedule.weeks.filter((w) => w.weekNumber !== calendarStatus.activeWeek?.weekNumber),
      ]
    : schedule.weeks;

  for (const week of orderedWeeks) {
    for (const fixture of week.fixtures) {
      if (fixture.isBye) continue;
      if (fixture.homeTeamName.toLowerCase() === targetName.toLowerCase()) {
        return {
          homeTeamName: fixture.homeTeamName,
          awayTeamName: fixture.awayTeamName,
          selectedSide: 'home',
          tableNumber: fixture.tableNumber,
          weekNumber: week.weekNumber,
          date: week.date,
        };
      }
      if (fixture.awayTeamName.toLowerCase() === targetName.toLowerCase()) {
        return {
          homeTeamName: fixture.homeTeamName,
          awayTeamName: fixture.awayTeamName,
          selectedSide: 'away',
          tableNumber: fixture.tableNumber,
          weekNumber: week.weekNumber,
          date: week.date,
        };
      }
    }
  }

  // Fallback if a custom team name was provided that is not in the 14-week schedule
  const allRosters = getLeagueTeamRosters();
  const fallbackOpponent =
    allRosters.find((r) => r.teamName.toLowerCase() !== targetName.toLowerCase())?.teamName ||
    'Away Team';

  return {
    homeTeamName: targetName,
    awayTeamName: fallbackOpponent,
    selectedSide: 'home',
    tableNumber: 1,
    weekNumber: calendarStatus.activeWeekNumber || 8,
    date: calendarStatus.todayIso,
  };
}

/**
 * Standard team dictionary with full rosters derived from the official Champ's League season data.
 */
export function getLeagueTeamRosters(): LeagueTeamRosterBreakdown[] {
  return createChampsPhotoSeasonDemo().teamRosters;
}

/**
 * Finds a team roster breakdown by team name or team number.
 *
 * @param query - Team name (e.g. "Da Pooligans") or team number (e.g. 6)
 * @returns Matching roster breakdown or undefined if not found
 */
export function findTeamRoster(
  query: string | number,
): LeagueTeamRosterBreakdown | undefined {
  const rosters = getLeagueTeamRosters();
  if (typeof query === 'number') {
    return rosters.find((r) => r.teamNumber === query);
  }
  const normalized = query.trim().toLowerCase();
  return rosters.find((r) => r.teamName.toLowerCase() === normalized);
}

/**
 * Converts a team's roster breakdown into a standard 3-player starting lineup for a match.
 * Selects the top 3 players by games played/ranking and includes their official handicaps.
 *
 * @param breakdown - Full team roster breakdown
 * @returns 3-player LeagueTeam tuple
 */
export function buildStartingTeam(breakdown: LeagueTeamRosterBreakdown): LeagueTeam {
  // Take top 3 players from roster or pad if fewer
  const members = breakdown.members.slice(0, 3);
  const players: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
    {
      id: `${breakdown.teamNumber}-p1`,
      name: members[0]?.playerName || 'Player 1',
      handicap: members[0]?.handicap || 7,
    },
    {
      id: `${breakdown.teamNumber}-p2`,
      name: members[1]?.playerName || 'Player 2',
      handicap: members[1]?.handicap || 7,
    },
    {
      id: `${breakdown.teamNumber}-p3`,
      name: members[2]?.playerName || 'Player 3',
      handicap: members[2]?.handicap || 7,
    },
  ];

  return {
    name: breakdown.teamName,
    players,
  };
}

/**
 * Starts a brand new official scoresheet with automatically populated teams,
 * player rosters, and handicap ratings.
 *
 * @param homeQuery - Home team name or number
 * @param awayQuery - Away team name or number
 * @param date - Optional match date string (YYYY-MM-DD)
 * @returns Fully populated ChampMatchSheet with zero manual input required
 */
export function autoPopulateMatchSheet(
  homeQuery: string | number,
  awayQuery: string | number,
  date?: string,
): ChampMatchSheet {
  const homeRoster = findTeamRoster(homeQuery);
  const awayRoster = findTeamRoster(awayQuery);

  const homeTeam: LeagueTeam = homeRoster
    ? buildStartingTeam(homeRoster)
    : {
        name: typeof homeQuery === 'string' ? homeQuery : `Team ${homeQuery}`,
        players: [
          { id: 'h1', name: 'Player 1', handicap: 7 },
          { id: 'h2', name: 'Player 2', handicap: 7 },
          { id: 'h3', name: 'Player 3', handicap: 7 },
        ],
      };

  const awayTeam: LeagueTeam = awayRoster
    ? buildStartingTeam(awayRoster)
    : {
        name: typeof awayQuery === 'string' ? awayQuery : `Team ${awayQuery}`,
        players: [
          { id: 'a1', name: 'Player 1', handicap: 7 },
          { id: 'a2', name: 'Player 2', handicap: 7 },
          { id: 'a3', name: 'Player 3', handicap: 7 },
        ],
      };

  const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam, date);

  // Both captains start disconnected/unclaimed for the new scoresheet
  sheet.homeCaptain = null;
  sheet.awayCaptain = null;
  sheet.pendingGuardProposal = null;
  sheet.guardAuditLog = [];
  sheet.pendingRoundLineupProposal = null;

  return sheet;
}
