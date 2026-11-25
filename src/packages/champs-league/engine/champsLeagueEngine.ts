/**
 * @file champsLeagueEngine.ts
 * @description Pure mathematical and operational engine for Champ's 8-Ball League.
 *
 * Implements:
 * 1. 3-player, 4-round round-robin schedule auto-generation with alternating break assignments.
 * 2. 10-point scoring calculations (10 for winner, 0-7 for loser).
 * 3. Handicap differential point logic (the team with lower total handicap receives
 *    the handicap difference added directly to their score each round).
 * 4. Automatic 10-0 shutout detection and round tallying.
 * 5. Deterministic demo preset replicating the real-world photo score sheet.
 */

import type {
  ChampMatchSheet,
  LeagueRackMatchup,
  LeagueRound,
  LeagueTeam,
  RackAchievements,
} from '../types';

/**
 * Creates a default, blank achievement set for an individual rack.
 *
 * @returns Fresh RackAchievements with all flags false
 */
export function createEmptyRackBadges(): RackAchievements {
  return {
    isTenZero: false,
    isERO: false,
    isEightBallBreak: false,
  };
}

/**
 * Generates an empty scheduled matchup between two player roster indices.
 *
 * @param roundNumber - Round number (1..4)
 * @param rackIndex - Index of the rack within the round (0..2)
 * @param homePlayerIndex - Index in the Home team roster (0..2)
 * @param awayPlayerIndex - Index in the Away team roster (0..2)
 * @param homeBreaks - True if Home player has the break shot; false if Away breaks
 * @returns Configured LeagueRackMatchup with null scores
 */
export function createScheduledMatchup(
  roundNumber: number,
  rackIndex: number,
  homePlayerIndex: number,
  awayPlayerIndex: number,
  homeBreaks: boolean,
): LeagueRackMatchup {
  return {
    id: `R${roundNumber}-M${rackIndex + 1}`,
    roundNumber,
    rackIndex,
    homePlayerIndex,
    awayPlayerIndex,
    homeBreaks,
    homeScore: null,
    awayScore: null,
    homeBadges: createEmptyRackBadges(),
    awayBadges: createEmptyRackBadges(),
  };
}

/**
 * Calculates the handicap differential points awarded per round.
 *
 * In standard cue-sports league rules (such as Champ's 8-Ball):
 * If Team A has a higher cumulative handicap than Team B, Team B receives
 * the difference in handicap points added to their score in EVERY round.
 *
 * Example from photo:
 * Home Total: 7 + 8 + 7 = 22
 * Away Total: 6 + 6 + 6 = 18
 * Difference = 4 ➔ Away receives +4 handicap points in Round 1, 2, 3, and 4!
 *
 * @param homeTotalHandicap - Sum of 3 home player handicaps
 * @param awayTotalHandicap - Sum of 3 away player handicaps
 * @returns Object with per-round handicap points awarded to each team
 */
export function calculateHandicapPoints(
  homeTotalHandicap: number,
  awayTotalHandicap: number,
): { homeHandicapPoints: number; awayHandicapPoints: number } {
  const diff = Math.abs(homeTotalHandicap - awayTotalHandicap);

  if (homeTotalHandicap < awayTotalHandicap) {
    return { homeHandicapPoints: diff, awayHandicapPoints: 0 };
  } else if (awayTotalHandicap < homeTotalHandicap) {
    return { homeHandicapPoints: 0, awayHandicapPoints: diff };
  }

  return { homeHandicapPoints: 0, awayHandicapPoints: 0 };
}

