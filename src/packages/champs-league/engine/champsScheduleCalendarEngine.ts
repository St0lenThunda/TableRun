/**
 * @file champsScheduleCalendarEngine.ts
 * @description Calendar-aware scheduling and announcement engine for Champ's 8-Ball League.
 *
 * Implements real-time date awareness for the 14-week division schedule:
 * 1. Resolves the current local day (e.g. Tuesday, Oct 27, 2026) and synchronizes
 *    week completion statuses (`isCompleted`, `isCurrent`).
 * 2. Generates dynamic, high-impact announcements with real-time countdowns
 *    ("TONIGHT!", "TOMORROW", "IN 2 DAYS"), BYE alerts, and milestone recognition.
 * 3. Powers starting-date searches, range filtering, and customizable season starting dates.
 *
 * Architecture Pillar: Single Source of Truth & Pure Functional Domain Engine.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { LeagueScheduleWeek } from '../types';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsScheduleCalendar');

/**
 * Milestone narrative catalog for Champ's 8-Ball League weeks.
 */
export const CHAMPS_WEEK_MILESTONES: Record<number, string> = {
  1: 'Season Opener — 7 teams embark on the 14-week division championship!',
  2: 'Week 2 — Early divisional positioning begins.',
  3: 'Week 3 — Race to top seed heats up.',
  4: 'Week 4 — Approaching mid-first-half momentum.',
  5: 'Week 5 — High-stakes divisional matchups.',
  6: 'Week 6 — Penultimate week of the first half.',
  7: 'First Half Finale — Position round and mid-season champions crowned!',
  8: 'Second Half Kickoff — Home and Away table rotations invert!',
  9: 'Week 9 — Second half playoff race intensifies.',
  10: 'Week 10 — Stretch run towards the championship brackets.',
  11: 'Week 11 — Critical top-tier divisional clashes.',
  12: 'Week 12 — Final matches before the Thanksgiving holiday break.',
  13: 'Penultimate Week — Final table seedings hanging in the balance.',
  14: 'Division Championship Finale — Official trophies, awards, and prize payouts!',
};

/**
 * Data structure detailing real-time schedule status and announcements.
 */
export interface ScheduleCalendarAnnouncement {
  /** Today's local date string formatted as YYYY-MM-DD */
  todayIso: string;
  /** Human-readable formatted date string, e.g. "Tuesday, Oct. 27, 2026" */
  todayLabel: string;
  /** Day of week name (e.g. "Tuesday", "Thursday") */
  dayOfWeek: string;
  /** True if today is a scheduled Thursday league night */
  isLeagueNight: boolean;
  /** Active or next upcoming week entity (null if season is fully complete) */
  activeWeek: LeagueScheduleWeek | null;
  /** Active week number (1..14) or null */
  activeWeekNumber: number | null;
  /** Number of calendar days until the next scheduled league night (0 if tonight) */
  daysUntilNextNight: number;
  /** High-impact headline banner text */
  headline: string;
  /** Badge text for status chips: "TONIGHT", "TOMORROW", "IN 2 DAYS", "COMPLETED", etc. */
  statusPillText: string;
  /** Milestone subtitle explaining the week's significance */
  milestoneDescription: string;
  /** Notice declaring which team has the BYE for the active/next week */
  byeTeamNotice: string;
  /** Summary of table assignments for active matches */
  matchupSummary: string;
  /** High-level phase of the season */
  seasonPhase: 'PRE_SEASON' | 'FIRST_HALF' | 'MID_SEASON' | 'SECOND_HALF' | 'CHAMPIONSHIP' | 'COMPLETED';
}

/**
 * Backward-compatibility alias for ScheduleCalendarAnnouncement.
 */
export type ScheduleCalendarStatus = ScheduleCalendarAnnouncement;

/**
 * Parses an ISO date string (YYYY-MM-DD) into a local Date object set to midday (12:00:00).
 *
 * Physics / Architecture Note:
 * Setting time to 12:00:00 local time completely eliminates Daylight Saving Time (DST)
 * shifts and UTC offset boundaries from inadvertently rolling the date back by one day.
 *
 * @param isoDate - Format "YYYY-MM-DD"
 * @returns Local Date instance
 */
export function parseIsoDateToLocal(isoDate: string): Date {
  const parts = isoDate.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1; // 0-indexed in JS
  const day = Number(parts[2]);
  return new Date(year, month, day, 12, 0, 0);
}

/**
 * Formats a Date object or ISO string into local "YYYY-MM-DD" format.
 *
 * @param date - Date object or ISO string
 * @returns ISO string "YYYY-MM-DD"
 */
