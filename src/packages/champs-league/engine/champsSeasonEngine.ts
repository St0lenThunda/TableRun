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
      totalWins: 24,
      totalGamesPlayed: 32,
      totalPoints: 274,
      handicap: 9,
      winPercentage: 75.0,
      pointsPerGame: calculatePPG(274, 32), // 8.56
    },
    {
      rank: 2,
      teamName: 'Da Pooligans',
      playerName: 'Travis',
      totalWins: 22,
      totalGamesPlayed: 32,
      totalPoints: 276,
      handicap: 9,
      winPercentage: 68.75,
      pointsPerGame: calculatePPG(276, 32), // 8.63 - Division Points Leader!
    },
    {
      rank: 3,
      teamName: 'TBD',
      playerName: 'Dave F.',
      totalWins: 21,
      totalGamesPlayed: 32,
      totalPoints: 254,
      handicap: 8,
      winPercentage: 65.63,
      pointsPerGame: calculatePPG(254, 32), // 7.94 - Feat Leader (3 feats)!
    },
    {
      rank: 4,
      teamName: 'Newby',
      playerName: 'Mike S.',
      totalWins: 20,
      totalGamesPlayed: 32,
      totalPoints: 264,
      handicap: 8,
      winPercentage: 62.5,
      pointsPerGame: calculatePPG(264, 32), // 8.25
    },
    {
      rank: 5,
      teamName: 'Newby',
      playerName: 'Paul',
      totalWins: 19,
      totalGamesPlayed: 32,
      totalPoints: 267,
      handicap: 8,
      winPercentage: 59.38,
      pointsPerGame: calculatePPG(267, 32), // 8.34
    },
    {
      rank: 6,
      teamName: "Triple D's",
      playerName: 'Dustin',
      totalWins: 18,
      totalGamesPlayed: 28,
      totalPoints: 235,
      handicap: 8,
      winPercentage: 64.29,
      pointsPerGame: calculatePPG(235, 28), // 8.39
    },
    {
      rank: 7,
      teamName: 'Giant Legends',
      playerName: 'J.P.',
      totalWins: 16,
      totalGamesPlayed: 28,
      totalPoints: 223,
      handicap: 8,
      winPercentage: 57.14,
      pointsPerGame: calculatePPG(223, 28), // 7.96
    },
    {
      rank: 8,
      teamName: 'Da Pooligans',
      playerName: 'Matt',
      totalWins: 16,
      totalGamesPlayed: 20,
      totalPoints: 186,
      handicap: 9,
      winPercentage: 80.0,
      pointsPerGame: calculatePPG(186, 20), // 9.30 - Highest PPG in division!
    },
    {
      rank: 9,
      teamName: 'The Spank Bankers',
      playerName: 'Craig',
      totalWins: 16,
      totalGamesPlayed: 32,
      totalPoints: 231,
      handicap: 7,
      winPercentage: 50.0,
      pointsPerGame: calculatePPG(231, 32), // 7.22
    },
    {
      rank: 10,
      teamName: 'The Spank Bankers',
      playerName: 'Spanky',
      totalWins: 15,
      totalGamesPlayed: 32,
      totalPoints: 244,
      handicap: 8,
      winPercentage: 46.88,
      pointsPerGame: calculatePPG(244, 32), // 7.63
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
        m('Paul', 267, 32, 19, 0, 0, 1, 8, 59.38),
        m('Bill', 22, 4, 1, 0, 0, 0, 6, 25.0),
        m('Mike S.', 264, 32, 20, 0, 0, 0, 8, 62.5),
        m('Dan', 187, 24, 13, 0, 0, 0, 8, 54.17),
        m('Patti', 33, 4, 2, 0, 0, 0, 8, 50.0),
      ],
    },
    {
      teamNumber: 2,
      teamName: "Triple D's",
      members: [
        m('Dustin', 235, 28, 18, 0, 0, 0, 8, 64.29),
        m('Davie', 202, 28, 12, 0, 0, 1, 7, 42.86),
        m('Dave E.', 209, 28, 14, 0, 0, 0, 7, 50.0),
      ],
    },
    {
      teamNumber: 3,
      teamName: 'Giant Legends',
      members: [
        m('Julien', 191, 32, 5, 0, 0, 0, 6, 15.63),
        m('J.P.', 223, 28, 16, 0, 0, 0, 8, 57.14),
        m('Dalton', 112, 20, 4, 0, 0, 0, 6, 20.0),
        m('Martin', 41, 8, 1, 0, 0, 0, 5, 12.5),
        m('Toma', 60, 8, 3, 0, 0, 0, 8, 37.5),
      ],
    },
    {
      teamNumber: 4,
      teamName: 'TBD',
      members: [
        m('Dave F.', 254, 32, 21, 0, 1, 2, 8, 65.63),
        m('Jason', 201, 24, 14, 0, 0, 0, 8, 58.33),
        m('Seth', 48, 7, 2, 0, 0, 0, 7, 28.57),
        m('Tyler', 151, 17, 14, 0, 0, 0, 9, 82.35),
        m('Sara', 98, 16, 3, 0, 0, 0, 6, 18.75),
      ],
    },
    {
      teamNumber: 5,
      teamName: 'The Spank Bankers',
      members: [
        m('Alex', 216, 32, 12, 0, 0, 0, 7, 37.5),
        m('Spanky', 244, 32, 15, 0, 0, 0, 8, 46.88),
        m('Craig', 231, 32, 16, 0, 0, 0, 7, 50.0),
      ],
    },
    {
      teamNumber: 6,
      teamName: 'Da Pooligans',
      members: [
        m('Michael', 274, 32, 24, 0, 0, 0, 9, 75.0),
        m('Travis', 276, 32, 22, 0, 0, 0, 9, 68.75),
        m('Matt', 186, 20, 16, 0, 0, 0, 9, 80.0),
        m('Rainey', 23, 4, 1, 0, 0, 0, 6, 25.0),
        m('Medina', 36, 4, 3, 0, 0, 0, 9, 75.0),
        m('Paul', 37, 4, 3, 0, 0, 0, 9, 75.0),
      ],
    },
    {
      teamNumber: 7,
      teamName: 'Alpha Cues',
      members: [
        m('Louis', 75, 12, 4, 0, 0, 0, 6, 33.33),
        m('Kyle', 146, 22, 6, 0, 0, 0, 7, 27.27),
        m('Tony', 167, 28, 7, 0, 0, 0, 6, 25.0),
        m('Logan', 116, 16, 7, 0, 0, 0, 7, 43.75),
        m('Bud', 45, 6, 3, 0, 0, 0, 8, 50.0),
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
      playerName: 'Travis',
      teamName: 'Da Pooligans',
      points: 276,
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
      { playerName: 'Paul', teamName: 'Newby', count: 1 },
      { playerName: 'Davie', teamName: "Triple D's", count: 1 },
    ],
    superSub: {
      playerName: 'Tyler',
      teamName: 'TBD',
      winPct: 82.35,
      gamesPlayed: 17,
    },
    pureIronTrio: {
      teamName: 'The Spank Bankers',
      players: ['Alex', 'Spanky', 'Craig'],
      gamesPlayed: 32,
    },
    heavyLifter: {
      playerName: 'J.P.',
      teamName: 'Giant Legends',
      points: 223,
      teamRoundPoints: 4,
      description: 'Scored 223 pts (57.14% win rate) carrying a team with only 4 round points',
    },
    loyalGrinder: {
      playerName: 'Tony',
      teamName: 'Alpha Cues',
      gamesPlayed: 28,
      winPct: 25.0,
      description: '28 racks fought for Alpha Cues with unrelenting grit',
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