/**
 * Generates the standard 4-round round-robin schedule for two 3-player teams.
 *
 * Rotation Logic:
 * - Round 1 (Home Breaks): [H0 vs A0], [H1 vs A1], [H2 vs A2]
 * - Round 2 (Away Breaks): [H0 vs A1], [H1 vs A2], [H2 vs A0] (Away roster rotated by 1)
 * - Round 3 (Home Breaks): [H0 vs A2], [H1 vs A0], [H2 vs A1] (Away roster rotated by 2)
 * - Round 4 (Away Breaks): [H0 vs A0], [H1 vs A1], [H2 vs A2] (Rematch of R1 with flipped break)
 *
 * @param homeHandicapPoints - Handicap points for Home per round
 * @param awayHandicapPoints - Handicap points for Away per round
 * @returns Tuple of 4 configured LeagueRound objects
 */
export function generateScheduledRounds(
  homeHandicapPoints: number,
  awayHandicapPoints: number,
): [LeagueRound, LeagueRound, LeagueRound, LeagueRound] {
  // Round 1: Home Breaks, standard 0-0, 1-1, 2-2
  const r1Matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
    createScheduledMatchup(1, 0, 0, 0, true),
    createScheduledMatchup(1, 1, 1, 1, true),
    createScheduledMatchup(1, 2, 2, 2, true),
  ];

  // Round 2: Away Breaks, away rotated by 1: H0 vs A1, H1 vs A2, H2 vs A0
  const r2Matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
    createScheduledMatchup(2, 0, 0, 1, false),
    createScheduledMatchup(2, 1, 1, 2, false),
    createScheduledMatchup(2, 2, 2, 0, false),
  ];

  // Round 3: Home Breaks, away rotated by 2: H0 vs A2, H1 vs A0, H2 vs A1
  const r3Matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
    createScheduledMatchup(3, 0, 0, 2, true),
    createScheduledMatchup(3, 1, 1, 0, true),
    createScheduledMatchup(3, 2, 2, 1, true),
  ];

  // Round 4: Away Breaks, rematch: H0 vs A0, H1 vs A1, H2 vs A2 with Away breaking
  const r4Matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
    createScheduledMatchup(4, 0, 0, 0, false),
    createScheduledMatchup(4, 1, 1, 1, false),
    createScheduledMatchup(4, 2, 2, 2, false),
  ];

  const buildRound = (
    roundNumber: number,
    homeBreaks: boolean,
    matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup],
  ): LeagueRound => ({
    roundNumber,
    homeBreaks,
    matchups,
    homeRawPoints: 0,
    awayRawPoints: 0,
    homeHandicapPoints,
    awayHandicapPoints,
    homeTotalRoundPoints: homeHandicapPoints,
    awayTotalRoundPoints: awayHandicapPoints,
    winner: null,
  });

  return [
    buildRound(1, true, r1Matchups),
    buildRound(2, false, r2Matchups),
    buildRound(3, true, r3Matchups),
    buildRound(4, false, r4Matchups),
  ];
}

/**
 * Creates a brand new, empty match sheet for two teams.
 *
 * @param homeTeam - Home team with 3 players
 * @param awayTeam - Away team with 3 players
 * @param date - Date of the match (YYYY-MM-DD), defaults to current local date
 * @returns Fully initialized ChampMatchSheet
 */
export function createDefaultChampMatchSheet(
  homeTeam: LeagueTeam,
  awayTeam: LeagueTeam,
  date?: string,
): ChampMatchSheet {
  const currentDate = date || new Date().toISOString().split('T')[0];
  const homeTotalHandicap = homeTeam.players.reduce((sum, p) => sum + p.handicap, 0);
  const awayTotalHandicap = awayTeam.players.reduce((sum, p) => sum + p.handicap, 0);

  const { homeHandicapPoints, awayHandicapPoints } = calculateHandicapPoints(
    homeTotalHandicap,
    awayTotalHandicap,
  );

  const rounds = generateScheduledRounds(homeHandicapPoints, awayHandicapPoints);

  return {
    id: `champ-sheet-${Date.now()}`,
    leagueTitle: "Champ's 8-Ball Pool League",
    date: currentDate,
    homeTeam,
    awayTeam,
    homeTotalHandicap,
    awayTotalHandicap,
    rounds,
    totalMatchPoints: {
      home: homeHandicapPoints * 4,
      away: awayHandicapPoints * 4,
    },
    totalRoundWins: {
      home: 0,
      away: 0,
      ties: 0,
    },
    homeCaptainSignature: null,
    awayCaptainSignature: null,
    status: 'in_progress',
  };
}

