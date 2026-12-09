/**
 * @file bracketEngine.test.ts
 * @description Unit tests for the TableRun Bracket Elimination Engine.
 * Tests seeding math, single elimination knockout, double elimination drop routing,
 * and True Double Elimination Grand Finals Reset rules.
 */

import { describe, it, expect } from 'vitest';
import type { Player, Tournament } from '../../../types/bracket';
import {
  calculateBracketSize,
  getBracketSeeds,
  seedPlayers,
  pairRound1Slots,
  shufflePlayers,
  parseRosterText,
} from '../seeding';
import { filterReadyQueue } from '../rounds';
import { generateSingleEliminationBracket } from '../singleElimination';
import { generateDoubleEliminationBracket } from '../doubleElimination';
import {
  recordMatchScore,
  updateMatchLiveScore,
  swapRound1Participants,
  swapMatchParticipants,
  assignMatchParticipantSlot,
  syncCompletedFeeders,
  getEligibleSlotPlayers,
  isWinnersPreFinalReached,
  getWinnersBracketStandings,
  substituteTournamentPlayer,
  updatePlayerRosterDetails,
} from '../progression';
import { DEFAULT_DEMO_PLAYERS, DEFAULT_30_DEMO_PLAYERS } from '../demoPlayers';

/** Helper to generate mock players */
function createMockPlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `player-${i + 1}`,
    name: `Player ${i + 1}`,
    fargoRate: 500 + (count - i) * 10, // Higher index has lower Fargo
  }));
}

/** Helper to generate a mock tournament */
function createMockTournament(format: 'SINGLE_ELIMINATION' | 'DOUBLE_ELIMINATION'): Tournament {
  return {
    id: 'test-tourney',
    name: 'Test 9-Ball Open',
    format,
    discipline: '9-BALL',
    defaultRaceTo: 5,
    handicapType: 'NONE',
    status: 'IN_PROGRESS',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
  };
}

describe('Bracket Elimination Engine — Seeding Math', () => {
  it('correctly calculates nearest power of 2 bracket size', () => {
    expect(calculateBracketSize(2)).toBe(2);
    expect(calculateBracketSize(3)).toBe(4);
    expect(calculateBracketSize(4)).toBe(4);
    expect(calculateBracketSize(5)).toBe(8);
    expect(calculateBracketSize(8)).toBe(8);
    expect(calculateBracketSize(9)).toBe(16);
    expect(calculateBracketSize(16)).toBe(16);
    expect(calculateBracketSize(17)).toBe(32);
  });

  it('generates canonical binary fold seeds', () => {
    // 4-player seeds: [1, 4, 2, 3] -> Match 1: 1 vs 4, Match 2: 2 vs 3
    expect(getBracketSeeds(4)).toEqual([1, 4, 2, 3]);

    // 8-player seeds: [1, 8, 4, 5, 2, 7, 3, 6]
    // Seed 1 is in upper half (match 1), Seed 2 is in lower half (match 3)
    const seeds8 = getBracketSeeds(8);
    expect(seeds8).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    expect(seeds8[0]).toBe(1);
    expect(seeds8[4]).toBe(2); // Opposite half!
  });

  it('seeds players based on FargoRate in descending order', () => {
    const players: Player[] = [
      { id: 'p1', name: 'Low Fargo', fargoRate: 400 },
      { id: 'p2', name: 'High Fargo', fargoRate: 650 },
      { id: 'p3', name: 'Mid Fargo', fargoRate: 520 },
    ];
    const seeded = seedPlayers(players);
    expect(seeded[0].name).toBe('High Fargo');
    expect(seeded[0].seed).toBe(1);
    expect(seeded[1].name).toBe('Mid Fargo');
    expect(seeded[1].seed).toBe(2);
    expect(seeded[2].name).toBe('Low Fargo');
    expect(seeded[2].seed).toBe(3);
  });

  it('allocates BYEs to top seed when player count is less than bracket size', () => {
    const players = createMockPlayers(3); // 3 players in 4-slot bracket (1 BYE)
    const seeded = seedPlayers(players);
    const pairings = pairRound1Slots(seeded, 4, 5);

    // Match 1: Seed 1 vs Seed 4 (BYE) -> Seed 1 should have isWinner = true automatically
    expect(pairings[0].slot1.player?.name).toBe('Player 1');
    expect(pairings[0].slot2.isBye).toBe(true);
    expect(pairings[0].slot1.isWinner).toBe(true);

    // Match 2: Seed 3 vs Seed 2
    expect(pairings[1].slot1.player).not.toBeNull();
    expect(pairings[1].slot2.player).not.toBeNull();
  });
});

