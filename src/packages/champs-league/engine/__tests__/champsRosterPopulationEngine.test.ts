/**
 * @file champsRosterPopulationEngine.test.ts
 * @description Unit tests for automatic league roster and handicap population.
 */

import { describe, it, expect, afterEach } from 'vitest';
import {
  findTeamRoster,
  buildStartingTeam,
  autoPopulateMatchSheet,
  getLeagueTeamRosters,
  getDivisionSubPool,
  getTeamRosterSelectionPool,
  resolveScheduledMatchupForTeam,
  setPlayerRosterStatus,
  resetPlayerRosterStatuses,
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

  afterEach(() => {
    resetPlayerRosterStatuses();
  });

  it('resolves schedule spelling drift ("Newby\'s", "Triple Ds", "Giants Legends") and loads Week 11 Newby\'s core roster instead of Player 1-3', () => {
    expect(findTeamRoster("Newby's")?.teamName).toBe('Newby');
    expect(findTeamRoster('Triple Ds')?.teamName).toBe("Triple D's");
    expect(findTeamRoster('Giants Legends')?.teamName).toBe('Giant Legends');

    const w11 = resolveScheduledMatchupForTeam("Newby's", '2026-11-12');
    expect(w11.weekNumber).toBe(11);
    expect(w11.date).toBe('2026-11-12');

    const sheet = autoPopulateMatchSheet(w11.homeTeamName, w11.awayTeamName, w11.date);
    expect(sheet.fixtureId).toBe('W11-T1');
    expect(sheet.homeTeam.name).toBe('Newby');
    expect(sheet.homeTeam.players.map((p) => p.name)).toEqual(['Paul', 'Mike S.', 'Dan']);
    expect(sheet.awayTeam.name).toBe('Alpha Cues');
    expect(sheet.awayTeam.players.map((p) => p.name)).toEqual(['Louis', 'Kyle', 'Tony']);
  });

  it('starts selection pool on core Roster players and toggles players across roster / bench / sub statuses', () => {
    const initialPool = getTeamRosterSelectionPool("Newby's");
    expect(initialPool.rosterOnly.map((p) => p.name)).toEqual(['Paul', 'Mike S.', 'Dan', 'Patti']);
    expect(initialPool.subs.some((p) => p.name === 'Bill')).toBe(true);

    // Promote Bill from Sub -> Roster, and move Dan from Roster -> Bench, Paul -> Sub
    setPlayerRosterStatus("Newby's", 'Bill', 'roster');
    setPlayerRosterStatus("Newby's", 'Dan', 'bench');
    setPlayerRosterStatus("Newby's", 'Paul', 'sub');

    const updatedPool = getTeamRosterSelectionPool("Newby's");
    expect(updatedPool.rosterOnly.find((p) => p.name === 'Bill')?.roleLabel).toBe('Starter');
    expect(updatedPool.rosterOnly.find((p) => p.name === 'Dan')?.roleLabel).toBe('Reserve');
    expect(updatedPool.subs.find((p) => p.name === 'Paul')?.isSub).toBe(true);
  });
});