/**
 * Recalculates all arithmetic totals, round winners, handicap bonuses, and match status.
 *
 * @param sheet - The match sheet to evaluate
 * @returns Updated match sheet with consistent math across all 4 rounds
 */
export function recalculateMatchSheet(sheet: ChampMatchSheet): ChampMatchSheet {
  // 1. Recalculate team total handicaps
  const homeTotalHandicap = sheet.homeTeam.players.reduce((sum, p) => sum + p.handicap, 0);
  const awayTotalHandicap = sheet.awayTeam.players.reduce((sum, p) => sum + p.handicap, 0);

  let totalMatchHome = 0;
  let totalMatchAway = 0;
  let homeRoundWins = 0;
  let awayRoundWins = 0;
  let tiedRounds = 0;
  let totalScoredRacks = 0;

  // 3. Recalculate each of the 4 rounds
  const updatedRounds = sheet.rounds.map((round) => {
    let homeRaw = 0;
    let awayRaw = 0;
    let roundHasScores = false;

    round.matchups.forEach((m) => {
      if (m.homeScore !== null && m.awayScore !== null) {
        homeRaw += m.homeScore;
        awayRaw += m.awayScore;
        roundHasScores = true;
        totalScoredRacks++;
      }

      // Feats must strictly reflect the current rack scores
      m.homeBadges.isTenZero = m.homeScore === 10 && m.awayScore === 0;
      m.awayBadges.isTenZero = m.awayScore === 10 && m.homeScore === 0;
      if (m.homeScore !== 10) {
        m.homeBadges.isERO = false;
        m.homeBadges.isEightBallBreak = false;
      }
      if (m.awayScore !== 10) {
        m.awayBadges.isERO = false;
        m.awayBadges.isEightBallBreak = false;
      }
    });

    // Resolve effective lineup for this round (accommodating mid-match substitutions)
    const roundHomeLineup = round.homeLineupSnapshot ?? sheet.homeTeam.players;
    const roundAwayLineup = round.awayLineupSnapshot ?? sheet.awayTeam.players;
    const roundHomeHdcp = roundHomeLineup.reduce((sum, p) => sum + p.handicap, 0);
    const roundAwayHdcp = roundAwayLineup.reduce((sum, p) => sum + p.handicap, 0);

    const { homeHandicapPoints: rHomeHdcpPts, awayHandicapPoints: rAwayHdcpPts } =
      calculateHandicapPoints(roundHomeHdcp, roundAwayHdcp);

    const homeTotal = homeRaw + rHomeHdcpPts;
    const awayTotal = awayRaw + rAwayHdcpPts;

    totalMatchHome += homeTotal;
    totalMatchAway += awayTotal;

    let winner: 'home' | 'away' | 'tie' | null = null;
    if (roundHasScores) {
      if (homeTotal > awayTotal) {
        winner = 'home';
        homeRoundWins++;
      } else if (awayTotal > homeTotal) {
        winner = 'away';
        awayRoundWins++;
      } else {
        winner = 'tie';
        tiedRounds++;
      }
    }

    return {
      ...round,
      homeRawPoints: homeRaw,
      awayRawPoints: awayRaw,
      homeHandicapPoints: rHomeHdcpPts,
      awayHandicapPoints: rAwayHdcpPts,
      homeTotalRoundPoints: homeTotal,
      awayTotalRoundPoints: awayTotal,
      winner,
    };
  }) as [LeagueRound, LeagueRound, LeagueRound, LeagueRound];

  // 4. Determine overall status
  let status: 'in_progress' | 'completed' | 'signed' = 'in_progress';
  if (sheet.homeCaptainSignature && sheet.awayCaptainSignature) {
    status = 'signed';
  } else if (totalScoredRacks === 12) {
    status = 'completed';
  }

  return {
    ...sheet,
    homeTotalHandicap,
    awayTotalHandicap,
    rounds: updatedRounds,
    totalMatchPoints: {
      home: totalMatchHome,
      away: totalMatchAway,
    },
    totalRoundWins: {
      home: homeRoundWins,
      away: awayRoundWins,
      ties: tiedRounds,
    },
    status,
  };
}