describe('Single Elimination Engine', () => {
  it('generates correct match tree for 4 players', () => {
    const players = createMockPlayers(4);
    const { matches, rounds } = generateSingleEliminationBracket('tourney-1', players, 5);

    // 4 players -> 2 rounds (Semifinals = 2 matches, Championship = 1 match)
    expect(rounds.length).toBe(2);
    expect(rounds[0].name).toBe('Semifinals');
    expect(rounds[0].matches.length).toBe(2);
    expect(rounds[1].name).toBe('Championship');
    expect(rounds[1].matches.length).toBe(1);

    expect(matches.length).toBe(3);

    // Check forward links
    const r1m1 = matches.find((m) => m.code === 'R1-M1')!;
    const r1m2 = matches.find((m) => m.code === 'R1-M2')!;
    const champ = matches.find((m) => m.code === 'R2-M1')!;

    expect(r1m1.nextMatchId).toBe(champ.id);
    expect(r1m1.nextMatchSlot).toBe(1);
    expect(r1m2.nextMatchId).toBe(champ.id);
    expect(r1m2.nextMatchSlot).toBe(2);
  });

  it('advances winner through single elimination and crowns champion', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 5);

    // 1. Play Semifinal 1 (Player 1 vs Player 4) -> Player 1 wins 5-2
    const res1 = recordMatchScore(matches, `${tournament.id}-R1-M1`, 5, 2, tournament);
    expect(res1.match.winnerId).toBe('player-1');
    expect(res1.match.status).toBe('COMPLETED');

    const champMatch = matches.find((m) => m.code === 'R2-M1')!;
    expect(champMatch.player1.player?.id).toBe('player-1');
    expect(champMatch.status).toBe('PENDING'); // Waiting for other semi

    // 2. Play Semifinal 2 (Player 2 vs Player 3) -> Player 2 wins 5-4
    const res2 = recordMatchScore(matches, `${tournament.id}-R1-M2`, 5, 4, tournament);
    expect(res2.match.winnerId).toBe('player-2');
    expect(champMatch.player2.player?.id).toBe('player-2');
    expect(champMatch.status).toBe('READY'); // Both finalists ready!

    // 3. Play Championship -> Player 1 wins 5-3
    const finalRes = recordMatchScore(matches, champMatch.id, 5, 3, tournament);
    expect(finalRes.tournamentUpdated?.status).toBe('COMPLETED');
    expect(finalRes.tournamentUpdated?.championId).toBe('player-1');
    expect(finalRes.tournamentUpdated?.runnerUpId).toBe('player-2');
  });
});

