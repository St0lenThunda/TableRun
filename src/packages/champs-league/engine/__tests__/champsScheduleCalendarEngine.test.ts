import { describe, it, expect } from 'vitest';
import { getChampsSeasonSchedule } from '../champsScheduleEngine';
import {
  parseIsoDateToLocal,
  formatLocalIsoDate,
  calculateCalendarDaysDifference,
  syncScheduleWeeksWithCalendar,
  computeScheduleCalendarStatus,
  filterScheduleByStartingDate,
  getInitialScheduleStartDate,
  shiftScheduleStartingDate,
} from '../champsScheduleCalendarEngine';

describe('champsScheduleCalendarEngine — Real-Time Date & Announcement Awareness', () => {
  it('correctly parses and formats ISO dates to local midday avoiding timezone rollbacks', () => {
    const d = parseIsoDateToLocal('2026-10-27');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(9); // 0-indexed October
    expect(d.getDate()).toBe(27);
    expect(d.getHours()).toBe(12);

    expect(formatLocalIsoDate(d)).toBe('2026-10-27');
  });

  it('calculates calendar days difference accurately', () => {
    expect(calculateCalendarDaysDifference('2026-10-27', '2026-10-29')).toBe(2);
    expect(calculateCalendarDaysDifference('2026-10-27', '2026-10-28')).toBe(1);
    expect(calculateCalendarDaysDifference('2026-10-27', '2026-10-27')).toBe(0);
    expect(calculateCalendarDaysDifference('2026-10-29', '2026-10-27')).toBe(-2);
  });

  it('synchronizes week completion and current active focus based on calendar date', () => {
    const schedule = getChampsSeasonSchedule();
    // Reference date: Tuesday, Oct 27, 2026 (between W8 Oct 22 and W9 Oct 29)
    syncScheduleWeeksWithCalendar(schedule.weeks, '2026-10-27');

    // Weeks 1 through 8 are in the past -> completed
    for (let i = 0; i < 8; i++) {
      expect(schedule.weeks[i].isCompleted).toBe(true);
      expect(schedule.weeks[i].isCurrent).toBe(false);
    }

    // Week 9 (Oct 29, 2026) is the immediate next upcoming week -> current
    expect(schedule.weeks[8].weekNumber).toBe(9);
    expect(schedule.weeks[8].isCompleted).toBe(false);
    expect(schedule.weeks[8].isCurrent).toBe(true);

    // Weeks 10 through 14 are future -> scheduled
    for (let i = 9; i < 14; i++) {
      expect(schedule.weeks[i].isCompleted).toBe(false);
      expect(schedule.weeks[i].isCurrent).toBe(false);
    }
  });

  it('recognizes TONIGHT on an exact Thursday match night', () => {
    const schedule = getChampsSeasonSchedule();
    // Reference date: Thursday, Oct 29, 2026 (Week 9 match night)
    const status = computeScheduleCalendarStatus(schedule.weeks, '2026-10-29');

    expect(status.isLeagueNight).toBe(true);
    expect(status.daysUntilNextNight).toBe(0);
    expect(status.statusPillText).toBe('TONIGHT');
    expect(status.activeWeekNumber).toBe(9);
    expect(status.headline).toContain('Week 9 Tonight');
    expect(status.headline).toContain('Active League Night');
    expect(status.byeTeamNotice).toContain('Triple Ds (#2) have the BYE');
  });

  it('reports "IN 2 DAYS" on Tuesday before Thursday league night', () => {
    const schedule = getChampsSeasonSchedule();
    // Reference date: Tuesday, Oct 27, 2026
    const status = computeScheduleCalendarStatus(schedule.weeks, '2026-10-27');

    expect(status.isLeagueNight).toBe(false);
    expect(status.dayOfWeek).toBe('Tuesday');
    expect(status.daysUntilNextNight).toBe(2);
    expect(status.statusPillText).toBe('IN 2 DAYS');
    expect(status.activeWeekNumber).toBe(9);
    expect(status.headline).toContain('Week 9 in 2 Days');
    expect(status.byeTeamNotice).toContain('Triple Ds (#2) have the BYE');
    expect(status.seasonPhase).toBe('SECOND_HALF');
  });

  it('reports "TOMORROW" on Wednesday before Thursday league night', () => {
    const schedule = getChampsSeasonSchedule();
    // Reference date: Wednesday, Oct 28, 2026
    const status = computeScheduleCalendarStatus(schedule.weeks, '2026-10-28');

    expect(status.isLeagueNight).toBe(false);
    expect(status.daysUntilNextNight).toBe(1);
    expect(status.statusPillText).toBe('TOMORROW');
    expect(status.activeWeekNumber).toBe(9);
    expect(status.headline).toContain('Week 9 Tomorrow');
  });

  it('reports COMPLETED when all 14 weeks are concluded', () => {
    const schedule = getChampsSeasonSchedule();
    // Reference date: Dec 25, 2026 (post-season)
    const status = computeScheduleCalendarStatus(schedule.weeks, '2026-12-25');

    expect(status.isLeagueNight).toBe(false);
    expect(status.statusPillText).toBe('COMPLETED');
    expect(status.activeWeekNumber).toBeNull();
    expect(status.seasonPhase).toBe('COMPLETED');
    expect(status.headline).toContain('2026 Season Complete');
  });

  it('filters schedule by starting date search', () => {
    const schedule = getChampsSeasonSchedule();

    // Search starting from Oct 27, 2026 forward
    const filtered = filterScheduleByStartingDate(schedule.weeks, '2026-10-27');
    // Weeks 9 through 14 (6 weeks total)
    expect(filtered.length).toBe(6);
    expect(filtered[0].weekNumber).toBe(9);
    expect(filtered[5].weekNumber).toBe(14);

    // Search with null or empty returns all 14 weeks
    expect(filterScheduleByStartingDate(schedule.weeks, null).length).toBe(14);
    expect(filterScheduleByStartingDate(schedule.weeks, '').length).toBe(14);
  });

  it('dynamically shifts schedule starting date to custom start date', () => {
    const schedule = getChampsSeasonSchedule();
    shiftScheduleStartingDate(schedule.weeks, '2027-01-07');

    expect(schedule.weeks[0].date).toBe('2027-01-07');
    expect(schedule.weeks[0].dateLabel).toContain('Jan 7, 2027');

    // Week 2 is 7 days later: Jan 14, 2027
    expect(schedule.weeks[1].date).toBe('2027-01-14');
  });

  it('chooses the closest week date or week before for initial 14-week schedule display', () => {
    const schedule = getChampsSeasonSchedule();

    // Monday Nov 16 is closest to Week 12 (Nov 19, future) -> anchors on Week 11 (Nov 12, week before)
    expect(getInitialScheduleStartDate(schedule.weeks, '2026-11-16')).toBe('2026-11-12');
    // Friday Nov 13 is 1 day after Week 11 -> anchors directly on Week 11 (Nov 12)
    expect(getInitialScheduleStartDate(schedule.weeks, '2026-11-13')).toBe('2026-11-12');
    // Thursday Nov 12 -> exact Week 11
    expect(getInitialScheduleStartDate(schedule.weeks, '2026-11-12')).toBe('2026-11-12');
    // Pre-season Aug 25 -> Week 1 (Sept 3)
    expect(getInitialScheduleStartDate(schedule.weeks, '2026-08-25')).toBe('2026-09-03');
  });
});