/**
 * Infers the opposing shooter's 10-point rack score when entering only one team's points:
 * - Entered score < 10 (lost rack) ➔ opponent must have scored 10.
 * - Entered score === 10 (won rack) ➔ defaults opponent to 0 if unset or previously 10.
 *
 * @param enteredScore - Points entered for the active shooter (0..10)
 * @param currentOpponentScore - Opponent's existing points if any
 * @returns Inferred opponent score (0..10)
 */
export function inferOpponentRackScore(
  enteredScore: number,
  currentOpponentScore: number | null,
): number {
  if (enteredScore < 10) return 10;
  return currentOpponentScore !== null && currentOpponentScore < 10 ? currentOpponentScore : 0;
}

/**
 * Fills in missing/inferred opponent rack scores across all 4 rounds using one team's
 * entered scores and recalculates round and match totals.
 *
 * @param sheet - Match scoresheet containing partial single-team scores
 * @param primarySide - Which team side's entered scores are authoritative
 * @returns Recalculated ChampMatchSheet with completed opponent scores
 */
export function autoCompleteOpponentScores(
  sheet: ChampMatchSheet,
  primarySide: 'home' | 'away',
): ChampMatchSheet {
  const updatedRounds = sheet.rounds.map((round) => ({
    ...round,
    matchups: round.matchups.map((m) => {
      if (primarySide === 'home' && m.homeScore !== null) {
        return { ...m, awayScore: inferOpponentRackScore(m.homeScore, m.awayScore) };
      }
      if (primarySide === 'away' && m.awayScore !== null) {
        return { ...m, homeScore: inferOpponentRackScore(m.awayScore, m.homeScore) };
      }
      return m;
    }) as [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup],
  })) as [LeagueRound, LeagueRound, LeagueRound, LeagueRound];

  return recalculateMatchSheet({ ...sheet, rounds: updatedRounds });
}

/**
 * Toggles an achievement badge (10-0, ERO, 8-Break) on a rack matchup while keeping
 * the rack score consistent with the badge rules.
 */
export function toggleRackBadge(
  matchup: LeagueRackMatchup,
  team: 'home' | 'away',
  badgeKey: keyof RackAchievements,
): void {
  const badges = team === 'home' ? matchup.homeBadges : matchup.awayBadges;
  const nextValue = !badges[badgeKey];
  badges[badgeKey] = nextValue;
  if (!nextValue) return;

  if (badgeKey === 'isTenZero') {
    if (matchup.homeScore === null && matchup.awayScore === null) {
      matchup.homeScore = team === 'home' ? 10 : 0;
      matchup.awayScore = team === 'away' ? 10 : 0;
    }
    return;
  }

  if (team === 'home' && matchup.homeScore !== 10) {
    matchup.homeScore = 10;
    if (matchup.awayScore === null || matchup.awayScore === 10) {
      matchup.awayScore = inferOpponentRackScore(10, matchup.awayScore);
    }
  } else if (team === 'away' && matchup.awayScore !== 10) {
    matchup.awayScore = 10;
    if (matchup.homeScore === null || matchup.homeScore === 10) {
      matchup.homeScore = inferOpponentRackScore(10, matchup.homeScore);
    }
  }
}

