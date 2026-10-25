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
 * Produces the official season data replicating the Week 8 (Oct. 22, 2026) league artifacts:
 * - Certificate: "Shooter of the Week" (Tyler & Dave, Week 8, 4 GP, 40 Pts, 100%).
 * - Standings: Da Pooligans #1 (29 pts), Newby #2 (24 pts), TBD #3 (20 pts), Triple D's #4 (17 pts),
 *   The Spank Bankers #5 (16 pts), Alpha Cues #6 (11 pts), Giant Legends #7 (3 pts).
 * - Full 7-team roster sheets with official individual stats, handicaps, and feats.
 *
 * @returns Fully populated LeagueSeasonStats through Week 8
 */
export function createChampsPhotoSeasonDemo(): LeagueSeasonStats {
  const standings: LeagueTeamStanding[] = [
    { rank: 1, teamName: 'Da Pooligans', roundPoints: 29, owesAmount: 0 },
    { rank: 2, teamName: 'Newby', roundPoints: 24, owesAmount: 0 },
    { rank: 3, teamName: 'TBD', roundPoints: 20, owesAmount: 0 },
    { rank: 4, teamName: "Triple D's", roundPoints: 17, owesAmount: 0 },
    { rank: 5, teamName: 'The Spank Bankers', roundPoints: 16, owesAmount: 0 },
    { rank: 6, teamName: 'Alpha Cues', roundPoints: 11, owesAmount: 0 },
    { rank: 7, teamName: 'Giant Legends', roundPoints: 3, owesAmount: 0 },
  ];

  const topShooters: LeagueTopShooter[] = [
    {
      rank: 1,
      teamName: 'Da Pooligans',
      playerName: 'Michael',
      totalWins: 20,
      totalGamesPlayed: 28,
      totalPoints: 234,
      handicap: 8,
      winPercentage: 71.43,
      pointsPerGame: calculatePPG(234, 28), // 8.36
    },
    {
      rank: 2,
      teamName: 'Da Pooligans',
      playerName: 'Travis',
      totalWins: 18,
      totalGamesPlayed: 28,
      totalPoints: 236,
      handicap: 8,
      winPercentage: 64.29,
      pointsPerGame: calculatePPG(236, 28), // 8.43 - Division Points Leader!
    },
    {
      rank: 3,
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
      rank: 4,
      teamName: 'TBD',
      playerName: 'Dave F.',
      totalWins: 18,
      totalGamesPlayed: 28,
      totalPoints: 220,
      handicap: 8,
      winPercentage: 64.29,
      pointsPerGame: calculatePPG(220, 28), // 7.86 - Feat Leader (3 feats)!
    },
    {
      rank: 5,
      teamName: 'Newby',
      playerName: 'Paul',
      totalWins: 17,
      totalGamesPlayed: 28,
      totalPoints: 233,
      handicap: 8,
      winPercentage: 60.71,
      pointsPerGame: calculatePPG(233, 28), // 8.32
    },
    {
      rank: 6,
      teamName: 'Newby',
      playerName: 'Mike S.',
      totalWins: 17,
      totalGamesPlayed: 28,
      totalPoints: 228,
      handicap: 8,
      winPercentage: 60.71,
      pointsPerGame: calculatePPG(228, 28), // 8.14
    },
    {
      rank: 7,
      teamName: 'Da Pooligans',
      playerName: 'Matt',
      totalWins: 16,
      totalGamesPlayed: 20,
      totalPoints: 186,
      handicap: 9,
      winPercentage: 80.0,
      pointsPerGame: calculatePPG(186, 20), // 9.30 - Highest PPG in league!
    },
    {
      rank: 8,
      teamName: 'TBD',
      playerName: 'Jason',
      totalWins: 14,
      totalGamesPlayed: 24,
      totalPoints: 201,
      handicap: 8,
      winPercentage: 58.33,
      pointsPerGame: calculatePPG(201, 24), // 8.38
    },
    {
      rank: 9,
      teamName: 'Giant Legends',
      playerName: 'J.P.',
      totalWins: 14,
      totalGamesPlayed: 24,
      totalPoints: 194,
      handicap: 8,
      winPercentage: 58.33,
      pointsPerGame: calculatePPG(194, 24), // 8.08
    },
    {
      rank: 10,
      teamName: "Triple D's",
      playerName: 'Dave E.',
      totalWins: 14,
      totalGamesPlayed: 28,
      totalPoints: 209,
      handicap: 7,
      winPercentage: 50.0,
      pointsPerGame: calculatePPG(209, 28), // 7.46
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
        m('Paul', 233, 28, 17, 0, 0, 1, 8, 60.71),
        m('Bill', 22, 4, 1, 0, 0, 0, 6, 25.0),
        m('Mike S.', 228, 28, 17, 0, 0, 0, 8, 60.71),
        m('Dan', 151, 20, 10, 0, 0, 0, 8, 50.0),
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
        m('Julien', 171, 28, 5, 0, 0, 0, 6, 17.86),
        m('J.P.', 194, 24, 14, 0, 0, 0, 8, 58.33),
        m('Dalton', 112, 20, 4, 0, 0, 0, 6, 20.0),
        m('Martin', 41, 8, 1, 0, 0, 0, 5, 12.5),
        m('Toma', 28, 4, 1, 0, 0, 0, 7, 25.0),
      ],
    },
    {
      teamNumber: 4,
      teamName: 'TBD',
      members: [
        m('Dave F.', 220, 28, 18, 0, 1, 2, 8, 64.29),
        m('Jason', 201, 24, 14, 0, 0, 0, 8, 58.33),
        m('Seth', 43, 6, 2, 0, 0, 0, 7, 33.33),
        m('Tyler', 121, 14, 11, 0, 0, 0, 9, 78.57),
        m('Sara', 75, 12, 3, 0, 0, 0, 6, 25.0),
      ],
    },
    {
      teamNumber: 5,
      teamName: 'The Spank Bankers',
      members: [
        m('Alex', 197, 28, 11, 0, 0, 0, 7, 39.29),
        m('Spanky', 212, 28, 13, 0, 0, 0, 8, 46.43),
        m('Craig', 199, 28, 13, 0, 0, 0, 7, 46.43),
      ],
    },
    {
      teamNumber: 6,
      teamName: 'Da Pooligans',
      members: [
        m('Michael', 234, 28, 20, 0, 0, 0, 8, 71.43),
        m('Travis', 236, 28, 18, 0, 0, 0, 8, 64.29),
        m('Matt', 186, 20, 16, 0, 0, 0, 9, 80.0),
        m('Rainey', 23, 4, 1, 0, 0, 0, 6, 25.0),
        m('Medina', 36, 4, 3, 0, 0, 0, 9, 75.0),
      ],
    },
    {
      teamNumber: 7,
      teamName: 'Alpha Cues',
      members: [
        m('Louis', 75, 12, 4, 0, 0, 0, 6, 33.33),
        m('Kyle', 125, 18, 6, 0, 0, 0, 7, 33.33),
        m('Tony', 146, 24, 7, 0, 0, 0, 6, 29.17),
        m('Logan', 89, 12, 6, 0, 0, 0, 7, 50.0),
        m('Bud', 45, 6, 3, 0, 0, 0, 8, 50.0),
      ],
    },
  ];

  const awards: SeasonAwardsSummary = {
    shooterOfTheWeek: {
      weekLabel: 'Week 8 - Oct. 22, 2026',
      date: '2026-10-22',
      recipients: ['Tyler', 'Dave'],
      gamesPlayed: 4,
      points: 40,
      percentage: 100,
    },
    topGunPoints: {
      playerName: 'Travis',
      teamName: 'Da Pooligans',
      points: 236,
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
      winPct: 78.57,
      gamesPlayed: 14,
    },
    pureIronTrio: {
      teamName: 'The Spank Bankers',
      players: ['Alex', 'Spanky', 'Craig'],
      gamesPlayed: 28,
    },
    heavyLifter: {
      playerName: 'J.P.',
      teamName: 'Giant Legends',
      points: 194,
      teamRoundPoints: 3,
      description: 'Scored 194 pts (58.33% win rate) carrying a team with only 3 round points',
    },
    loyalGrinder: {
      playerName: 'Tony',
      teamName: 'Alpha Cues',
      gamesPlayed: 24,
      winPct: 29.17,
      description: '24 racks fought for Alpha Cues with unrelenting grit',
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
    currentWeek: 8,
    totalTeams: 7,
    standings,
    topShooters,
    teamRosters,
    awards,
  };
}