export function formatLocalIsoDate(date: Date | string = new Date()): string {
  if (typeof date === 'string') {
    // If already in YYYY-MM-DD format, return trimmed
    if (/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      return date.trim();
    }
    date = new Date(date);
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns a human-friendly date label (e.g. "Tuesday, Oct. 27, 2026").
 *
 * @param isoDate - Format "YYYY-MM-DD"
 * @returns Formatted human label
 */
export function formatCalendarDateLabel(isoDate: string): string {
  const date = parseIsoDateToLocal(isoDate);
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  };
  return date.toLocaleDateString('en-US', options);
}

/**
 * Calculates whole calendar days between two ISO date strings (targetDate - baseDate).
 *
 * @param baseDateIso - Starting date
 * @param targetDateIso - Destination date
 * @returns Number of days (positive if target is in future, negative if in past)
 */
export function calculateCalendarDaysDifference(
  baseDateIso: string,
  targetDateIso: string
): number {
  const base = parseIsoDateToLocal(baseDateIso).getTime();
  const target = parseIsoDateToLocal(targetDateIso).getTime();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  return Math.round((target - base) / ONE_DAY_MS);
}

/**
 * Synchronizes week completion (`isCompleted`) and active focus (`isCurrent`)
 * flags for all 14 weeks based on a reference calendar date.
 *
 * @param weeks - List of schedule weeks to synchronize in-place
 * @param referenceDateIso - Base comparison date (defaults to today's local date)
 */
export function syncScheduleWeeksWithCalendar(
  weeks: LeagueScheduleWeek[],
  referenceDateIso: string = formatLocalIsoDate()
): void {
  // Find the active week:
  // 1. If today matches a week's date exactly, that is the current week.
  // 2. Otherwise, the earliest upcoming week (date >= referenceDate) is the current week.
  // 3. If all weeks are in the past, no week is current (all completed).
  const exactMatch = weeks.find((w) => w.date === referenceDateIso);
  const nextUpcoming = weeks.find((w) => w.date >= referenceDateIso);
  const currentWeek = exactMatch || nextUpcoming || null;

  for (const week of weeks) {
    if (week.date < referenceDateIso && (!currentWeek || week.weekNumber < currentWeek.weekNumber)) {
      week.isCompleted = true;
      week.isCurrent = false;
    } else if (currentWeek && week.weekNumber === currentWeek.weekNumber) {
      week.isCompleted = false;
      week.isCurrent = true;
    } else {
      week.isCompleted = false;
      week.isCurrent = false;
    }
  }
}

/**
 * Computes comprehensive real-time schedule status and dynamic announcements
 * for the Champ's 8-Ball League.
 *
 * @param weeks - All 14 schedule weeks
 * @param referenceDateIso - Optional reference date (defaults to today's local date)
 * @returns Real-time announcement model
 */
export function computeScheduleCalendarStatus(
  weeks: LeagueScheduleWeek[],
  referenceDateIso: string = formatLocalIsoDate()
): ScheduleCalendarAnnouncement {
  const todayDate = parseIsoDateToLocal(referenceDateIso);
  const dayOfWeek = todayDate.toLocaleDateString('en-US', { weekday: 'long' });
  const todayLabel = formatCalendarDateLabel(referenceDateIso);

  // Check for exact league night match
  const exactNightWeek = weeks.find((w) => w.date === referenceDateIso);
  const isLeagueNight = !!exactNightWeek;

  // Determine active/upcoming week
  const nextUpcomingWeek = weeks.find((w) => w.date >= referenceDateIso) || null;
  const activeWeek = exactNightWeek || nextUpcomingWeek;

  let daysUntilNextNight = 0;
  if (activeWeek) {
    daysUntilNextNight = Math.max(0, calculateCalendarDaysDifference(referenceDateIso, activeWeek.date));
  }

  // Determine season phase
  let seasonPhase: ScheduleCalendarAnnouncement['seasonPhase'] = 'SECOND_HALF';
  if (!activeWeek) {
    seasonPhase = 'COMPLETED';
  } else if (activeWeek.weekNumber === 1 && daysUntilNextNight > 0) {
    seasonPhase = 'PRE_SEASON';
  } else if (activeWeek.weekNumber < 7) {
    seasonPhase = 'FIRST_HALF';
  } else if (activeWeek.weekNumber === 7) {
    seasonPhase = 'MID_SEASON';
  } else if (activeWeek.weekNumber < 14) {
    seasonPhase = 'SECOND_HALF';
  } else {
    seasonPhase = 'CHAMPIONSHIP';
  }

  // Construct headline and status pill
  let headline = '';
  let statusPillText = '';

  if (isLeagueNight && exactNightWeek) {
    headline = `Week ${exactNightWeek.weekNumber} Tonight (${exactNightWeek.dateLabel}) — Active League Night!`;
    statusPillText = 'TONIGHT';
  } else if (activeWeek) {
    if (daysUntilNextNight === 1) {
      headline = `Week ${activeWeek.weekNumber} Tomorrow (${activeWeek.dateLabel}) — Prepare Lineups!`;
      statusPillText = 'TOMORROW';
    } else if (daysUntilNextNight <= 6) {
      headline = `Week ${activeWeek.weekNumber} in ${daysUntilNextNight} Days (Thursday, ${activeWeek.dateLabel})`;
      statusPillText = `IN ${daysUntilNextNight} DAYS`;
    } else {
      headline = `Week ${activeWeek.weekNumber} scheduled for ${activeWeek.dateLabel}`;
      statusPillText = 'UPCOMING';
    }
  } else {
    headline = '2026 Season Complete — All 14 Weeks Concluded!';
    statusPillText = 'COMPLETED';
  }

  // BYE notice
  let byeTeamNotice = 'No teams on BYE';
  if (activeWeek?.byeTeamName) {
    byeTeamNotice = `${activeWeek.byeTeamName} (#${activeWeek.byeTeamNumber}) have the BYE this week (No table assigned).`;
  }

  // Milestone narrative
  const milestoneDescription = activeWeek
    ? CHAMPS_WEEK_MILESTONES[activeWeek.weekNumber] || `Official Division Match Night · Half ${activeWeek.half}`
    : 'All divisional fixtures and standings are finalized.';

  // Matchup summary
  let matchupSummary = '';
  if (activeWeek) {
    const activeFixtures = activeWeek.fixtures.filter((f) => !f.isBye);
    const tablePairs = activeFixtures.map(
      (f) => `T${f.tableNumber}: #${f.homeTeamNumber} vs #${f.awayTeamNumber}`
    );
    matchupSummary = `Active Tables: ${tablePairs.join(' · ')}`;
  }

  return {
    todayIso: referenceDateIso,
    todayLabel,
    dayOfWeek,
    isLeagueNight,
    activeWeek,
    activeWeekNumber: activeWeek ? activeWeek.weekNumber : null,
    daysUntilNextNight,
    headline,
    statusPillText,
    milestoneDescription,
    byeTeamNotice,
    matchupSummary,
    seasonPhase,
  };
}

/**
 * Filters a schedule's weeks starting on or after a given date.
 * If searchStartDateIso is empty or null, returns all weeks.
 *
 * @param weeks - List of schedule weeks
 * @param searchStartDateIso - Starting date filter (YYYY-MM-DD)
 * @returns Filtered weeks array
 */
export function filterScheduleByStartingDate(
  weeks: LeagueScheduleWeek[],
  searchStartDateIso: string | null
): LeagueScheduleWeek[] {
  if (!searchStartDateIso || searchStartDateIso.trim() === '') {
    return weeks;
  }
  const cleanIso = searchStartDateIso.trim();
  return weeks.filter((w) => w.date >= cleanIso);
}

/**
 * Resolves the initial starting date filter for the 14-week schedule view:
 * selects the closest scheduled week date to the reference date, or the week
 * immediately prior if the closest date is still in the future.
 *
 * @param weeks - Official 14-week schedule list
 * @param referenceDateIso - Current local date ISO (defaults to today)
 * @returns ISO date string for the initial starting week
 */
export function getInitialScheduleStartDate(
  weeks: LeagueScheduleWeek[],
  referenceDateIso: string = formatLocalIsoDate()
): string {
  if (!weeks || weeks.length === 0) return referenceDateIso;

  let closestIdx = 0;
  let smallestDiff = Math.abs(calculateCalendarDaysDifference(referenceDateIso, weeks[0].date));

  for (let i = 1; i < weeks.length; i++) {
    const diff = Math.abs(calculateCalendarDaysDifference(referenceDateIso, weeks[i].date));
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closestIdx = i;
    }
  }

  // If the closest week is strictly upcoming, step back one week so the prior week & upcoming week appear
  if (weeks[closestIdx].date > referenceDateIso && closestIdx > 0) {
    return weeks[closestIdx - 1].date;
  }

  return weeks[closestIdx].date;
}

/**
 * Shifts the entire 14-week schedule to start on a new custom starting date.
 * Automatically projects consecutive Thursdays (accounting for Thanksgiving break in Week 13).
 *
 * @param weeks - Array of schedule weeks to update in-place
 * @param newStartDateIso - Custom starting date (YYYY-MM-DD)
 */
export function shiftScheduleStartingDate(
  weeks: LeagueScheduleWeek[],
  newStartDateIso: string
): void {
  const baseStart = parseIsoDateToLocal(newStartDateIso);
  logger.info('Shifting schedule starting date', { newStartDateIso });

  weeks.forEach((week, index) => {
    // 7 days per week
    // Weeks 1..12 are consecutive (index 0..11)
    // Week 13 had a 1-week holiday skip for Thanksgiving, so offset by 1 extra week from W13 onward
    const weekSkip = week.weekNumber >= 13 ? index + 1 : index;
    const targetDate = new Date(baseStart.getTime() + weekSkip * 7 * 24 * 60 * 60 * 1000);

    const year = targetDate.getFullYear();
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    const day = String(targetDate.getDate()).padStart(2, '0');
    const newIso = `${year}-${month}-${day}`;

    week.date = newIso;
    week.dateLabel = targetDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  });
}
