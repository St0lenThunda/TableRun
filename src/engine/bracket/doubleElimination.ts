/**
 * @file doubleElimination.ts
 * @description True Double Elimination bracket tree builder for TableRun.
 *
 * Billiards & Cue Sports Tournament Physics:
 * In a true double-elimination tournament, every participant is guaranteed at least two
 * lives. Defeated players in the Winners Bracket drop down into the Losers Bracket.
 * The Losers Bracket alternates between:
 * 1. "Consolidation Rounds" (Losers bracket survivors facing each other)
 * 2. "Dropout Rounds" (Survivors facing incoming dropouts from the Winners bracket)
 *
 * Finally, the Winners Champion faces the Losers Champion in the Grand Finals.
 * If the Losers Champion wins Match 1, both players now have 1 loss, triggering
 * the sudden-death Grand Finals Reset match!
 */

import type {
  Match,
  BracketRound,
  Player,
} from '../../types/bracket';
import {
  calculateBracketSize,
  seedPlayers,
  pairRound1Slots,
} from './seeding';
import { logger } from '../../utils/logger';

/**
 * Returns descriptive titles for Losers Bracket rounds.
 *
 * @param round - 1-indexed losers round
 * @param totalLoserRounds - Total number of losers rounds
 * @returns Human-friendly name (e.g. 'Losers Finals', 'Losers Semifinals')
 */
export function getLosersRoundName(round: number, totalLoserRounds: number): string {
  if (round === totalLoserRounds) return 'Losers Finals';
  if (round === totalLoserRounds - 1) return 'Losers Semifinals';
  return `Losers Round ${round}`;
}

/**
 * Generates a complete True Double Elimination tournament bracket tree.
 *
 * @param tournamentId - Tournament identifier
 * @param rawPlayers - Enrolled players to seed
 * @param defaultRace - Race to target
 * @returns Object with all matches and segmented bracket rounds
 */
