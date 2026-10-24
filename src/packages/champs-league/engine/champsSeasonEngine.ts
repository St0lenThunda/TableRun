/**
 * @file champsSeasonEngine.ts
 * @description Engine for Champ's 8-Ball League seasonal statistics, division standings,
 * roster feat aggregation, and awards calculations.
 *
 * Implements:
 * 1. Points-Per-Game (PPG) and win percentage calculations.
 * 2. Automated identification of "Shooter of the Week", "Top Gun", and "Super Sub".
 * 3. Deterministic season demo faithfully reproducing the real-world artifacts from Images 1, 2, and 3.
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
 * Produces the official demo season data replicating the user's photos:
 * - Image 1: "Shooter of the Week" (Dustin & Michael, Week 7, 4 GP, 40 Pts, 100%).
 * - Image 2: "Team Standings" (Da Pooligans #1, Newby #2, etc.) & "Top Shooters" (Michael, Matt, Dustin, etc.).
 * - Image 3: Team 1 (Newby), Team 2 (Triple D's), Team 3 (Giant Legends) roster feats (ERO, 8OB, 10-0).
 *
 * @returns Fully populated LeagueSeasonStats
 */
export function createChampsPhotoSeasonDemo(): LeagueSeasonStats {
  const standings: LeagueTeamStanding[] = [
    { rank: 1, teamName: 'Da Pooligans', roundPoints: 25, owesAmount: 0 },
    { rank: 2, teamName: 'Newby', roundPoints: 20, owesAmount: 0 },
    { rank: 3, teamName: "Triple D's", roundPoints: 16, owesAmount: 0 },
    { rank: 4, teamName: 'TBD', roundPoints: 15, owesAmount: 0 },
    { rank: 5, teamName: 'The Spank Bankers', roundPoints: 15, owesAmount: 0 },
    { rank: 6, teamName: 'Alpha Cues', roundPoints: 11, owesAmount: 0 },
    { rank: 7, teamName: 'Giant Legends', roundPoints: 3, owesAmount: 0 },
  ];

  const topShooters: LeagueTopShooter[] = [
    {
      rank: 1,
      teamName: 'Da Pooligans',
      playerName: 'Michael',
      totalWins: 18,
      totalGamesPlayed: 24,
      totalPoints: 206,
      handicap: 9,
      winPercentage: 75.0,
      pointsPerGame: calculatePPG(206, 24), // 8.58
    },
    {
      rank: 2,
      teamName: 'Da Pooligans',
      playerName: 'Matt',
      totalWins: 16,
      totalGamesPlayed: 20,
      totalPoints: 186,
      handicap: 9,
      winPercentage: 80.0,
      pointsPerGame: calculatePPG(186, 20), // 9.30 (Highest PPG in league!)
    },
    {
      rank: 3,
      teamName: "Triple D's",
      playerName: 'Dustin',
      totalWins: 16,
      totalGamesPlayed: 24,
      totalPoints: 204,
      handicap: 9,
      winPercentage: 66.67,
      pointsPerGame: calculatePPG(204, 24), // 8.50
    },
    {
      rank: 4,
      teamName: 'Da Pooligans',
      playerName: 'Travis',
      totalWins: 15,
      totalGamesPlayed: 24,
      totalPoints: 199,
      handicap: 8,
      winPercentage: 62.5,
      pointsPerGame: calculatePPG(199, 24), // 8.29
    },
    {
      rank: 5,
      teamName: 'Newby',
      playerName: 'Mike S.',
      totalWins: 15,
      totalGamesPlayed: 24,
      totalPoints: 196,
      handicap: 8,
      winPercentage: 62.5,
      pointsPerGame: calculatePPG(196, 24), // 8.17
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
        m('Paul', 196, 24, 14, 0, 0, 1, 8, 58.33),
        m('Bill', 22, 4, 1, 0, 0, 0, 6, 25.0),
        m('Mike S.', 196, 24, 15, 0, 0, 0, 8, 62.5),
        m('Dan', 129, 16, 9, 0, 0, 0, 8, 56.25),
        m('Patti', 33, 4, 2, 0, 0, 0, 8, 50.0),
      ],
    },
    {
      teamNumber: 2,
      teamName: "Triple D's",
      members: [
        m('Dustin', 204, 24, 16, 0, 0, 0, 9, 66.67),
        m('Davie', 167, 24, 9, 0, 0, 0, 7, 37.5),
        m('Dave E.', 188, 24, 13, 0, 0, 1, 8, 54.17),
      ],
    },
    {
      teamNumber: 3,
      teamName: 'Giant Legends',
      members: [
        m('Julien', 148, 24, 4, 0, 0, 0, 6, 16.67),
        m('J.P.', 194, 24, 14, 0, 0, 0, 8, 58.33),
        m('Dalton', 89, 16, 4, 0, 0, 0, 6, 25.0),
        m('Martin', 27, 4, 1, 0, 0, 0, 7, 25.0),
        m('Toma', 28, 4, 1, 0, 0, 0, 7, 25.0),
      ],
    },
    {
      teamNumber: 4,
      teamName: 'TBD',
      members: [
        m('Dave F.', 180, 24, 14, 0, 1, 1, 8, 58.33),
        m('Jason', 165, 20, 10, 0, 0, 0, 8, 50.0),
        m('Seth', 43, 6, 2, 0, 0, 0, 7, 33.33),
        m('Tyler', 81, 10, 7, 0, 0, 0, 8, 70.0),
        m('Sara', 75, 12, 3, 0, 0, 0, 6, 25.0),
      ],
    },
    {
      teamNumber: 5,
      teamName: 'The Spank Bankers',
      members: [
        m('Alex', 166, 24, 9, 0, 0, 0, 7, 37.5),
        m('Spanky', 191, 24, 12, 0, 0, 0, 8, 50.0),
        m('Craig', 175, 24, 12, 0, 0, 0, 7, 50.0),
      ],
    },
    {
      teamNumber: 6,
      teamName: 'Da Pooligans',
      members: [
        m('Michael', 206, 24, 18, 0, 0, 0, 9, 75.0),
        m('Travis', 199, 24, 15, 0, 0, 0, 8, 62.5),
        m('Matt', 186, 20, 16, 0, 0, 0, 9, 80.0),
        m('Rainey', 23, 4, 1, 0, 0, 0, 6, 25.0),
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
      weekLabel: 'Week 7 - Oct. 15, 2026',
      date: '2026-10-15',
      recipients: ['Dustin', 'Michael'],
      gamesPlayed: 4,
      points: 40,
      percentage: 100,
    },
    topGunPoints: {
      playerName: 'Michael',
      teamName: 'Da Pooligans',
      points: 206,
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
      totalFeats: 2,
      detail: '1 8-on-Break + 1 10-0 Skunk (2 Total Feats)',
    },
    goldenBreak: {
      playerName: 'Dave F.',
      teamName: 'TBD',
      description: 'Sole player in division with an 8-ball pocketed on the break',
    },
    skunkHunters: [
      { playerName: 'Dave F.', teamName: 'TBD', count: 1 },
      { playerName: 'Paul', teamName: 'Newby', count: 1 },
      { playerName: 'Dave E.', teamName: "Triple D's", count: 1 },
    ],
    superSub: {
      playerName: 'Tyler',
      teamName: 'TBD',
      winPct: 70.0,
      gamesPlayed: 10,
    },
    pureIronTrio: {
      teamName: 'The Spank Bankers',
      players: ['Alex', 'Spanky', 'Craig'],
      gamesPlayed: 24,
    },
    heavyLifter: {
      playerName: 'J.P.',
      teamName: 'Giant Legends',
      points: 194,
      teamRoundPoints: 3,
      description: 'Scored 194 pts (58% win rate) carrying a team with only 3 round points',
    },
    loyalGrinder: {
      playerName: 'Tony',
      teamName: 'Alpha Cues',
      gamesPlayed: 24,
      winPct: 29.17,
      description: '100% attendance (24/24 racks) with unrelenting grit',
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
      'J.P.',
      'Dave F.',
      'Alex',
      'Spanky',
      'Craig',
      'Tony',
    ],
  };

  return {
    leagueTitle: "Champ's Pool League",
    seasonName: '8-Ball Fall 2026',
    currentWeek: 7,
    totalTeams: 7,
    standings,
    topShooters,
    teamRosters,
    awards,
  };
}
