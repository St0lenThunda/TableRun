/**
 * @file champsScheduleEngine.ts
 * @description Single Source of Truth (SSOT) and query engine for the official
 * Champ's 8-Ball League 14-Week Division Schedule.
 *
 * Supports dynamic 3, 4, or 5+ table venues, custom table reassignment,
 * conflict auditing, and ensures teams on "BYE" are never assigned a table.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  LeagueScheduleFixture,
  LeagueScheduleWeek,
  LeagueSeasonSchedule,
} from '../types';

export type {
  ScheduleCalendarAnnouncement,
  ScheduleCalendarStatus,
} from './champsScheduleCalendarEngine';

/**
 * Canonical 7-team division registry.
 */
export const CHAMPS_TEAM_DIRECTORY: Record<number, string> = {
  1: "Newby's",
  2: "Triple Ds",
  3: "Giants Legends",
  4: 'TBD',
  5: 'The Spank Bankers',
  6: 'Da Pooligans',
  7: 'Alpha Cues',
};

/**
 * Helper to construct an active match fixture assigned to a specific pool table.
 */
function match(
  weekNum: number,
  table: number,
  homeNum: number,
  awayNum: number
): LeagueScheduleFixture {
  return {
    id: `W${weekNum}-T${table}`,
    tableNumber: table,
    homeTeamNumber: homeNum,
    homeTeamName: CHAMPS_TEAM_DIRECTORY[homeNum] || `Team #${homeNum}`,
    awayTeamNumber: awayNum,
    awayTeamName: CHAMPS_TEAM_DIRECTORY[awayNum] || `Team #${awayNum}`,
    isBye: false,
  };
}

/**
 * Helper to construct a BYE fixture.
 * CRITICAL RULE: Teams on "BYE" do NOT get assigned a table (tableNumber is null).
 */
function bye(weekNum: number, teamNum: number): LeagueScheduleFixture {
  return {
    id: `W${weekNum}-BYE`,
    tableNumber: null,
    homeTeamNumber: teamNum,
    homeTeamName: CHAMPS_TEAM_DIRECTORY[teamNum] || `Team #${teamNum}`,
    awayTeamNumber: null,
    awayTeamName: 'BYE',
    isBye: true,
  };
}

/**
 * Raw 14-week schedule data seeded directly from the physical venue score sheet.
 * Faithfully mirrors the exact tables (1-4) used in the real-world league.
 */