export function generateDoubleEliminationBracket(
  tournamentId: string,
  rawPlayers: Player[],
  defaultRace: number = 3
): {
  matches: Match[];
  winnersRounds: BracketRound[];
  losersRounds: BracketRound[];
  finalsRound: BracketRound;
} {
  const bracketSize = calculateBracketSize(rawPlayers.length);
  const totalWinnersRounds = Math.log2(bracketSize);
  // Losers bracket has 2 * (totalWinnersRounds - 1) rounds
  const totalLosersRounds = Math.max(1, 2 * (totalWinnersRounds - 1));
  const seededPlayers = seedPlayers(rawPlayers);

  logger.info(
    `Generating True Double Elimination for ${rawPlayers.length} players. Size: ${bracketSize}, Winners Rounds: ${totalWinnersRounds}, Losers Rounds: ${totalLosersRounds}`
  );

  const allMatches: Match[] = [];
  const winnersMatchesByRound: Map<number, Match[]> = new Map();
  const losersMatchesByRound: Map<number, Match[]> = new Map();

  // ==========================================
  // 1. GENERATE WINNERS BRACKET MATCHES
  // ==========================================
  let wMatchCount = bracketSize / 2;
  for (let r = 1; r <= totalWinnersRounds; r++) {
    const roundMatches: Match[] = [];
    for (let m = 1; m <= wMatchCount; m++) {
      const match: Match = {
        id: `${tournamentId}-W${r}-M${m}`,
        tournamentId,
        bracketType: 'WINNERS',
        round: r,
        matchNumber: m,
        code: `W${r}-M${m}`,
        label: r === totalWinnersRounds ? 'Winners Finals' : `Winners R${r}-M${m}`,
        player1: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
        winnerId: null,
        loserId: null,
        status: 'PENDING',
        tableId: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserMatchId: null,
        loserMatchSlot: null,
        startTime: null,
        endTime: null,
      };
      roundMatches.push(match);
      allMatches.push(match);
    }
    winnersMatchesByRound.set(r, roundMatches);
    wMatchCount = wMatchCount / 2;
  }

  // Forward link Winners matches to next Winners round
  for (let r = 1; r < totalWinnersRounds; r++) {
    const currentRound = winnersMatchesByRound.get(r)!;
    const nextRound = winnersMatchesByRound.get(r + 1)!;
    for (let i = 0; i < currentRound.length; i++) {
      const nextMatchIndex = Math.floor(i / 2);
      currentRound[i].nextMatchId = nextRound[nextMatchIndex].id;
      currentRound[i].nextMatchSlot = (i % 2 === 0 ? 1 : 2) as 1 | 2;
    }
  }

  // ==========================================
  // 2. GENERATE LOSERS BRACKET MATCHES
  // ==========================================
  // Calculate match counts for each losers round:
  // e.g. for bracketSize 8 (W rounds = 3, L rounds = 4):
  // L1: 2, L2: 2, L3: 1, L4: 1
  // e.g. for bracketSize 16 (W rounds = 4, L rounds = 6):
  // L1: 4, L2: 4, L3: 2, L4: 2, L5: 1, L6: 1
  let lMatchCount = bracketSize / 4;
  for (let r = 1; r <= totalLosersRounds; r++) {
    const roundMatches: Match[] = [];
    for (let m = 1; m <= lMatchCount; m++) {
      const match: Match = {
        id: `${tournamentId}-L${r}-M${m}`,
        tournamentId,
        bracketType: 'LOSERS',
        round: r,
        matchNumber: m,
        code: `L${r}-M${m}`,
        label: `${getLosersRoundName(r, totalLosersRounds)} Match ${m}`,
        player1: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
        winnerId: null,
        loserId: null,
        status: 'PENDING',
        tableId: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserMatchId: null,
        loserMatchSlot: null,
        startTime: null,
        endTime: null,
      };
      roundMatches.push(match);
      allMatches.push(match);
    }
    losersMatchesByRound.set(r, roundMatches);

    // Losers bracket count only decreases on even rounds (after dropouts are absorbed)
    if (r % 2 === 0) {
      lMatchCount = Math.max(1, lMatchCount / 2);
    }
  }

  // Forward link Losers matches to subsequent Losers rounds
  for (let r = 1; r < totalLosersRounds; r++) {
    const currentRound = losersMatchesByRound.get(r)!;
    const nextRound = losersMatchesByRound.get(r + 1)!;

    if (r % 2 === 1) {
      // Odd round (Consolidation -> Drop round): Same number of matches!
      // Winner of L(odd) M_i feeds into slot 1 of L(even) M_i
      for (let i = 0; i < currentRound.length; i++) {
        currentRound[i].nextMatchId = nextRound[i].id;
        currentRound[i].nextMatchSlot = 1; // Slot 1 reserved for the Losers bracket survivor
      }
    } else {
      // Even round (Drop round -> Consolidation): Match count halves!
      // Pairs of matches feed into the next round
      for (let i = 0; i < currentRound.length; i++) {
        const nextIndex = Math.floor(i / 2);
        currentRound[i].nextMatchId = nextRound[nextIndex].id;
        currentRound[i].nextMatchSlot = (i % 2 === 0 ? 1 : 2) as 1 | 2;
      }
    }
  }

  // ==========================================
  // 3. GENERATE GRAND FINALS MATCHES
  // ==========================================
  const gfMatch: Match = {
    id: `${tournamentId}-GF-1`,
    tournamentId,
    bracketType: 'FINALS',
    round: 1,
    matchNumber: 1,
    code: 'GF-1',
    label: 'Grand Finals (Championship)',
    player1: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
    player2: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
    winnerId: null,
    loserId: null,
    status: 'PENDING',
    tableId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserMatchId: null,
    loserMatchSlot: null,
    startTime: null,
    endTime: null,
  };
  allMatches.push(gfMatch);

  // Grand Finals Reset (Sudden Death, if Losers Champ beats Winners Champ)
  const gfResetMatch: Match = {
    id: `${tournamentId}-GF-RESET`,
    tournamentId,
    bracketType: 'FINALS_RESET',
    round: 2,
    matchNumber: 1,
    code: 'GF-RESET',
    label: 'Grand Finals Reset (Sudden Death)',
    player1: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
    player2: { player: null, score: 0, raceTo: defaultRace, isWinner: false, isBye: false },
    winnerId: null,
    loserId: null,
    status: 'PENDING',
    tableId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserMatchId: null,
    loserMatchSlot: null,
    startTime: null,
    endTime: null,
  };
  allMatches.push(gfResetMatch);

  // ==========================================
  // 4. LINK WINNERS BRACKET DROPOUTS TO LOSERS BRACKET
  // ==========================================
  // W1 losers drop into L1
  const w1Matches = winnersMatchesByRound.get(1)!;
  const l1Matches = losersMatchesByRound.get(1)!;
  for (let i = 0; i < w1Matches.length; i++) {
    const l1Index = Math.floor(i / 2);
    const l1Slot = (i % 2 === 0 ? 1 : 2) as 1 | 2;
    w1Matches[i].loserMatchId = l1Matches[l1Index].id;
    w1Matches[i].loserMatchSlot = l1Slot;
  }

  // W2, W3... losers drop into subsequent even losers rounds (L2, L4...)
  for (let wr = 2; wr < totalWinnersRounds; wr++) {
    const wRound = winnersMatchesByRound.get(wr)!;
    // Winners round N drops into Losers round 2*(N-1)
    const targetLr = 2 * (wr - 1);
    const lRound = losersMatchesByRound.get(targetLr);

    if (lRound) {
      // Cross drop to avoid early rematch (invert indices)
      const count = wRound.length;
      for (let i = 0; i < count; i++) {
        const invertedIndex = count - 1 - i;
        wRound[i].loserMatchId = lRound[invertedIndex].id;
        wRound[i].loserMatchSlot = 2; // Slot 2 receives the dropout from Winners
      }
    }
  }

  // Winners Finals loser drops into Losers Finals (slot 2)
  const winnersFinalsMatch = winnersMatchesByRound.get(totalWinnersRounds)![0];
  const losersFinalsMatch = losersMatchesByRound.get(totalLosersRounds)![0];

  winnersFinalsMatch.loserMatchId = losersFinalsMatch.id;
  winnersFinalsMatch.loserMatchSlot = 2;

  // Winners Finals winner advances to Grand Finals slot 1
  winnersFinalsMatch.nextMatchId = gfMatch.id;
  winnersFinalsMatch.nextMatchSlot = 1;

  // Losers Finals winner advances to Grand Finals slot 2
  losersFinalsMatch.nextMatchId = gfMatch.id;
  losersFinalsMatch.nextMatchSlot = 2;

  // ==========================================
  // 5. SEED ROUND 1 AND RESOLVE BYES
  // ==========================================
  const pairings = pairRound1Slots(seededPlayers, bracketSize, defaultRace);
  for (let i = 0; i < w1Matches.length; i++) {
    const match = w1Matches[i];
    const pairing = pairings[i];

    match.player1 = { ...pairing.slot1 };
    match.player2 = { ...pairing.slot2 };

    if (match.player1.isBye && match.player2.isBye) {
      match.status = 'BYE';
    } else if (match.player2.isBye && match.player1.player) {
      // Player 1 advances via BYE to W2
      match.status = 'BYE';
      match.winnerId = match.player1.player.id;
      match.player1.isWinner = true;

      if (match.nextMatchId && match.nextMatchSlot) {
        const nextM = allMatches.find((m) => m.id === match.nextMatchId);
        if (nextM) {
          if (match.nextMatchSlot === 1) nextM.player1.player = match.player1.player;
          else nextM.player2.player = match.player1.player;
        }
      }
      // Note: A BYE in W1 does NOT send a phantom player to L1.
      // Mark the corresponding slot in L1 as BYE if applicable.
      if (match.loserMatchId && match.loserMatchSlot) {
        const lMatch = allMatches.find((m) => m.id === match.loserMatchId);
        if (lMatch) {
          if (match.loserMatchSlot === 1) lMatch.player1.isBye = true;
          else lMatch.player2.isBye = true;
        }
      }
    } else if (match.player1.isBye && match.player2.player) {
      // Player 2 advances via BYE to W2
      match.status = 'BYE';
      match.winnerId = match.player2.player.id;
      match.player2.isWinner = true;

      if (match.nextMatchId && match.nextMatchSlot) {
        const nextM = allMatches.find((m) => m.id === match.nextMatchId);
        if (nextM) {
          if (match.nextMatchSlot === 1) nextM.player1.player = match.player2.player;
          else nextM.player2.player = match.player2.player;
        }
      }
      if (match.loserMatchId && match.loserMatchSlot) {
        const lMatch = allMatches.find((m) => m.id === match.loserMatchId);
        if (lMatch) {
          if (match.loserMatchSlot === 1) lMatch.player1.isBye = true;
          else lMatch.player2.isBye = true;
        }
      }
    } else {
      match.status = 'READY';
    }
  }

  // Check if W2 matches became ready due to byes
  if (totalWinnersRounds >= 2) {
    const w2Matches = winnersMatchesByRound.get(2) ?? [];
    for (const m of w2Matches) {
      if (m.player1.player && m.player2.player) {
        m.status = 'READY';
      }
    }
  }

  // Check if any L1 matches have a BYE on both sides and propagate the BYE forward
  for (const lm of l1Matches) {
    if (lm.player1.isBye && lm.player2.isBye) {
      lm.status = 'BYE';
      if (lm.nextMatchId && lm.nextMatchSlot) {
        const nextL = allMatches.find((m) => m.id === lm.nextMatchId);
        if (nextL) {
          if (lm.nextMatchSlot === 1) nextL.player1.isBye = true;
          else nextL.player2.isBye = true;
        }
      }
    }
  }

  // ==========================================
  // 6. BUILD ORGANIZED ROUND ARRAYS
  // ==========================================
  const winnersRounds: BracketRound[] = [];
  for (let r = 1; r <= totalWinnersRounds; r++) {
    winnersRounds.push({
      round: r,
      name: r === totalWinnersRounds ? 'Winners Finals' : `Winners Round ${r}`,
      bracketType: 'WINNERS',
      matches: winnersMatchesByRound.get(r)!,
    });
  }

  const losersRounds: BracketRound[] = [];
  for (let r = 1; r <= totalLosersRounds; r++) {
    losersRounds.push({
      round: r,
      name: getLosersRoundName(r, totalLosersRounds),
      bracketType: 'LOSERS',
      matches: losersMatchesByRound.get(r)!,
    });
  }

  const finalsRound: BracketRound = {
    round: 1,
    name: 'Grand Finals',
    bracketType: 'FINALS',
    matches: [gfMatch, gfResetMatch],
  };

  return { matches: allMatches, winnersRounds, losersRounds, finalsRound };
}
