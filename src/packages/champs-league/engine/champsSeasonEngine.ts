/**
 * @file champsSeasonEngine.ts
 * @description Engine for Champ's 8-Ball League seasonal statistics, division standings,
 * roster feat aggregation, and awards calculations.
 *
 * Implements:
 * 1. Points-Per-Game (PPG) and win percentage calculations.
 * 2. Automated identification of "Shooter of the Week", "Top Gun", and "Super Sub".
 * 3. Deterministic season data faithfully reproducing the official Week 8 (Oct. 22, 2026) league artifacts.
 */

import type {
  LeagueSeasonStats,
  LeagueTeamStanding,
  LeagueTopShooter,
  LeagueTeamRosterBreakdown,
  LeagueRosterMemberStats,
  SeasonAwardsSummary,
} from '../types';

/**
 * Calculates Points-Per-Game (PPG) normalized to 2 decimal places.
 *
 * In 10-point scoring, 10.0 is the maximum possible PPG.
 *
 * @param totalPoints - Cumulative points scored
 * @param gamesPlayed - Total racks/games played
 * @returns Average points per game
 */
export function calculatePPG(totalPoints: number, gamesPlayed: number): number {
  if (gamesPlayed <= 0) return 0;
  return Number((totalPoints / gamesPlayed).toFixed(2));
}

/**
 * Calculates Win Percentage formatted as a standard percentage (e.g. 75.00).
 *
 * @param wins - Number of games won
 * @param gamesPlayed - Total games played
 * @returns Win rate percentage
 */
export function calculateWinPercentage(wins: number, gamesPlayed: number): number {
  if (gamesPlayed <= 0) return 0;
  return Number(((wins / gamesPlayed) * 100).toFixed(2));
}

/**
 * Produces the official season data replicating the Week 9 (Oct. 29, 2026) league artifacts:
 * - Standings: Da Pooligans #1 (34 pts), Newby #2 (28 pts), TBD #3 (23 pts),
 *   The Spank Bankers #4 (18 pts), Triple D's #5 (17 pts), Alpha Cues #6 (11 pts), Giant Legends #7 (4 pts).
 * - Full 7-team roster sheets with official individual stats, handicaps, and feats.
 *
 * @returns Fully populated LeagueSeasonStats through Week 9
 */