const RAW_SEASON_WEEKS: LeagueScheduleWeek[] = [
  // ==========================================
  // FIRST HALF (Weeks 1 - 7: Completed)
  // ==========================================
  {
    weekNumber: 1,
    half: 1,
    date: '2026-09-03',
    dateLabel: 'Sept. 3, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 7,
    byeTeamName: 'Alpha Cues',
    fixtures: [
      match(1, 1, 1, 2),
      match(1, 2, 3, 4),
      match(1, 3, 5, 6),
      bye(1, 7),
    ],
  },
  {
    weekNumber: 2,
    half: 1,
    date: '2026-09-10',
    dateLabel: 'Sept. 10, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 2,
    byeTeamName: 'Triple Ds',
    fixtures: [
      match(2, 1, 6, 7),
      match(2, 3, 3, 1),
      match(2, 4, 4, 5),
      bye(2, 2),
    ],
  },
  {
    weekNumber: 3,
    half: 1,
    date: '2026-09-17',
    dateLabel: 'Sept. 17, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 6,
    byeTeamName: 'Da Pooligans',
    fixtures: [
      match(3, 1, 4, 7),
      match(3, 2, 1, 5),
      match(3, 3, 3, 2),
      bye(3, 6),
    ],
  },
  {
    weekNumber: 4,
    half: 1,
    date: '2026-09-24',
    dateLabel: 'Sept. 24, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 4,
    byeTeamName: 'TBD',
    fixtures: [
      match(4, 1, 5, 3),
      match(4, 3, 2, 6),
      match(4, 4, 7, 1),
      bye(4, 4),
    ],
  },
  {
    weekNumber: 5,
    half: 1,
    date: '2026-10-01',
    dateLabel: 'Oct. 1, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 1,
    byeTeamName: "Newby's",
    fixtures: [
      match(5, 1, 5, 2),
      match(5, 2, 7, 3),
      match(5, 4, 4, 6),
      bye(5, 1),
    ],
  },
  {
    weekNumber: 6,
    half: 1,
    date: '2026-10-08',
    dateLabel: 'Oct. 8, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 3,
    byeTeamName: 'Giants Legends',
    fixtures: [
      match(6, 1, 6, 1),
      match(6, 2, 2, 4),
      match(6, 4, 5, 7),
      bye(6, 3),
    ],
  },
  {
    weekNumber: 7,
    half: 1,
    date: '2026-10-15',
    dateLabel: 'Oct. 15, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 5,
    byeTeamName: 'The Spank Bankers',
    fixtures: [
      match(7, 1, 6, 3),
      match(7, 3, 7, 2),
      match(7, 4, 1, 4),
      bye(7, 5),
    ],
  },

  // ==========================================
  // SECOND HALF (Weeks 8 - 14: Active & Upcoming)
  // ==========================================
  {
    weekNumber: 8,
    half: 2,
    date: '2026-10-22',
    dateLabel: 'Oct. 22, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 7,
    byeTeamName: 'Alpha Cues',
    fixtures: [
      match(8, 2, 6, 5),
      match(8, 3, 4, 3),
      match(8, 4, 2, 1),
      bye(8, 7),
    ],
  },
  {
    weekNumber: 9,
    half: 2,
    date: '2026-10-29',
    dateLabel: 'Oct. 29, 2026',
    isCompleted: true,
    isCurrent: false,
    byeTeamNumber: 2,
    byeTeamName: 'Triple Ds',
    fixtures: [
      match(9, 1, 5, 4),
      match(9, 2, 1, 3),
      match(9, 4, 7, 6),
      bye(9, 2),
    ],
  },
  {
    weekNumber: 10,
    half: 2,
    date: '2026-11-05',
    dateLabel: 'Nov. 5, 2026',
    isCompleted: false,
    isCurrent: true,
    byeTeamNumber: 6,
    byeTeamName: 'Da Pooligans',
    fixtures: [
      match(10, 2, 2, 3),
      match(10, 3, 5, 1),
      match(10, 4, 7, 4),
      bye(10, 6),
    ],
  },
  {
    weekNumber: 11,
    half: 2,
    date: '2026-11-12',
    dateLabel: 'Nov. 12, 2026',
    isCompleted: false,
    isCurrent: false,
    byeTeamNumber: 4,
    byeTeamName: 'TBD',
    fixtures: [
      match(11, 1, 1, 7),
      match(11, 2, 6, 2),
      match(11, 4, 3, 5),
      bye(11, 4),
    ],
  },
  {
    weekNumber: 12,
    half: 2,
    date: '2026-11-19',
    dateLabel: 'Nov. 19, 2026',
    isCompleted: false,
    isCurrent: false,
    byeTeamNumber: 1,
    byeTeamName: "Newby's",
    fixtures: [
      match(12, 1, 6, 4),
      match(12, 3, 3, 7),
      match(12, 4, 2, 5),
      bye(12, 1),
    ],
  },
  {
    weekNumber: 13,
    half: 2,
    date: '2026-12-03',
    dateLabel: 'Dec. 3, 2026',
    isCompleted: false,
    isCurrent: false,
    byeTeamNumber: 3,
    byeTeamName: 'Giants Legends',
    fixtures: [
      match(13, 1, 7, 5),
      match(13, 3, 4, 2),
      match(13, 4, 1, 6),
      bye(13, 3),
    ],
  },
  {
    weekNumber: 14,
    half: 2,
    date: '2026-12-10',
    dateLabel: 'Dec. 10, 2026',
    isCompleted: false,
    isCurrent: false,
    byeTeamNumber: 5,
    byeTeamName: 'The Spank Bankers',
    fixtures: [
      match(14, 1, 4, 1),
      match(14, 2, 2, 7),
      match(14, 4, 3, 6),
      bye(14, 5),
    ],
  },
];

/**
 * Returns a deep copy of the complete 14-week season schedule.
 *
 * @param {number} [tableCount=3] - Venue available tables (e.g. 3, 4, 5)
 * @returns {LeagueSeasonSchedule} Schedule entity
 */
export function getChampsSeasonSchedule(tableCount: number = 3): LeagueSeasonSchedule {
  const weeksClone = JSON.parse(JSON.stringify(RAW_SEASON_WEEKS)) as LeagueScheduleWeek[];

  if (tableCount === 3) {
    // If venue only has 3 tables, pack the 3 active matches onto tables 1, 2, and 3
    for (const week of weeksClone) {
      const activeMatches = week.fixtures.filter((f) => !f.isBye);
      activeMatches.forEach((f, idx) => {
        f.tableNumber = idx + 1;
        f.id = `W${week.weekNumber}-T${f.tableNumber}`;
      });
    }
  }

  return {
    seasonTitle: "Champ's 8-Ball League — Fall 2026",
    totalWeeks: 14,
    currentWeekNumber: 8,
    venueTableCount: tableCount,
    weeks: weeksClone,
  };
}

/**
 * Rebalance or pack the entire schedule to fit a specified number of venue tables.
 *
 * @param schedule - Target schedule to modify in-place
 * @param tableCount - Number of available tables (3, 4, 5, etc.)
 */
