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

    // Verify Week 8 state
    expect(season.currentWeek).toBe(8);

    // Verify 7 teams in standings (Da Pooligans #1 with 29 round points)
    expect(season.standings).toHaveLength(7);
    expect(season.standings[0].teamName).toBe('Da Pooligans');
    expect(season.standings[0].roundPoints).toBe(29);
    expect(season.standings[0].owesAmount).toBe(0);
    expect(season.standings[1].teamName).toBe('Newby');
    expect(season.standings[1].roundPoints).toBe(24);
    expect(season.standings[2].teamName).toBe('TBD');
    expect(season.standings[2].roundPoints).toBe(20);

    // Verify Top Shooters (Michael has 20 wins; Travis has 236 points)
    expect(season.topShooters[0].playerName).toBe('Michael');
    expect(season.topShooters[0].totalWins).toBe(20);
    expect(season.topShooters[0].totalPoints).toBe(234);
    expect(season.topShooters[0].winPercentage).toBe(71.43);

    expect(season.topShooters[1].playerName).toBe('Travis');
    expect(season.topShooters[1].totalPoints).toBe(236);

    // Verify Shooter of the Week honors for Week 8 (Tyler & Dave from Image 3)
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Tyler');
    expect(season.awards.shooterOfTheWeek.recipients).toContain('Dave');
    expect(season.awards.shooterOfTheWeek.weekLabel).toBe('Week 8 - Oct. 22, 2026');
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