describe('True Double Elimination Engine', () => {
  it('generates Winners, Losers, and Grand Finals for 4 players', () => {
    const players = createMockPlayers(4);
    const { matches, winnersRounds, losersRounds, finalsRound } =
      generateDoubleEliminationBracket('de-tourney', players, 5);

    expect(winnersRounds.length).toBe(2); // W1 (2 matches), W2 (1 match = Winners Finals)
    expect(losersRounds.length).toBe(2); // L1 (1 match), L2 (1 match = Losers Finals)
    expect(finalsRound.matches.length).toBe(2); // GF-1 and GF-RESET

    // Check that W1 losers drop to L1
    const w1m1 = matches.find((m) => m.code === 'W1-M1')!;
    const l1m1 = matches.find((m) => m.code === 'L1-M1')!;
    expect(w1m1.loserMatchId).toBe(l1m1.id);
    expect(w1m1.loserMatchSlot).toBe(1);

    // Winners Finals loser drops to Losers Finals (L2)
    const wf = matches.find((m) => m.code === 'W2-M1')!;
    const lf = matches.find((m) => m.code === 'L2-M1')!;
    expect(wf.loserMatchId).toBe(lf.id);
    expect(wf.loserMatchSlot).toBe(2);

    // Grand Finals participants:
    // Slot 1: Winners Finals winner
    expect(wf.nextMatchId).toBe(`${'de-tourney'}-GF-1`);
    expect(wf.nextMatchSlot).toBe(1);
    // Slot 2: Losers Finals winner
    expect(lf.nextMatchId).toBe(`${'de-tourney'}-GF-1`);
    expect(lf.nextMatchSlot).toBe(2);
  });

  it('completes tournament immediately if Winners Champion wins Grand Finals Match 1', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 5);

    // Manually simulate reaching Grand Finals
    const gf = matches.find((m) => m.code === 'GF-1')!;
    gf.player1.player = players[0]; // Winners champ
    gf.player2.player = players[1]; // Losers champ
    gf.status = 'READY';

    // Winners champ wins Match 1: 5-3
    const res = recordMatchScore(matches, gf.id, 5, 3, tournament);
    expect(res.tournamentUpdated?.status).toBe('COMPLETED');
    expect(res.tournamentUpdated?.championId).toBe(players[0].id);
  });

  it('triggers Grand Finals Reset if Losers Champion wins Match 1', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 5);

    const gf = matches.find((m) => m.code === 'GF-1')!;
    gf.player1.player = players[0]; // Winners champ
    gf.player2.player = players[1]; // Losers champ
    gf.status = 'READY';

    // Losers champ wins Match 1: 5-2!
    const res = recordMatchScore(matches, gf.id, 2, 5, tournament);

    // Tournament is NOT completed yet! Both players have 1 loss.
    expect(res.tournamentUpdated?.status).toBeUndefined();

    // GF-RESET match should now be armed and READY!
    const resetMatch = matches.find((m) => m.code === 'GF-RESET')!;
    expect(resetMatch.status).toBe('READY');
    expect(resetMatch.player1.player?.id).toBe(players[0].id);
    expect(resetMatch.player2.player?.id).toBe(players[1].id);

    // Play the Sudden Death Reset: Player 1 wins 5-4
    const resetRes = recordMatchScore(matches, resetMatch.id, 5, 4, tournament);
    expect(resetRes.tournamentUpdated?.status).toBe('COMPLETED');
    expect(resetRes.tournamentUpdated?.championId).toBe(players[0].id);
  });
});

describe('Real-Time Live Scoring Engine', () => {
  it('updates live rack scores and transitions match to IN_PROGRESS without concluding', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 5);

    const match = matches[0];
    expect(match.status).toBe('READY');
    expect(match.player1.score).toBe(0);
    expect(match.player2.score).toBe(0);

    // Live update: Player 1 wins first rack (1-0)
    const updated = updateMatchLiveScore(matches, match.id, 1, 0);
    expect(updated.player1.score).toBe(1);
    expect(updated.player2.score).toBe(0);
    expect(updated.status).toBe('IN_PROGRESS');
    expect(updated.startTime).toBeDefined();

    // Match is still NOT completed and winner is not set
    expect(updated.status).not.toBe('COMPLETED');
    expect(updated.player1.isWinner).toBe(false);
    expect(updated.player2.isWinner).toBe(false);

    // Live update: Player 2 ties it up (1-1)
    const updatedTied = updateMatchLiveScore(matches, match.id, 1, 1);
    expect(updatedTied.player1.score).toBe(1);
    expect(updatedTied.player2.score).toBe(1);
    expect(updatedTied.status).toBe('IN_PROGRESS');
  });

  it('clamps negative scores to zero', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 5);

    const match = matches[0];
    const updated = updateMatchLiveScore(matches, match.id, -2, -5);
    expect(updated.player1.score).toBe(0);
    expect(updated.player2.score).toBe(0);
  });

  it('throws an error if match is not found', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 5);

    expect(() => {
      updateMatchLiveScore(matches, 'non-existent-id', 1, 0);
    }).toThrow('Match with ID "non-existent-id" not found in tournament bracket.');
  });
});

