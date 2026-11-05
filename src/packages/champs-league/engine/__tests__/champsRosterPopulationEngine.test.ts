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
  getDivisionSubPool,
  getTeamRosterSelectionPool,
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
    expect(team.players[0].handicap).toBe(9);
    expect(team.players[1].name).toBe('Travis');
    expect(team.players[1].handicap).toBe(9);
    expect(team.players[2].name).toBe('Matt');
    expect(team.players[2].handicap).toBe(9);
  });

  it('automatically populates a complete official scoresheet with correct teams, handicaps, and round bonuses', () => {
    // Da Pooligans (Handicap: 9 + 9 + 9 = 27) vs Alpha Cues (Handicap: 6 + 7 + 6 = 19)
    // Difference is 8 -> Alpha Cues receives +8 per round!
    const sheet = autoPopulateMatchSheet('Da Pooligans', 'Alpha Cues', '2026-10-27');

    expect(sheet.homeTeam.name).toBe('Da Pooligans');
    expect(sheet.awayTeam.name).toBe('Alpha Cues');
    expect(sheet.homeTotalHandicap).toBe(27);
    expect(sheet.awayTotalHandicap).toBe(19);

    // Each round gives Away +8 handicap points
    sheet.rounds.forEach((round) => {
      expect(round.awayHandicapPoints).toBe(8);
      expect(round.homeHandicapPoints).toBe(0);
    });

    // Both captains start unclaimed
    expect(sheet.homeCaptain).toBeNull();
    expect(sheet.awayCaptain).toBeNull();
  });

  it('retrieves all team members and substitutes when picking a team', () => {
    // Team 1: Newby has 5 members on official roster (Paul, Bill, Mike S., Dan, Patti)
    const newbyPool = getTeamRosterSelectionPool(1);
    expect(newbyPool.teamName).toBe('Newby');
    expect(newbyPool.members).toHaveLength(5);

    const memberNames = newbyPool.members.map((m) => m.name);
    expect(memberNames).toContain('Paul');
    expect(memberNames).toContain('Bill');
    expect(memberNames).toContain('Mike S.');
    expect(memberNames).toContain('Dan');
    expect(memberNames).toContain('Patti');

    // Substitutes list contains division fill-in shooters
    expect(newbyPool.subs.length).toBeGreaterThanOrEqual(2);
    const subNames = newbyPool.subs.map((s) => s.name);
    expect(subNames).toContain('Martin');
    expect(subNames).toContain('Rainey');

    // All selectable contains combined de-duplicated list
    expect(newbyPool.allSelectable.length).toBeGreaterThanOrEqual(5);
  });

  it('retrieves division-wide sub pool with accurate handicap ratings', () => {
    const subPool = getDivisionSubPool();
    expect(subPool.length).toBeGreaterThanOrEqual(10);

    const martin = subPool.find((s) => s.name === 'Martin');
    expect(martin).toBeDefined();
    expect(martin?.handicap).toBe(5);
    expect(martin?.isSub).toBe(true);

    const medina = subPool.find((s) => s.name === 'Medina');
    expect(medina).toBeDefined();
    expect(medina?.handicap).toBe(9);
  });

  it('allows starting a match sheet with custom selected members and substitutes', () => {
    // Newby playing with Dan (8), Patti (8, sub), and Paul (8)
    const customHome = [
      { id: '1-dan', name: 'Dan', handicap: 8 },
      { id: '1-patti', name: 'Patti', handicap: 8, isSub: true },
      { id: '1-paul', name: 'Paul', handicap: 8 },
    ] as const;

    const sheet = autoPopulateMatchSheet('Newby', 'Triple D\'s', '2026-10-27', customHome as any);

    expect(sheet.homeTeam.name).toBe('Newby');
    expect(sheet.homeTeam.players[0].name).toBe('Dan');
    expect(sheet.homeTeam.players[1].name).toBe('Patti');
    expect(sheet.homeTeam.players[1].isSub).toBe(true);
    expect(sheet.homeTeam.players[2].name).toBe('Paul');
    expect(sheet.homeTotalHandicap).toBe(24);
  });
});
