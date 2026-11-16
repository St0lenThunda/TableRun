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
import {
  computeScheduleCalendarStatus,
  getInitialScheduleStartDate,
} from './champsScheduleCalendarEngine';

/**
 * Normalizes a league team name to handle punctuation, possessives, and plural drift
 * across schedule tables and roster dictionaries (e.g. "Newby's" <-> "Newby",
 * "Triple Ds" <-> "Triple D's", "Giants Legends" <-> "Giant Legends").
 */
export function normalizeLeagueTeamKey(name: string): string {
  return name
    .replace(/['’`]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word))
    .join(' ');
}

/** Player lineup classification status toggled in setup */
export type PlayerRosterStatus = 'roster' | 'bench' | 'sub';

/** In-memory overrides for player Roster / Bench / Sub status keyed by normalized team + player */
const playerStatusOverrides = new Map<string, PlayerRosterStatus>();

function buildPlayerStatusKey(teamQuery: string | number, playerName: string): string {
  const teamKey = typeof teamQuery === 'number'
    ? String(teamQuery)
    : normalizeLeagueTeamKey(findTeamRoster(teamQuery)?.teamName || teamQuery);
  return `${teamKey}::${playerName.trim().toLowerCase()}`;
}

/**
 * Overrides a player's status between active `'roster'`, `'bench'`, or `'sub'`.
 */
export function setPlayerRosterStatus(
  teamQuery: string | number,
  playerName: string,
  status: PlayerRosterStatus,
): void {
  playerStatusOverrides.set(buildPlayerStatusKey(teamQuery, playerName), status);
}

/**
 * Returns the explicit status override for a player, if set.
 */
export function getPlayerRosterStatus(
  teamQuery: string | number,
  playerName: string,
): PlayerRosterStatus | undefined {
  return playerStatusOverrides.get(buildPlayerStatusKey(teamQuery, playerName));
}

/**
 * Clears all in-memory player status overrides (intended for tests or season resets).
 */
export function resetPlayerRosterStatuses(): void {
  playerStatusOverrides.clear();
}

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
 * A selectable roster player or substitute candidate for team lineup building.
 */
export interface SelectableRosterPlayer {
  /** Unique identifier for the player */
  id: string;
  /** Player display name */
  name: string;
  /** Numerical handicap skill rating (1..10) */
  handicap: number;
  /** Whether the shooter is participating as a substitute */
  isSub: boolean;
  /** Role classification within the team */
  roleLabel: 'Starter' | 'Reserve' | 'Sub' | 'Guest';
  /** Total games played in the current season */
  gamesPlayed?: number;
  /** Seasonal win rate percentage */
  winPercentage?: number;
  /** Primary team affiliation */
  teamAffiliation?: string;
}

/**
 * Team selection pool containing all official roster members and available substitutes.
 */
export interface TeamRosterSelectionPool {
  /** Numerical team number (1..7) */
  teamNumber: number;
  /** Team name */
  teamName: string;
  /** Official regular and reserve rostered members of this team */
  members: SelectableRosterPlayer[];
  /** Dedicated substitutes and recognized division fill-in shooters */
  subs: SelectableRosterPlayer[];
  /** All members and substitutes combined for easy multi-select filtering */
  allSelectable: SelectableRosterPlayer[];
  /** Core roster members excluding subs (or explicitly promoted/toggled to Roster/Bench) */
  rosterOnly: SelectableRosterPlayer[];
}

/**
 * Resolves the official scheduled matchup (Home vs Away, Table, and Date) for any
 * chosen league team. Checks the reference/closest week first, and falls back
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
  const targetKey = normalizeLeagueTeamKey(targetName);
  const schedule = getChampsSeasonSchedule();
  const calendarStatus = computeScheduleCalendarStatus(schedule.weeks, referenceDateIso);
  const anchorDateIso = getInitialScheduleStartDate(schedule.weeks, referenceDateIso || calendarStatus.todayIso);

  const exactRefWeek = referenceDateIso
    ? schedule.weeks.find((w) => w.date === referenceDateIso)
    : null;
  const anchorWeek = exactRefWeek || schedule.weeks.find((w) => w.date === anchorDateIso) || calendarStatus.activeWeek;

  // Order weeks starting from anchor week, then closest remaining weeks by date distance
  const compareIso = referenceDateIso || anchorDateIso;
  const remainingWeeks = schedule.weeks
    .filter((w) => !anchorWeek || w.weekNumber !== anchorWeek.weekNumber)
    .sort((a, b) => {
      const da = Math.abs(new Date(`${a.date}T12:00:00`).getTime() - new Date(`${compareIso}T12:00:00`).getTime());
      const db = Math.abs(new Date(`${b.date}T12:00:00`).getTime() - new Date(`${compareIso}T12:00:00`).getTime());
      return da - db;
    });
  const orderedWeeks = anchorWeek ? [anchorWeek, ...remainingWeeks] : remainingWeeks;

  for (const week of orderedWeeks) {
    for (const fixture of week.fixtures) {
      if (fixture.isBye) continue;
      if (normalizeLeagueTeamKey(fixture.homeTeamName) === targetKey) {
        return {
          homeTeamName: fixture.homeTeamName,
          awayTeamName: fixture.awayTeamName,
          selectedSide: 'home',
          tableNumber: fixture.tableNumber,
          weekNumber: week.weekNumber,
          date: week.date,
        };
      }
      if (normalizeLeagueTeamKey(fixture.awayTeamName) === targetKey) {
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
    allRosters.find((r) => normalizeLeagueTeamKey(r.teamName) !== targetKey)?.teamName ||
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
 * Uses normalized key matching so schedule spellings ("Newby's", "Triple Ds",
 * "Giants Legends") resolve reliably to official team rosters.
 *
 * @param query - Team name (e.g. "Da Pooligans", "Newby's") or team number (e.g. 6)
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
  const exact = rosters.find((r) => r.teamName.toLowerCase() === normalized);
  if (exact) return exact;
  const targetKey = normalizeLeagueTeamKey(query);
  return rosters.find((r) => normalizeLeagueTeamKey(r.teamName) === targetKey);
}

/**
 * Official division-wide substitute pool containing recognized fill-in shooters
 * and their official handicap ratings from the season ledger.
 */
export function getDivisionSubPool(): SelectableRosterPlayer[] {
  return [
    { id: 'sub-bill', name: 'Bill', handicap: 6, isSub: true, roleLabel: 'Sub', gamesPlayed: 4, winPercentage: 25.0, teamAffiliation: 'Newby' },
    { id: 'sub-patti', name: 'Patti', handicap: 8, isSub: true, roleLabel: 'Sub', gamesPlayed: 4, winPercentage: 50.0, teamAffiliation: 'Newby' },
    { id: 'sub-martin', name: 'Martin', handicap: 5, isSub: true, roleLabel: 'Sub', gamesPlayed: 8, winPercentage: 12.5, teamAffiliation: 'Giant Legends' },
    { id: 'sub-toma', name: 'Toma', handicap: 8, isSub: true, roleLabel: 'Sub', gamesPlayed: 8, winPercentage: 37.5, teamAffiliation: 'Giant Legends' },
    { id: 'sub-seth', name: 'Seth', handicap: 7, isSub: true, roleLabel: 'Sub', gamesPlayed: 7, winPercentage: 28.57, teamAffiliation: 'TBD' },
    { id: 'sub-sara', name: 'Sara', handicap: 6, isSub: true, roleLabel: 'Sub', gamesPlayed: 16, winPercentage: 18.75, teamAffiliation: 'TBD' },
    { id: 'sub-rainey', name: 'Rainey', handicap: 6, isSub: true, roleLabel: 'Sub', gamesPlayed: 4, winPercentage: 25.0, teamAffiliation: 'Da Pooligans' },
    { id: 'sub-medina', name: 'Medina', handicap: 9, isSub: true, roleLabel: 'Sub', gamesPlayed: 4, winPercentage: 75.0, teamAffiliation: 'Da Pooligans' },
    { id: 'sub-paul-dp', name: 'Paul', handicap: 9, isSub: true, roleLabel: 'Sub', gamesPlayed: 4, winPercentage: 75.0, teamAffiliation: 'Da Pooligans' },
    { id: 'sub-logan', name: 'Logan', handicap: 7, isSub: true, roleLabel: 'Sub', gamesPlayed: 16, winPercentage: 43.75, teamAffiliation: 'Alpha Cues' },
    { id: 'sub-bud', name: 'Bud', handicap: 8, isSub: true, roleLabel: 'Sub', gamesPlayed: 6, winPercentage: 50.0, teamAffiliation: 'Alpha Cues' },
  ];
}

/**
 * Builds the comprehensive roster and substitute pool for a team.
 * Guarantees that when starting league night and picking a team, all rostered
 * members (starters, reserves) and substitutes are available for choosing.
 *
 * @param teamQuery - Team name or team number
 * @returns TeamRosterSelectionPool with all members and subs
 */
export function getTeamRosterSelectionPool(teamQuery: string | number): TeamRosterSelectionPool {
  const breakdown = findTeamRoster(teamQuery);
  const teamNumber = breakdown?.teamNumber ?? (typeof teamQuery === 'number' ? teamQuery : 1);
  const teamName = breakdown?.teamName ?? String(teamQuery);

  const members: SelectableRosterPlayer[] = [];
  const subs: SelectableRosterPlayer[] = [];
  const rosterOnly: SelectableRosterPlayer[] = [];

  if (breakdown) {
    let coreSeen = 0;
    breakdown.members.forEach((m) => {
      const override = getPlayerRosterStatus(teamName, m.playerName);
      const defaultIsSub = m.totalGamesPlayed <= 4;
      const effectiveStatus: PlayerRosterStatus =
        override ?? (defaultIsSub ? 'sub' : coreSeen < 3 || m.totalGamesPlayed >= 14 ? 'roster' : 'bench');
      if (!defaultIsSub) coreSeen += 1;

      const isSub = effectiveStatus === 'sub';
      const roleLabel: SelectableRosterPlayer['roleLabel'] =
        effectiveStatus === 'roster' ? 'Starter' : effectiveStatus === 'bench' ? 'Reserve' : 'Sub';

      const player: SelectableRosterPlayer = {
        id: `${teamNumber}-m-${m.playerName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        name: m.playerName,
        handicap: m.handicap,
        isSub,
        roleLabel,
        gamesPlayed: m.totalGamesPlayed,
        winPercentage: m.winPercentage,
        teamAffiliation: teamName,
      };

      members.push(player);
      if (isSub) {
        subs.push(player);
      } else {
        rosterOnly.push(player);
      }
    });
  }

  // Include division-wide substitutes that are not already in the team's member list
  const divisionSubs = getDivisionSubPool();
  divisionSubs.forEach((sub) => {
    const alreadyListed = members.some(
      (m) => m.name.toLowerCase() === sub.name.toLowerCase(),
    );
    if (!alreadyListed) {
      const override = getPlayerRosterStatus(teamName, sub.name);
      const effectiveStatus: PlayerRosterStatus = override ?? 'sub';
      const resolvedSub: SelectableRosterPlayer = {
        ...sub,
        isSub: effectiveStatus === 'sub',
        roleLabel: effectiveStatus === 'roster' ? 'Starter' : effectiveStatus === 'bench' ? 'Reserve' : 'Sub',
      };
      if (resolvedSub.isSub) {
        subs.push(resolvedSub);
      } else {
        rosterOnly.push(resolvedSub);
      }
    }
  });

  // Combine members and subs, de-duplicating by name
  const seenNames = new Set<string>();
  const allSelectable: SelectableRosterPlayer[] = [];

  for (const p of [...members, ...rosterOnly, ...subs]) {
    const key = p.name.toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      allSelectable.push(p);
    }
  }

  return {
    teamNumber,
    teamName,
    members,
    subs,
    allSelectable,
    rosterOnly,
  };
}

/**
 * Converts a team's roster breakdown into a standard 3-player starting lineup for a match.
 * Selects core non-sub roster players first or applies user-selected players.
 *
 * @param breakdown - Full team roster breakdown
 * @param selectedPlayers - Optional custom 3-player lineup
 * @returns 3-player LeagueTeam tuple
 */
export function buildStartingTeam(
  breakdown: LeagueTeamRosterBreakdown,
  selectedPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
): LeagueTeam {
  if (selectedPlayers && selectedPlayers.length === 3) {
    return {
      name: breakdown.teamName,
      players: [selectedPlayers[0], selectedPlayers[1], selectedPlayers[2]],
    };
  }

  // Prioritize core roster members (> 4 GP) over substitute fill-ins
  const coreMembers = breakdown.members.filter((m) => m.totalGamesPlayed > 4);
  const members = (coreMembers.length >= 3 ? coreMembers : breakdown.members).slice(0, 3);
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
  customHomePlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
  customAwayPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
  fixtureId?: string,
  weekNumber?: number,
  tableNumber?: number | null,
): ChampMatchSheet {
  const homeRoster = findTeamRoster(homeQuery);
  const awayRoster = findTeamRoster(awayQuery);

  const homeTeam: LeagueTeam = homeRoster
    ? buildStartingTeam(homeRoster, customHomePlayers)
    : {
        name: typeof homeQuery === 'string' ? homeQuery : `Team ${homeQuery}`,
        players: customHomePlayers || [
          { id: 'h1', name: 'Player 1', handicap: 7 },
          { id: 'h2', name: 'Player 2', handicap: 7 },
          { id: 'h3', name: 'Player 3', handicap: 7 },
        ],
      };

  const awayTeam: LeagueTeam = awayRoster
    ? buildStartingTeam(awayRoster, customAwayPlayers)
    : {
        name: typeof awayQuery === 'string' ? awayQuery : `Team ${awayQuery}`,
        players: customAwayPlayers || [
          { id: 'a1', name: 'Player 1', handicap: 7 },
          { id: 'a2', name: 'Player 2', handicap: 7 },
          { id: 'a3', name: 'Player 3', handicap: 7 },
        ],
      };

  const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam, date);

  // If fixtureId / weekNumber / tableNumber not passed, look up season schedule
  let resolvedFixtureId = fixtureId;
  let resolvedWeekNumber = weekNumber;
  let resolvedTableNumber = tableNumber;

  if (!resolvedFixtureId) {
    const schedule = getChampsSeasonSchedule();
    const hKey = normalizeLeagueTeamKey(homeTeam.name);
    const aKey = normalizeLeagueTeamKey(awayTeam.name);

    for (const week of schedule.weeks) {
      if (date && week.date !== date) continue;
      for (const fixture of week.fixtures) {
        if (fixture.isBye) continue;
        const fixHomeKey = normalizeLeagueTeamKey(fixture.homeTeamName);
        const fixAwayKey = normalizeLeagueTeamKey(fixture.awayTeamName);
        if (
          (fixHomeKey === hKey && fixAwayKey === aKey) ||
          (fixHomeKey === aKey && fixAwayKey === hKey)
        ) {
          resolvedFixtureId = fixture.id;
          resolvedWeekNumber = week.weekNumber;
          resolvedTableNumber = fixture.tableNumber;
          break;
        }
      }
      if (resolvedFixtureId) break;
    }
  }

  if (resolvedFixtureId) {
    sheet.id = `sheet-${resolvedFixtureId}`;
    sheet.fixtureId = resolvedFixtureId;
    sheet.weekNumber = resolvedWeekNumber;
    sheet.tableNumber = resolvedTableNumber ?? 1;
  }

  // Both captains start disconnected/unclaimed for the new scoresheet
  sheet.homeCaptain = null;
  sheet.awayCaptain = null;
  sheet.pendingGuardProposal = null;
  sheet.guardAuditLog = [];
  sheet.pendingRoundLineupProposal = null;

  return sheet;
}