describe('Bar Tournament Walk-in Utilities', () => {
  it('parses bulk pasted roster text with lines and optional ratings', () => {
    const raw = `
      Shane Van Boening
      1. Joshua Filler, 835
      #3 Big Dave, SL 5
      Sarah Miller
    `;
    const players = parseRosterText(raw);
    expect(players.length).toBe(4);
    expect(players[0].name).toBe('Shane Van Boening');
    expect(players[0].seed).toBe(1);

    expect(players[1].name).toBe('Joshua Filler');
    expect(players[1].fargoRate).toBe(835);
    expect(players[1].seed).toBe(2);

    expect(players[2].name).toBe('Big Dave');
    expect(players[2].skillLevel).toBe(5);
    expect(players[2].seed).toBe(3);

    expect(players[3].name).toBe('Sarah Miller');
    expect(players[3].seed).toBe(4);
  });

  it('shuffles players randomly and re-indexes seeds', () => {
    const players = createMockPlayers(8);
    const shuffled = shufflePlayers(players);
    expect(shuffled.length).toBe(8);
    // All seed numbers should be 1..8
    const seeds = shuffled.map((p) => p.seed);
    expect(seeds.sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    // Every player should still be present
    const ids = shuffled.map((p) => p.id).sort();
    expect(ids).toEqual(players.map((p) => p.id).sort());
  });
});

describe('30-Player Default Tournament Scenario', () => {
  it('has at least 30 authentic demo pool players in roster', () => {
    expect(DEFAULT_DEMO_PLAYERS.length).toBeGreaterThanOrEqual(30);
    expect(DEFAULT_30_DEMO_PLAYERS.length).toBe(30);
    expect(DEFAULT_30_DEMO_PLAYERS[0].name).toBe('Shane Van Boening');
    expect(DEFAULT_30_DEMO_PLAYERS[29].name).toBe('Bernie Regalario');
  });

  it('generates a 32-slot double elimination bracket with 2 BYEs for 30 players', () => {
    const players = createMockPlayers(30);
    const tournament: Tournament = {
      id: 'tourney-30-default',
      name: 'TableRun 8-BALL 30-Player Open',
      format: 'DOUBLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 3,
      handicapType: 'NONE',
      status: 'IN_PROGRESS',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
    };

    const { matches, winnersRounds, losersRounds, finalsRound } = generateDoubleEliminationBracket(
      tournament.id,
      players,
      tournament.defaultRaceTo
    );

    // Winners rounds: 32 -> 16 -> 8 -> 4 -> 2 -> 1 (5 rounds)
    expect(winnersRounds.length).toBe(5);
    // Losers rounds: 2 * (5 - 1) = 8 rounds
    expect(losersRounds.length).toBe(8);
    expect(finalsRound).toBeDefined();

    // In Round 1, 30 players in 32 slots yield 2 BYEs
    const w1Matches = matches.filter((m) => m.bracketType === 'WINNERS' && m.round === 1);
    expect(w1Matches.length).toBe(16);

    const byeMatches = w1Matches.filter((m) => m.status === 'BYE');
    expect(byeMatches.length).toBe(2);

    // Default race to 3 is configured on all matches, and non-BYE matches are READY
    const readyMatches = w1Matches.filter((m) => m.status === 'READY');
    expect(readyMatches.length).toBe(14);
    expect(readyMatches[0].player1.raceTo).toBe(3);
    expect(readyMatches[0].player2.raceTo).toBe(3);
  });
});

describe('ADR-018: Pre-Match Manual Placement & Roster Management', () => {
  it('swaps two active competitors between two Round 1 matches', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);

    const r1Matches = matches.filter((m) => m.round === 1);
    const match1 = r1Matches[0];
    const match2 = r1Matches[1];

    const initialM1P1 = match1.player1.player!;
    const initialM2P2 = match2.player2.player!;

    const result = swapRound1Participants(matches, match1.id, 1, match2.id, 2);

    expect(result.success).toBe(true);
    expect(match1.player1.player?.id).toBe(initialM2P2.id);
    expect(match2.player2.player?.id).toBe(initialM1P1.id);
    expect(match1.status).toBe('READY');
    expect(match2.status).toBe('READY');
  });

  it('swaps an active player with a BYE slot and recalculates downstream Round 2 advancement', () => {
    // 7 players in an 8-slot bracket yields 1 BYE in Round 1
    const players = createMockPlayers(7);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);

    const r1Matches = matches.filter((m) => m.round === 1);
    // Find the match that has a BYE
    const byeMatch = r1Matches.find((m) => m.player1.isBye || m.player2.isBye)!;
    const byeSlot: 1 | 2 = byeMatch.player1.isBye ? 1 : 2;
    const initialAdvancingPlayer = (byeSlot === 1 ? byeMatch.player2.player : byeMatch.player1.player)!;

    // Target Round 2 match should have this advancing player
    const r2TargetMatch = matches.find((m) => m.id === byeMatch.nextMatchId)!;
    const initialAdvancingSlot = byeMatch.nextMatchSlot === 1 ? r2TargetMatch.player1.player : r2TargetMatch.player2.player;
    expect(initialAdvancingSlot?.id).toBe(initialAdvancingPlayer.id);

    // Pick a non-bye match
    const fullMatch = r1Matches.find((m) => !m.player1.isBye && !m.player2.isBye)!;

    // Swap the BYE slot with fullMatch Player 1
    const swapResult = swapRound1Participants(matches, byeMatch.id, byeSlot, fullMatch.id, 1);
    expect(swapResult.success).toBe(true);

    // fullMatch now has the BYE, so its other player should advance!
    expect(fullMatch.player1.isBye).toBe(true);
    expect(fullMatch.status).toBe('BYE');
    expect(fullMatch.winnerId).toBe(fullMatch.player2.player!.id);

    // byeMatch now has two real players and must be READY (no longer a BYE)
    expect(byeMatch.player1.isBye).toBe(false);
    expect(byeMatch.player2.isBye).toBe(false);
    expect(byeMatch.status).toBe('READY');
  });

  it('rejects swapping a slot with itself', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);
    const m1 = matches.find((m) => m.round === 1)!;

    const result = swapRound1Participants(matches, m1.id, 1, m1.id, 1);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Cannot swap a slot with itself');
  });

  it('rejects swapping if either match is already completed or in progress', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);
    const m1 = matches.find((m) => m.round === 1 && m.matchNumber === 1)!;
    const m2 = matches.find((m) => m.round === 1 && m.matchNumber === 2)!;

    m1.status = 'IN_PROGRESS';
    m1.player1.score = 2;

    const result = swapRound1Participants(matches, m1.id, 1, m2.id, 1);
    expect(result.success).toBe(false);
    expect(result.error).toContain('already commenced');
  });

  it('rejects swapping on non-Round 1 matches', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);
    const mRound2 = matches.find((m) => m.round === 2)!;
    const mRound1 = matches.find((m) => m.round === 1)!;

    const result = swapRound1Participants(matches, mRound2.id, 1, mRound1.id, 1);
    expect(result.success).toBe(false);
    expect(result.error).toContain('strictly limited to Round 1 matches');
  });

  it('swaps unstarted Round 2+ slots within the same round and allows direct slot assignment', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);
    const r2Matches = matches.filter((m) => m.round === 2);
    expect(r2Matches.length).toBe(2);

    // Populate Round 2 slots as if Round 1 completed
    r2Matches[0].player1.player = players[0];
    r2Matches[0].player2.player = players[2];
    r2Matches[0].status = 'READY';
    r2Matches[1].player1.player = players[4];
    r2Matches[1].player2.player = players[6];
    r2Matches[1].status = 'READY';

    const swapRes = swapMatchParticipants(matches, r2Matches[0].id, 2, r2Matches[1].id, 1);
    expect(swapRes.success).toBe(true);
    expect(r2Matches[0].player2.player?.id).toBe(players[4].id);
    expect(r2Matches[1].player1.player?.id).toBe(players[2].id);

    // Direct slot override assigns any roster player into Round 2
    const assignRes = assignMatchParticipantSlot(matches, players, r2Matches[0].id, 2, players[7].id, false);
    expect(assignRes.success).toBe(true);
    expect(r2Matches[0].player2.player?.id).toBe(players[7].id);
    expect(r2Matches[0].status).toBe('READY');
  });

  it('substitutes an unplayed player with a new walk-in competitor', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);

    const oldPlayer = players[0];
    const subResult = substituteTournamentPlayer(players, matches, oldPlayer.id, {
      name: 'Walk-In Challenger',
      fargoRate: 640,
    });

    expect(subResult.success).toBe(true);
    expect(players[0].name).toBe('Walk-In Challenger');
    expect(players[0].fargoRate).toBe(640);

    // Verify unplayed match slot was updated
    const m1 = matches.find((m) => m.round === 1 && m.matchNumber === 1)!;
    expect(m1.player1.player?.name).toBe('Walk-In Challenger');
    expect(m1.player1.player?.id).toBe(players[0].id);
  });

  it('rejects substituting a player who has already played', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);

    const m1 = matches.find((m) => m.round === 1 && m.matchNumber === 1)!;
    m1.status = 'COMPLETED';
    m1.player1.score = 3;
    m1.player2.score = 1;
    m1.winnerId = m1.player1.player!.id;

    const subResult = substituteTournamentPlayer(players, matches, m1.player1.player!.id, {
      name: 'Too Late Substitute',
    });

    expect(subResult.success).toBe(false);
    expect(subResult.error).toContain('already commenced or completed matches');
  });

  it('updates player roster details and synchronizes all bracket matches', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('SINGLE_ELIMINATION');
    const { matches } = generateSingleEliminationBracket(tournament.id, players, 3);

    const targetPlayer = players[1];
    const updateResult = updatePlayerRosterDetails(players, matches, targetPlayer.id, {
      name: 'Corrected Name',
      nickname: 'The Ghost',
      fargoRate: 725,
    });

    expect(updateResult.success).toBe(true);
    expect(targetPlayer.name).toBe('Corrected Name');
    expect(targetPlayer.nickname).toBe('The Ghost');
    expect(targetPlayer.fargoRate).toBe(725);

    // Verify match slot sync
    const match = matches.find(
      (m) => m.player1.player?.id === targetPlayer.id || m.player2.player?.id === targetPlayer.id
    )!;
    const participant = match.player1.player?.id === targetPlayer.id ? match.player1.player : match.player2.player;
    expect(participant?.name).toBe('Corrected Name');
    expect(participant?.nickname).toBe('The Ghost');
  });

  it('filters Edit Players to active bracket lane without table duplicates and detects Winners pre-final standings', () => {
    const players = createMockPlayers(4);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 3);

    const r1 = matches.filter((m) => m.bracketType === 'WINNERS' && m.round === 1);
    expect(r1).toHaveLength(2);
    expect(isWinnersPreFinalReached(matches)).toBe(true);

    // Complete R1-M1 so its loser drops to LOSERS (1 loss)
    const r1m1 = r1[0];
    recordMatchScore(matches, r1m1.id, 3, 0, tournament);
    const loserId = r1m1.player2.player!.id;

    // R1-M2 is still pending; slot 1 cannot pick players assigned to other pending matches or losers
    const r1m2 = r1[1];
    const r1m2Slot1Options = getEligibleSlotPlayers(matches, players, r1m2, 1, 'DOUBLE_ELIMINATION');
    expect(r1m2Slot1Options.map((p) => p.id)).toContain(r1m2.player1.player!.id);
    expect(r1m2Slot1Options.map((p) => p.id)).not.toContain(loserId);
    expect(r1m2Slot1Options.map((p) => p.id)).not.toContain(r1m2.player2.player!.id);

    const standings = getWinnersBracketStandings(matches, players);
    expect(standings.some((s) => s.playerId === loserId)).toBe(false);
    expect(standings.some((s) => s.playerId === r1m1.player1.player!.id)).toBe(true);
  });

  it('auto-advances surviving player when a slot is assigned BYE via assignMatchParticipantSlot', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 3);

    // Complete L1-M2 or simulate L2-M2 having player 1 and BYE in slot 2
    const l2m2 = matches.find((m) => m.code === 'L2-M2')!;
    const p1 = players[6];
    assignMatchParticipantSlot(matches, players, l2m2.id, 1, p1.id, false);
    const res = assignMatchParticipantSlot(matches, players, l2m2.id, 2, null, true);
    expect(res.success).toBe(true);
    expect(l2m2.status).toBe('BYE');
    expect(l2m2.winnerId).toBe(p1.id);

    const nextL = matches.find((m) => m.id === l2m2.nextMatchId)!;
    expect(nextL.player2.player?.id).toBe(p1.id);
  });

  it('alternates readyQueue between LOSERS and WINNERS matches (LOSERS first)', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 3);

    // Complete all W1 matches so L1-M1, L1-M2, W2-M1, W2-M2 are all ready at once
    const w1 = matches.filter((m) => m.bracketType === 'WINNERS' && m.round === 1);
    for (const m of w1) {
      recordMatchScore(matches, m.id, 3, 0, tournament);
    }

    const queue = filterReadyQueue(matches);
    expect(queue.map((m) => m.bracketType)).toEqual(['LOSERS', 'WINNERS', 'LOSERS', 'WINNERS']);
  });

  it('allows recordMatchScore to finalize and advance a match with a BYE slot', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 3);

    const l2m2 = matches.find((m) => m.code === 'L2-M2')!;
    const p1 = players[6];
    l2m2.player1.player = p1;
    l2m2.player2.player = null;
    l2m2.player2.isBye = true;
    l2m2.status = 'IN_PROGRESS';

    const res = recordMatchScore(matches, l2m2.id, 3, 0, tournament);
    expect(res.match.status).toBe('COMPLETED');
    expect(res.match.winnerId).toBe(p1.id);

    const l3m1 = matches.find((m) => m.id === l2m2.nextMatchId)!;
    expect(l3m1.player2.player?.id).toBe(p1.id);
  });

  it('syncCompletedFeeders repairs missing Losers Finals slot 2 from completed Winners Finals', () => {
    const players = createMockPlayers(8);
    const tournament = createMockTournament('DOUBLE_ELIMINATION');
    const { matches } = generateDoubleEliminationBracket(tournament.id, players, 3);

    const wf = matches.find((m) => m.bracketType === 'WINNERS' && m.round === 3)!;
    wf.player1.player = players[0];
    wf.player2.player = players[1];
    recordMatchScore(matches, wf.id, 3, 1, tournament);

    // Simulate missing downstream slot on L4-M1
    const lf = matches.find((m) => m.code === 'L4-M1')!;
    lf.player2.player = null;
    lf.status = 'PENDING';

    const repaired = syncCompletedFeeders(matches);
    expect(repaired.some((m) => m.id === lf.id)).toBe(true);
    expect((lf.player2.player as Player | null)?.id).toBe(players[1].id);
  });
});
