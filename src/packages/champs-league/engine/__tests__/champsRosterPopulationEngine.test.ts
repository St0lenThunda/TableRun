/**
 * @file champsRosterPopulationEngine.test.ts
 * @description Unit tests for automatic league roster and handicap population.
 */

import { describe, it, expect } from 'vitest';
import {
  findTeamRoster,
  buildStartingTeam,
  autoPopulateMatchSheet,
  getLeagueTeamRosters,
} from '../champsRosterPopulationEngine';

describe('champsRosterPopulationEngine — Auto-Populate Teams & Handicaps', () => {
  it('retrieves official team rosters from seasonal stats', () => {
    const rosters = getLeagueTeamRosters();
    expect(rosters).toHaveLength(7);

    const pooligans = findTeamRoster('Da Pooligans');
    expect(pooligans).toBeDefined();
    expect(pooligans?.teamNumber).toBe(6);
    expect(pooligans?.members.length).toBeGreaterThanOrEqual(3);
  });

  it('builds a starting 3-player team with official player handicaps', () => {
    const pooligans = findTeamRoster('Da Pooligans')!;
    const team = buildStartingTeam(pooligans);

    expect(team.name).toBe('Da Pooligans');
    expect(team.players).toHaveLength(3);
    expect(team.players[0].name).toBe('Michael');
    expect(team.players[0].handicap).toBe(8);
    expect(team.players[1].name).toBe('Travis');
    expect(team.players[1].handicap).toBe(8);
    expect(team.players[2].name).toBe('Matt');
    expect(team.players[2].handicap).toBe(9);
  });

  it('automatically populates a complete official scoresheet with correct teams, handicaps, and round bonuses', () => {
    // Da Pooligans (Handicap: 8 + 8 + 9 = 25) vs Alpha Cues (Handicap: 6 + 7 + 6 = 19)
    // Difference is 6 -> Alpha Cues receives +6 per round!
    const sheet = autoPopulateMatchSheet('Da Pooligans', 'Alpha Cues', '2026-10-27');

    expect(sheet.homeTeam.name).toBe('Da Pooligans');
    expect(sheet.awayTeam.name).toBe('Alpha Cues');
    expect(sheet.homeTotalHandicap).toBe(25);
    expect(sheet.awayTotalHandicap).toBe(19);

    // Each round gives Away +6 handicap points
    sheet.rounds.forEach((round) => {
      expect(round.awayHandicapPoints).toBe(6);
      expect(round.homeHandicapPoints).toBe(0);
    });

    // Both captains start unclaimed
    expect(sheet.homeCaptain).toBeNull();
    expect(sheet.awayCaptain).toBeNull();
  });
});