/**
 * Creates a pre-populated match sheet faithfully reproducing the real-world
 * handwritten scoresheet from the user's photo.
 *
 * Photo Details:
 * Home: Alex (7), Spank (8), Craig (7) ➔ Total Handicap: 22
 * Away: Tony (6), Logan (6), Kyle (6)  ➔ Total Handicap: 18
 * Away receives +4 handicap points every round.
 * Total Match Points: Home 88 vs. Away 118.
 * Total Round Wins: Away won 4 rounds.
 *
 * @returns Fully populated, official ChampMatchSheet for demonstration
 */
export function createChampsPhotoDemoSheet(): ChampMatchSheet {
  const homeTeam: LeagueTeam = {
    name: "Rack 'Em Up (Home)",
    players: [
      { id: 'h1', name: 'Alex', handicap: 7 },
      { id: 'h2', name: 'Spank', handicap: 8 },
      { id: 'h3', name: 'Craig', handicap: 7 },
    ],
  };

  const awayTeam: LeagueTeam = {
    name: 'Corner Hustlers (Away)',
    players: [
      { id: 'a1', name: 'Tony', handicap: 6 },
      { id: 'a2', name: 'Logan', handicap: 6 },
      { id: 'a3', name: 'Kyle', handicap: 6 },
    ],
  };

  const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam, '2026-10-22');

  // Round 1 Scores:
  // Alex 7 vs Tony 10; Spank 6 vs Logan 10; Craig 6 vs Kyle 10
  // Home Raw: 19 | Away Raw: 30 + 4 hdcp = 34
  sheet.rounds[0].matchups[0].homeScore = 7;
  sheet.rounds[0].matchups[0].awayScore = 10;
  sheet.rounds[0].matchups[1].homeScore = 6;
  sheet.rounds[0].matchups[1].awayScore = 10;
  sheet.rounds[0].matchups[2].homeScore = 6;
  sheet.rounds[0].matchups[2].awayScore = 10;

  // Round 2 Scores:
  // Alex 4 vs Logan 10; Spank 7 vs Kyle 10; Craig 10 vs Tony 8
  // Home Raw: 21 | Away Raw: 28 + 4 hdcp = 32
  sheet.rounds[1].matchups[0].homeScore = 4;
  sheet.rounds[1].matchups[0].awayScore = 10;
  sheet.rounds[1].matchups[1].homeScore = 7;
  sheet.rounds[1].matchups[1].awayScore = 10;
  sheet.rounds[1].matchups[2].homeScore = 10;
  sheet.rounds[1].matchups[2].awayScore = 8;

  // Round 3 Scores:
  // Alex 7 vs Kyle 10; Spank 7 vs Tony 10; Craig 10 vs Logan 5
  // Home Raw: 24 | Away Raw: 25 + 4 hdcp = 29
  sheet.rounds[2].matchups[0].homeScore = 7;
  sheet.rounds[2].matchups[0].awayScore = 10;
  sheet.rounds[2].matchups[1].homeScore = 7;
  sheet.rounds[2].matchups[1].awayScore = 10;
  sheet.rounds[2].matchups[2].homeScore = 10;
  sheet.rounds[2].matchups[2].awayScore = 5;

  // Round 4 Scores:
  // Alex 10 vs Tony 4; Spank 4 vs Logan 10; Craig 10 vs Kyle 8
  // Home Raw: 24 | Away Raw: 22 + 4 hdcp = 26
  sheet.rounds[3].matchups[0].homeScore = 10;
  sheet.rounds[3].matchups[0].awayScore = 4;
  sheet.rounds[3].matchups[1].homeScore = 4;
  sheet.rounds[3].matchups[1].awayScore = 10;
  sheet.rounds[3].matchups[2].homeScore = 10;
  sheet.rounds[3].matchups[2].awayScore = 8;

  // Demo Signatures
  sheet.homeCaptainSignature = 'Craig (Captain Signed)';
  sheet.awayCaptainSignature = 'Logan (Captain Signed)';

  return recalculateMatchSheet(sheet);
}