export function rebalanceScheduleTables(
  schedule: LeagueSeasonSchedule,
  tableCount: number
): void {
  schedule.venueTableCount = tableCount;

  for (const week of schedule.weeks) {
    const activeMatches = week.fixtures.filter((f) => !f.isBye);

    if (tableCount === 3) {
      // Pack onto tables 1, 2, 3
      activeMatches.forEach((f, idx) => {
        f.tableNumber = idx + 1;
        f.id = `W${week.weekNumber}-T${f.tableNumber}`;
      });
    } else if (tableCount === 4) {
      // Restore default 4-table rotation (matching physical sheet)
      const originalWeek = RAW_SEASON_WEEKS.find((w) => w.weekNumber === week.weekNumber);
      if (originalWeek) {
        activeMatches.forEach((f) => {
          const orig = originalWeek.fixtures.find(
            (o) => o.homeTeamNumber === f.homeTeamNumber && o.awayTeamNumber === f.awayTeamNumber
          );
          if (orig) {
            f.tableNumber = orig.tableNumber;
            f.id = orig.id;
          }
        });
      }
    } else if (tableCount >= 5) {
      // Spread across available tables or keep existing assignments
      // Ensure no active match is assigned above tableCount
      activeMatches.forEach((f, idx) => {
        if (f.tableNumber && f.tableNumber > tableCount) {
          f.tableNumber = (idx % tableCount) + 1;
          f.id = `W${week.weekNumber}-T${f.tableNumber}`;
        }
      });
    }
  }
}

/**
 * Assign an individual match fixture to a specific table.
 *
 * @param schedule - Target schedule to modify
 * @param fixtureId - Unique fixture ID (e.g. "W1-T1")
 * @param newTableNumber - Destination table number (1 to 8)
 * @returns boolean - True if successfully reassigned
 */
export function reassignFixtureTable(
  schedule: LeagueSeasonSchedule,
  fixtureId: string,
  newTableNumber: number
): boolean {
  for (const week of schedule.weeks) {
    const fixture = week.fixtures.find((f) => f.id === fixtureId);
    if (fixture && !fixture.isBye) {
      fixture.tableNumber = newTableNumber;
      fixture.id = `W${week.weekNumber}-T${newTableNumber}`;
      return true;
    }
  }
  return false;
}

/**
 * Detect any table conflicts in a week (multiple matches on the same table).
 *
 * @param week - Target week to audit
 * @returns Array of table numbers that have conflicts
 */
export function auditWeekTableConflicts(week: LeagueScheduleWeek): number[] {
  const tableCounts = new Map<number, number>();
  for (const f of week.fixtures) {
    if (!f.isBye && f.tableNumber !== null) {
      tableCounts.set(f.tableNumber, (tableCounts.get(f.tableNumber) || 0) + 1);
    }
  }
  const conflicts: number[] = [];
  for (const [tbl, count] of tableCounts.entries()) {
    if (count > 1) {
      conflicts.push(tbl);
    }
  }
  return conflicts;
}

/**
 * Query all fixtures involving a specific team across the entire season.
 *
 * @param teamNumber - 1 through 7
 * @param schedule - Optional schedule entity to query (defaults to standard)
 * @returns Array of matches with home/away/bye context
 */
export function getTeamFixtures(
  teamNumber: number,
  schedule?: LeagueSeasonSchedule
): Array<{
  weekNumber: number;
  date: string;
  dateLabel: string;
  tableNumber: number | null;
  role: 'home' | 'away' | 'bye';
  opponentNumber: number | null;
  opponentName: string;
}> {
  const sourceWeeks = schedule ? schedule.weeks : RAW_SEASON_WEEKS;
  const teamMatches: Array<{
    weekNumber: number;
    date: string;
    dateLabel: string;
    tableNumber: number | null;
    role: 'home' | 'away' | 'bye';
    opponentNumber: number | null;
    opponentName: string;
  }> = [];

  for (const week of sourceWeeks) {
    for (const fixture of week.fixtures) {
      if (fixture.homeTeamNumber === teamNumber) {
        if (fixture.isBye) {
          // Teams on BYE do NOT get assigned a table!
          teamMatches.push({
            weekNumber: week.weekNumber,
            date: week.date,
            dateLabel: week.dateLabel,
            tableNumber: null,
            role: 'bye',
            opponentNumber: null,
            opponentName: 'BYE WEEK',
          });
        } else {
          teamMatches.push({
            weekNumber: week.weekNumber,
            date: week.date,
            dateLabel: week.dateLabel,
            tableNumber: fixture.tableNumber,
            role: 'home',
            opponentNumber: fixture.awayTeamNumber,
            opponentName: fixture.awayTeamName,
          });
        }
      } else if (fixture.awayTeamNumber === teamNumber) {
        teamMatches.push({
          weekNumber: week.weekNumber,
          date: week.date,
          dateLabel: week.dateLabel,
          tableNumber: fixture.tableNumber,
          role: 'away',
          opponentNumber: fixture.homeTeamNumber,
          opponentName: fixture.homeTeamName,
        });
      }
    }
  }

  return teamMatches;
}
