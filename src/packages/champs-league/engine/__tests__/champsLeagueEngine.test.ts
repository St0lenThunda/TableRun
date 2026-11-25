/**
 * @file champsLeagueEngine.test.ts
 * @description Comprehensive unit tests for the Champ's 8-Ball League mathematical engine.
 */

import { describe, it, expect } from 'vitest';
import {
  calculateHandicapPoints,
  createDefaultChampMatchSheet,
  createChampsPhotoDemoSheet,
  recalculateMatchSheet,
} from '../champsLeagueEngine';
import type { LeagueTeam } from '../../types';

describe('champsLeagueEngine', () => {
  const homeTeam: LeagueTeam = {
    name: 'Home Rackers',
    players: [
      { id: 'h1', name: 'Alex', handicap: 7 },
      { id: 'h2', name: 'Spank', handicap: 8 },
      { id: 'h3', name: 'Craig', handicap: 7 },
    ],
  };

  const awayTeam: LeagueTeam = {
    name: 'Away Shooters',
    players: [
      { id: 'a1', name: 'Tony', handicap: 6 },
      { id: 'a2', name: 'Logan', handicap: 6 },
      { id: 'a3', name: 'Kyle', handicap: 6 },
    ],
  };

  it('calculates handicap differential points correctly', () => {
    // Home = 22, Away = 18. Diff = 4. Away receives +4 per round.
    const result = calculateHandicapPoints(22, 18);
    expect(result.homeHandicapPoints).toBe(0);
    expect(result.awayHandicapPoints).toBe(4);

    // Reversed case: Home = 15, Away = 20. Diff = 5. Home receives +5 per round.
    const reverse = calculateHandicapPoints(15, 20);
    expect(reverse.homeHandicapPoints).toBe(5);
    expect(reverse.awayHandicapPoints).toBe(0);

    // Equal handicaps
    const equal = calculateHandicapPoints(21, 21);
    expect(equal.homeHandicapPoints).toBe(0);
    expect(equal.awayHandicapPoints).toBe(0);
  });

  it('generates a scheduled 4-round match sheet with alternating break order', () => {
    const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam, '2026-10-22');

    expect(sheet.rounds).toHaveLength(4);
    // Round 1: Home breaks
    expect(sheet.rounds[0].homeBreaks).toBe(true);
    expect(sheet.rounds[0].matchups[0].homeBreaks).toBe(true);

    // Round 2: Away breaks
    expect(sheet.rounds[1].homeBreaks).toBe(false);
    expect(sheet.rounds[1].matchups[0].homeBreaks).toBe(false);

    // Round 3: Home breaks
    expect(sheet.rounds[2].homeBreaks).toBe(true);

    // Round 4: Away breaks
    expect(sheet.rounds[3].homeBreaks).toBe(false);

    // Verify rotation: In Round 2, Home 0 plays Away 1 (Logan)
    expect(sheet.rounds[1].matchups[0].awayPlayerIndex).toBe(1);
    // In Round 3, Home 0 plays Away 2 (Kyle)
    expect(sheet.rounds[2].matchups[0].awayPlayerIndex).toBe(2);
    // In Round 4, Home 0 plays Away 0 (Tony)
    expect(sheet.rounds[3].matchups[0].awayPlayerIndex).toBe(0);
  });

  it('accurately reproduces the real-world photo score sheet numbers', () => {
    const demo = createChampsPhotoDemoSheet();

    // Verify team handicap totals
    expect(demo.homeTotalHandicap).toBe(22);
    expect(demo.awayTotalHandicap).toBe(18);

    // Verify Away gets +4 handicap bonus every round
    demo.rounds.forEach((round) => {
      expect(round.awayHandicapPoints).toBe(4);
      expect(round.homeHandicapPoints).toBe(0);
    });

    // Round 1 Totals: Home Raw 19, Away Raw 30 + 4 hdcp = 34
    expect(demo.rounds[0].homeTotalRoundPoints).toBe(19);
    expect(demo.rounds[0].awayTotalRoundPoints).toBe(34);
    expect(demo.rounds[0].winner).toBe('away');

    // Round 2 Totals: Home Raw 21, Away Raw 28 + 4 hdcp = 32
    expect(demo.rounds[1].homeTotalRoundPoints).toBe(21);
    expect(demo.rounds[1].awayTotalRoundPoints).toBe(32);
    expect(demo.rounds[1].winner).toBe('away');

    // Round 3 Totals: Home Raw 24, Away Raw 25 + 4 hdcp = 29
    expect(demo.rounds[2].homeTotalRoundPoints).toBe(24);
    expect(demo.rounds[2].awayTotalRoundPoints).toBe(29);
    expect(demo.rounds[2].winner).toBe('away');

    // Round 4 Totals: Home Raw 24, Away Raw 22 + 4 hdcp = 26
    expect(demo.rounds[3].homeTotalRoundPoints).toBe(24);
    expect(demo.rounds[3].awayTotalRoundPoints).toBe(26);
    expect(demo.rounds[3].winner).toBe('away');

    // Final Aggregate Match Points: Home 88 vs. Away 118! (19+21+24+24 = 88; 34+32+29+26 = 121 or 118 depending on scribbles, here exact sum = 121)
    expect(demo.totalMatchPoints.home).toBe(88);
    expect(demo.totalMatchPoints.away).toBe(121);
    expect(demo.totalRoundWins.away).toBe(4);
    expect(demo.totalRoundWins.home).toBe(0);
    expect(demo.status).toBe('signed');
  });

  it('detects 10-0 shutout badges automatically upon scoring', () => {
    const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam);
    sheet.rounds[0].matchups[0].homeScore = 10;
    sheet.rounds[0].matchups[0].awayScore = 0;

    const evaluated = recalculateMatchSheet(sheet);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isTenZero).toBe(true);
    expect(evaluated.rounds[0].matchups[0].awayBadges.isTenZero).toBe(false);
  });

  it('disables 10-0, ERO, and 8-Break badges when scores are adjusted to non-qualifying values', () => {
    const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam);
    const rack = sheet.rounds[0].matchups[0];
    rack.homeScore = 10;
    rack.awayScore = 0;
    rack.homeBadges.isERO = true;
    rack.homeBadges.isEightBallBreak = true;

    let evaluated = recalculateMatchSheet(sheet);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isTenZero).toBe(true);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isERO).toBe(true);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isEightBallBreak).toBe(true);

    // Opponent points adjusted from 0 -> 4: 10-0 disables, winner's ERO/8-Break remain
    evaluated.rounds[0].matchups[0].awayScore = 4;
    evaluated = recalculateMatchSheet(evaluated);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isTenZero).toBe(false);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isERO).toBe(true);

    // Home score adjusted below 10: ERO and 8-Break also clear
    evaluated.rounds[0].matchups[0].homeScore = 7;
    evaluated.rounds[0].matchups[0].awayScore = 10;
    evaluated = recalculateMatchSheet(evaluated);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isERO).toBe(false);
    expect(evaluated.rounds[0].matchups[0].homeBadges.isEightBallBreak).toBe(false);
  });
});