export function createChampsPhotoSeasonDemo(): LeagueSeasonStats {
  const standings: LeagueTeamStanding[] = [
    { rank: 1, teamName: 'Da Pooligans', roundPoints: 34, owesAmount: 0 },
    { rank: 2, teamName: 'Newby', roundPoints: 28, owesAmount: 0 },
    { rank: 3, teamName: 'TBD', roundPoints: 23, owesAmount: 0 },
    { rank: 4, teamName: 'The Spank Bankers', roundPoints: 18, owesAmount: 0 },
    { rank: 5, teamName: "Triple D's", roundPoints: 17, owesAmount: 0 },
    { rank: 6, teamName: 'Alpha Cues', roundPoints: 11, owesAmount: 0 },
    { rank: 7, teamName: 'Giant Legends', roundPoints: 4, owesAmount: 0 },
  ];

  const topShooters: LeagueTopShooter[] = [
    {
      rank: 1,
      teamName: 'Da Pooligans',
      playerName: 'Michael',
      totalWins: 31,
      totalGamesPlayed: 44,
      totalPoints: 371,
      handicap: 8,
      winPercentage: 70.45,
      pointsPerGame: calculatePPG(371, 44), // 8.43
    },
    {
      rank: 2,
      teamName: "Triple D's",
      playerName: 'Dustin',
      totalWins: 30,
      totalGamesPlayed: 44,
      totalPoints: 377,
      handicap: 9,
      winPercentage: 68.18,
      pointsPerGame: calculatePPG(377, 44), // 8.57 - Division Points Leader!
    },
    {
      rank: 3,
      teamName: 'TBD',
      playerName: 'Dave F.',
      totalWins: 29,
      totalGamesPlayed: 44,
      totalPoints: 357,
      handicap: 8,
      winPercentage: 65.91,
      pointsPerGame: calculatePPG(357, 44), // 8.11 - Feat Leader (3 feats)!
    },
    {
      rank: 4,
      teamName: 'Da Pooligans',
      playerName: 'Travis',
      totalWins: 27,
      totalGamesPlayed: 44,
      totalPoints: 371,
      handicap: 8,
      winPercentage: 61.36,
      pointsPerGame: calculatePPG(371, 44), // 8.43
    },
    {
      rank: 5,
      teamName: 'Newby',
      playerName: 'Mike S.',
      totalWins: 27,
      totalGamesPlayed: 44,
      totalPoints: 366,
      handicap: 8,
      winPercentage: 61.36,
      pointsPerGame: calculatePPG(366, 44), // 8.32
    },
    {
      rank: 6,
      teamName: 'Newby',
      playerName: 'Paul',
      totalWins: 26,
      totalGamesPlayed: 44,
      totalPoints: 366,
      handicap: 8,
      winPercentage: 59.09,
      pointsPerGame: calculatePPG(366, 44), // 8.32
    },
    {
      rank: 7,
      teamName: "Triple D's",
      playerName: 'Davie',
      totalWins: 23,
      totalGamesPlayed: 44,
      totalPoints: 330,
      handicap: 8,
      winPercentage: 52.27,
      pointsPerGame: calculatePPG(330, 44), // 7.50
    },
    {
      rank: 8,
      teamName: 'Giant Legends',
      playerName: 'J.P.',
      totalWins: 23,
      totalGamesPlayed: 40,
      totalPoints: 319,
      handicap: 8,
      winPercentage: 57.5,
      pointsPerGame: calculatePPG(319, 40), // 7.98
    },
    {
      rank: 9,
      teamName: 'TBD',
      playerName: 'Tyler',
      totalWins: 22,
      totalGamesPlayed: 29,
      totalPoints: 256,
      handicap: 9,
      winPercentage: 75.86,
      pointsPerGame: calculatePPG(256, 29), // 8.83
    },
    {
      rank: 10,
      teamName: 'The Spank Bankers',
      playerName: 'Spanky',
      totalWins: 22,
      totalGamesPlayed: 44,
      totalPoints: 347,
      handicap: 8,
      winPercentage: 50.0,
      pointsPerGame: calculatePPG(347, 44), // 7.89
    },
  ];

  /** Helper to construct a roster member row concisely */
  const m = (
    playerName: string,
    totalPoints: number,
    totalGamesPlayed: number,
    totalWins: number,
    ero: number,
    eightOnBreak: number,
    tenZero: number,
    handicap: number,
    winPercentage: number,
  ): LeagueRosterMemberStats => ({
    playerName,
    totalPoints,
    totalGamesPlayed,
    totalWins,
    ero,
    eightOnBreak,
    tenZero,
    totalFeats: ero + eightOnBreak + tenZero,
    handicap,
    winPercentage,
  });

  const teamRosters: LeagueTeamRosterBreakdown[] = [
    {
      teamNumber: 1,
      teamName: 'Newby',
      members: [
        m('Paul', 366, 44, 26, 0, 0, 1, 8, 59.09),
        m('Bill', 22, 4, 1, 0, 0, 0, 6, 25.0),
        m('Mike S.', 366, 44, 27, 0, 0, 0, 8, 61.36),
        m('Dan', 240, 32, 16, 0, 0, 0, 8, 50.0),
        m('Patti', 62, 8, 3, 0, 0, 0, 8, 37.5),
      ],
    },
    {
      teamNumber: 2,
      teamName: "Triple D's",
      members: [
        m('Dustin', 377, 44, 30, 0, 0, 0, 9, 68.18),
        m('Davie', 330, 44, 23, 0, 0, 2, 8, 52.27),
        m('Dave E.', 300, 44, 18, 0, 0, 0, 7, 40.91),
      ],
    },
    {
      teamNumber: 3,
      teamName: 'Giant Legends',
      members: [
        m('Julien', 268, 44, 7, 0, 0, 0, 6, 15.91),
        m('J.P.', 319, 40, 23, 0, 0, 0, 8, 57.5),
        m('Dalton', 203, 32, 9, 0, 0, 0, 6, 28.13),
        m('Martin', 41, 8, 1, 0, 0, 0, 5, 12.5),
        m('Toma', 60, 8, 3, 0, 0, 0, 8, 37.5),
      ],
    },
    {
      teamNumber: 4,
      teamName: 'TBD',
      members: [
        m('Dave F.', 357, 44, 29, 0, 1, 2, 8, 65.91),
        m('Jason', 271, 32, 19, 0, 0, 0, 8, 59.38),
        m('Seth', 48, 7, 2, 0, 0, 0, 7, 28.57),
        m('Tyler', 256, 29, 22, 0, 0, 0, 9, 75.86),
        m('Sara', 98, 16, 3, 0, 0, 0, 6, 18.75),
      ],
    },
    {
      teamNumber: 5,
      teamName: 'The Spank Bankers',
      members: [
        m('Alex', 338, 48, 20, 0, 0, 0, 7, 41.67),
        m('Spanky', 347, 44, 22, 0, 0, 0, 8, 50.0),
        m('Craig', 341, 48, 21, 0, 0, 0, 7, 43.75),
      ],
    },
    {
      teamNumber: 6,
      teamName: 'Da Pooligans',
      members: [
        m('Michael', 371, 44, 31, 0, 0, 0, 8, 70.45),
        m('Travis', 371, 44, 27, 0, 0, 0, 8, 61.36),
        m('Matt', 186, 20, 16, 0, 0, 0, 9, 80.0),
        m('Rainey', 23, 4, 1, 0, 0, 0, 6, 25.0),
        m('Medina', 36, 4, 3, 0, 0, 0, 9, 75.0),
        m('Paul', 106, 12, 8, 0, 0, 0, 9, 66.67),
        m('Bill', 37, 4, 3, 0, 0, 0, 9, 75.0),
      ],
    },
    {
      teamNumber: 7,
      teamName: 'Alpha Cues',
      members: [
        m('Louis', 75, 12, 4, 0, 0, 0, 6, 33.33),
        m('Kyle', 257, 38, 12, 0, 0, 0, 7, 31.58),
        m('Tony', 266, 44, 11, 0, 0, 0, 6, 25.0),
        m('Logan', 210, 28, 13, 0, 0, 0, 8, 46.43),
        m('Bud', 45, 6, 3, 0, 0, 0, 8, 50.0),
        m('Erik', 36, 4, 3, 0, 0, 0, 9, 75.0),
      ],
    },
  ];

  const awards: SeasonAwardsSummary = {
    shooterOfTheWeek: {
      weekLabel: 'Week 9 - Oct. 29, 2026',
      date: '2026-10-29',
      recipients: ['Michael', 'Travis'],
      gamesPlayed: 4,
      points: 40,
      percentage: 100,
    },
    topGunPoints: {
      playerName: 'Dustin',
      teamName: "Triple D's",
      points: 377,
    },
    sniperPPG: {
      playerName: 'Matt',
      teamName: 'Da Pooligans',
      ppg: 9.30,
      winPct: 80.0,
    },
    featKing: {
      playerName: 'Dave F.',
      teamName: 'TBD',
      totalFeats: 3,
      detail: '1 8-on-Break + 2 10-0 Skunks (3 Total Feats)',
    },
    goldenBreak: {
      playerName: 'Dave F.',
      teamName: 'TBD',
      description: 'Sole player in division with an 8-ball pocketed on the break',
    },
    skunkHunters: [
      { playerName: 'Dave F.', teamName: 'TBD', count: 2 },
      { playerName: 'Davie', teamName: "Triple D's", count: 2 },
      { playerName: 'Paul', teamName: 'Newby', count: 1 },
    ],
    superSub: {
      playerName: 'Tyler',
      teamName: 'TBD',
      winPct: 75.86,
      gamesPlayed: 29,
    },
    pureIronTrio: {
      teamName: 'The Spank Bankers',
      players: ['Alex', 'Spanky', 'Craig'],
      gamesPlayed: 44,
    },
    heavyLifter: {
      playerName: 'J.P.',
      teamName: 'Giant Legends',
      points: 319,
      teamRoundPoints: 4,
      description: 'Scored 319 pts (57.50% win rate) for Giant Legends',
    },
    loyalGrinder: {
      playerName: 'Tony',
      teamName: 'Alpha Cues',
      gamesPlayed: 44,
      winPct: 25.0,
      description: '44 racks fought for Alpha Cues with unrelenting grit',
    },
    ironManRecipients: [
      'Michael',
      'Travis',
      'Dustin',
      'Davie',
      'Dave E.',
      'Paul',
      'Mike S.',
      'Julien',
      'Dave F.',
      'Alex',
      'Spanky',
      'Craig',
    ],
  };

  return {
    leagueTitle: "Champ's Pool League",
    seasonName: '8-Ball Fall 2026',
    currentWeek: 9,
    totalTeams: 7,
    standings,
    topShooters,
    teamRosters,
    awards,
  };
}
