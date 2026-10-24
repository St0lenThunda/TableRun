import { describe, it, expect } from 'vitest';
import {
  getChampsSeasonSchedule,
  getTeamFixtures,
  rebalanceScheduleTables,
  reassignFixtureTable,
  auditWeekTableConflicts,
} from '../champsScheduleEngine';

describe('champsScheduleEngine — Adjustable Table Matrix & BYE Rules', () => {
  it('ensures teams on BYE do NOT get assigned a table (tableNumber is null)', () => {
    const schedule = getChampsSeasonSchedule();
    for (const week of schedule.weeks) {
      const byeFixtures = week.fixtures.filter((f) => f.isBye);
      expect(byeFixtures.length).toBe(1);
      expect(byeFixtures[0].tableNumber).toBeNull();
      expect(byeFixtures[0].awayTeamNumber).toBeNull();
      expect(byeFixtures[0].awayTeamName).toBe('BYE');
    }
  });

  it('allocates exactly 3 active table matches per week in a 7-team division', () => {
    const schedule = getChampsSeasonSchedule();
    for (const week of schedule.weeks) {
      const activeMatches = week.fixtures.filter((f) => !f.isBye);
      expect(activeMatches.length).toBe(3);
      for (const m of activeMatches) {
        expect(m.tableNumber).toBeGreaterThanOrEqual(1);
        expect(m.tableNumber).toBeLessThanOrEqual(4);
      }
    }
  });

  it('rebalances schedule to a 3-table venue by packing matches onto tables 1, 2, and 3', () => {
    const schedule = getChampsSeasonSchedule();
    rebalanceScheduleTables(schedule, 3);
    expect(schedule.venueTableCount).toBe(3);

    for (const week of schedule.weeks) {
      const activeMatches = week.fixtures.filter((f) => !f.isBye);
      const tables = activeMatches.map((m) => m.tableNumber).sort();
      expect(tables).toEqual([1, 2, 3]);

      // BYE still has no table!
      const byeFixture = week.fixtures.find((f) => f.isBye);
      expect(byeFixture?.tableNumber).toBeNull();
    }
  });

  it('allows dynamic match reassignment to another table (e.g. Table 5)', () => {
    const schedule = getChampsSeasonSchedule();
    const targetFixture = schedule.weeks[0].fixtures.find((f) => !f.isBye)!;
    const initialId = targetFixture.id;

    const success = reassignFixtureTable(schedule, initialId, 5);
    expect(success).toBe(true);

    const updated = schedule.weeks[0].fixtures.find((f) => f.tableNumber === 5);
    expect(updated).toBeDefined();
    expect(updated?.tableNumber).toBe(5);
  });

  it('detects table conflicts when two matches are assigned to the same table', () => {
    const schedule = getChampsSeasonSchedule();
    const week = schedule.weeks[0];

    // Initially no conflicts
    expect(auditWeekTableConflicts(week)).toEqual([]);

    // Force conflict: set second match also to Table 1
    week.fixtures[1].tableNumber = 1;
    expect(auditWeekTableConflicts(week)).toEqual([1]);
  });

  it('correctly reports BYE week in team queries without table numbers', () => {
    // Team 7 Alpha Cues has BYE in Week 1
    const fixtures = getTeamFixtures(7);
    expect(fixtures[0].weekNumber).toBe(1);
    expect(fixtures[0].role).toBe('bye');
    expect(fixtures[0].tableNumber).toBeNull();
    expect(fixtures[0].opponentName).toBe('BYE WEEK');
  });
});
