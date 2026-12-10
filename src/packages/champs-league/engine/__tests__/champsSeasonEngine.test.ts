/**
 * @file champsSeasonEngine.test.ts
 * @description Unit tests for the Champ's League Season Stats and Awards engine.
 */

import { describe, it, expect } from 'vitest';
import {
  calculatePPG,
  calculateWinPercentage,
  createChampsPhotoSeasonDemo,
} from '../champsSeasonEngine';

describe('champsSeasonEngine', () => {
  it('calculates PPG accurately with 2 decimal precision', () => {
    // 206 points / 24 games = 8.5833... -> 8.58
    expect(calculatePPG(206, 24)).toBe(8.58);
    // 186 points / 20 games = 9.30
    expect(calculatePPG(186, 20)).toBe(9.3);
    // 0 games edge case
    expect(calculatePPG(0, 0)).toBe(0);
  });

  it('calculates win percentage correctly', () => {
    // 18 wins / 24 games = 75.00%
    expect(calculateWinPercentage(18, 24)).toBe(75.0);
    // 16 wins / 20 games = 80.00%
    expect(calculateWinPercentage(16, 20)).toBe(80.0);
  });

  it('generates the exact real-world photo demo for season standings and awards', () => {
    const season = createChampsPhotoSeasonDemo();

    // Verify Week 9 state
    expect(season.currentWeek).toBe(9);

    // Verify 7 teams in standings (Da Pooligans #1 with 34 round points)
    expect(season.standings).toHaveLength(7);
    expect(season.standings[0].teamName).toBe('Da Pooligans');
    expect(season.standings[0].roundPoints).toBe(34);
    expect(season.standings[0].owesAmount).toBe(0);
    expect(season.standings[1].teamName).toBe('Newby');
    expect(season.standings[1].roundPoints).toBe(28);
    expect(season.standings[2].teamName).toBe('TBD');
    expect(season.standings[2].roundPoints).toBe(23);
    expect(season.standings[3].teamName).toBe('The Spank Bankers');
    expect(season.standings[3].roundPoints).toBe(18);
    expect(season.standings[4].teamName).toBe("Triple D's");
    expect(season.standings[4].roundPoints).toBe(17);
    expect(season.standings[5].teamName).toBe('Alpha Cues');
    expect(season.standings[5].roundPoints).toBe(11);
    expect(season.standings[6].teamName).toBe('Giant Legends');
    expect(season.standings[6].roundPoints).toBe(4);

    // Verify Top Shooters (Michael has 31 wins / 371 pts; Dustin has 30 wins / 377 pts)
    expect(season.topShooters[0].playerName).toBe('Michael');
    expect(season.topShooters[0].totalWins).toBe(31);
    expect(season.topShooters[0].totalPoints).toBe(371);
    expect(season.topShooters[0].winPercentage).toBe(70.45);

    expect(season.topShooters[1].playerName).toBe('Dustin');
    expect(season.topShooters[1].totalPoints).toBe(377);

    // Verify Shooter of the Week honors for Week 9
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Michael');
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Travis');
    expect(season.awards.shooterOfTheWeek.weekLabel).toBe('Week 9 - Oct. 29, 2026');
    expect(season.awards.shooterOfTheWeek.points).toBe(40);
    expect(season.awards.shooterOfTheWeek.percentage).toBe(100);

    // Verify all 7 team rosters loaded
    expect(season.teamRosters).toHaveLength(7);
    expect(season.teamRosters[0].teamName).toBe('Newby');
    expect(season.teamRosters[1].teamName).toBe("Triple D's");
    expect(season.teamRosters[2].teamName).toBe('Giant Legends');
    expect(season.teamRosters[3].teamName).toBe('TBD');
    expect(season.teamRosters[4].teamName).toBe('The Spank Bankers');
    expect(season.teamRosters[5].teamName).toBe('Da Pooligans');
    expect(season.teamRosters[6].teamName).toBe('Alpha Cues');

    // Verify Dave F. (TBD) has 3 feats (1 8OB + 2 10-0)
    expect(season.teamRosters[3].members[0].playerName).toBe('Dave F.');
    expect(season.teamRosters[3].members[0].totalFeats).toBe(3);
    expect(season.awards.featKing.playerName).toBe('Dave F.');
    expect(season.awards.featKing.totalFeats).toBe(3);

    // Verify Golden Break and Sniper awards
    expect(season.awards.goldenBreak.playerName).toBe('Dave F.');
    expect(season.awards.sniperPPG.playerName).toBe('Matt');
    expect(season.awards.sniperPPG.ppg).toBe(9.3);
    expect(season.awards.pureIronTrio.teamName).toBe('The Spank Bankers');
    expect(season.awards.pureIronTrio.players).toHaveLength(3);

    // Verify The Spank Bankers are the 3 core starters from sheet
    expect(season.teamRosters[4].members.map((m) => m.playerName)).toEqual([
      'Alex',
      'Spanky',
      'Craig',
    ]);
  });
});
