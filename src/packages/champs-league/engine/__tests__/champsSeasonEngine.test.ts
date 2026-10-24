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

    // Verify 7 teams in standings
    expect(season.standings).toHaveLength(7);
    expect(season.standings[0].teamName).toBe('Da Pooligans');
    expect(season.standings[0].roundPoints).toBe(25);
    expect(season.standings[0].owesAmount).toBe(0);

    // Verify Top Shooters
    expect(season.topShooters[0].playerName).toBe('Michael');
    expect(season.topShooters[0].totalWins).toBe(18);
    expect(season.topShooters[0].totalPoints).toBe(206);
    expect(season.topShooters[0].winPercentage).toBe(75.0);

    // Verify Matt is highest PPG
    expect(season.topShooters[1].playerName).toBe('Matt');
    expect(season.topShooters[1].pointsPerGame).toBe(9.3);

    // Verify Shooter of the Week honors from Image 1
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Dustin');
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Michael');
    expect(season.awards.shooterOfTheWeek.points).toBe(40);
    expect(season.awards.shooterOfTheWeek.percentage).toBe(100);

    // Verify all 7 team rosters loaded
    expect(season.teamRosters).toHaveLength(7);
    expect(season.teamRosters[3].teamName).toBe('TBD');
    expect(season.teamRosters[4].teamName).toBe('The Spank Bankers');
    expect(season.teamRosters[5].teamName).toBe('Da Pooligans');
    expect(season.teamRosters[6].teamName).toBe('Alpha Cues');

    // Verify Dave F. (TBD) has 2 feats (1 8OB + 1 10-0)
    expect(season.teamRosters[3].members[0].playerName).toBe('Dave F.');
    expect(season.teamRosters[3].members[0].totalFeats).toBe(2);
    expect(season.awards.featKing.playerName).toBe('Dave F.');
    expect(season.awards.featKing.totalFeats).toBe(2);

    // Verify Golden Break and Sniper awards
    expect(season.awards.goldenBreak.playerName).toBe('Dave F.');
    expect(season.awards.sniperPPG.playerName).toBe('Matt');
    expect(season.awards.sniperPPG.ppg).toBe(9.3);
    expect(season.awards.pureIronTrio.teamName).toBe('The Spank Bankers');
    expect(season.awards.pureIronTrio.players).toHaveLength(3);

    // Verify The Spank Bankers are the 3 core starters from first sheet
    expect(season.teamRosters[4].members.map((m) => m.playerName)).toEqual([
      'Alex',
      'Spanky',
      'Craig',
    ]);
  });
});
