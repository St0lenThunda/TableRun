/**
 * @file sundayTourney112926.test.ts
 * @description Replays "Champs tourney 11/29/26" (10-player Double Elimination, race to 3)
 * through Winners Semifinals and Losers Round 3, then verifies Pot Manager chop completion.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../../src/stores/bracketStore';
import { usePayoutStore } from '../../src/stores/payoutStore';
import type { Match, Player } from '../../src/types/bracket';

function findReadyMatchByPlayers(matches: Match[], nameA: string, nameB: string): Match {
  const found = matches.find((m) => {
    const p1 = m.player1.player?.name;
    const p2 = m.player2.player?.name;
    return (
      m.status !== 'COMPLETED' &&
      ((p1 === nameA && p2 === nameB) || (p1 === nameB && p2 === nameA))
    );
  });
  if (!found) {
    throw new Error(`Expected active match between ${nameA} and ${nameB}`);
  }
  return found;
}

async function scoreByNames(
  bracketStore: ReturnType<typeof useBracketStore>,
  winnerName: string,
  loserName: string,
  winnerScore: number,
  loserScore: number,
): Promise<void> {
  const match = findReadyMatchByPlayers(bracketStore.matches, winnerName, loserName);
  const isP1Winner = match.player1.player?.name === winnerName;
  const s1 = isP1Winner ? winnerScore : loserScore;
  const s2 = isP1Winner ? loserScore : winnerScore;
  await bracketStore.submitMatchScore(match.id, s1, s2);
}

describe('Champs tourney 11/29/26 Simulation & Pot Split', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('replays the 10-player bracket from 11/29/26 and completes via Mic & Bud pot split', async () => {
    const bracketStore = useBracketStore();
    const payoutStore = usePayoutStore();

    const seedNames = [
      'Davie',    // 1
      'Chris',    // 2
      'Mic',      // 3
      'Bud',      // 4
      'Paul',     // 5
      'Kyle',     // 6
      'Bridgett', // 7
      'Travis',   // 8
      'Dustin',   // 9
      'Rainey',   // 10
    ];

    const customPlayers: Player[] = seedNames.map((name, idx) => ({
      id: `p-${idx + 1}`,
      name,
      seed: idx + 1,
    }));

    await bracketStore.createNewTournament({
      name: 'Champs tourney 11/29/26',
      format: 'DOUBLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 3,
      trackFinancials: true,
      entryFee: 14,
      customPlayers,
    });
    payoutStore.updateConfig({ entryFee: 14 });

    // Winners Round 1
    await scoreByNames(bracketStore, 'Travis', 'Dustin', 3, 2);
    await scoreByNames(bracketStore, 'Rainey', 'Bridgett', 3, 1);

    // Winners Round 2
    await scoreByNames(bracketStore, 'Travis', 'Davie', 3, 0);
    await scoreByNames(bracketStore, 'Bud', 'Paul', 3, 1);
    await scoreByNames(bracketStore, 'Chris', 'Rainey', 3, 2);
    await scoreByNames(bracketStore, 'Mic', 'Kyle', 3, 0);

    // Losers Round 1
    await scoreByNames(bracketStore, 'Dustin', 'Kyle', 3, 2);
    await scoreByNames(bracketStore, 'Bridgett', 'Paul', 3, 2);

    // Winners Round 3
    await scoreByNames(bracketStore, 'Bud', 'Travis', 3, 1);
    await scoreByNames(bracketStore, 'Mic', 'Chris', 3, 2);

    // Losers Round 2
    await scoreByNames(bracketStore, 'Dustin', 'Rainey', 3, 2);
    await scoreByNames(bracketStore, 'Davie', 'Bridgett', 3, 1);

    // Winners Semifinals
    await scoreByNames(bracketStore, 'Mic', 'Bud', 3, 1);

    // TableRun's True Double Elimination cross-drops W3 losers opposite L2 winners:
    // Travis vs Davie (or Dustin) — score Travis winning his Losers R3 match
    const travisLosersMatch = bracketStore.matches.find(
      (m) =>
        m.bracketType === 'LOSERS' &&
        m.status !== 'COMPLETED' &&
        (m.player1.player?.name === 'Travis' || m.player2.player?.name === 'Travis'),
    );
    expect(travisLosersMatch).toBeDefined();
    const travisOpp =
      travisLosersMatch!.player1.player?.name === 'Travis'
        ? travisLosersMatch!.player2.player!.name
        : travisLosersMatch!.player1.player!.name;
    await scoreByNames(bracketStore, 'Travis', travisOpp, 3, 1);

    // Verify Finals (GF-1) has Mic waiting, and Losers R6 has Bud waiting
    const gf1 = bracketStore.matches.find((m) => m.code === 'GF-1');
    expect(gf1?.player1.player?.name).toBe('Mic');
    expect(gf1?.player2.player).toBeNull();

    // 5 players remain alive (1 loss or fewer) before the split
    expect(payoutStore.chopEligiblePlayers.map((p) => p.playerName)).toContain('Mic');
    expect(payoutStore.chopEligiblePlayers.map((p) => p.playerName)).toContain('Bud');
    expect(payoutStore.chopEligiblePlayers).toHaveLength(5);

    // Advance Bud to GF-1 (remaining Losers matches conceded/forfeited)
    const otherL3 = bracketStore.matches.find(
      (m) => m.bracketType === 'LOSERS' && m.status === 'READY' && m.player1.player && m.player2.player,
    );
    if (otherL3) {
      await bracketStore.submitMatchScore(otherL3.id, 3, 0);
    }
    const l4 = bracketStore.matches.find(
      (m) => m.bracketType === 'LOSERS' && m.status === 'READY' && m.player1.player && m.player2.player,
    );
    if (l4) {
      await scoreByNames(bracketStore, 'Travis', l4.player1.player?.name === 'Travis' ? l4.player2.player!.name : l4.player1.player!.name, 3, 0);
    }
    await scoreByNames(bracketStore, 'Bud', 'Travis', 3, 0);

    expect(gf1?.player1.player?.name).toBe('Mic');
    expect(gf1?.player2.player?.name).toBe('Bud');
    expect(payoutStore.verifiedPlacements[3]?.[0]?.name).toBe('Travis');
    expect(payoutStore.chopEligiblePlayers.map((p) => p.playerName)).toEqual(['Mic', 'Bud']);

    // Mic & Bud split the $140 net pot via Position Weighted chop (62/38 -> $85 / $55 rounded to $5)
    payoutStore.executeChop('POSITION_WEIGHTED');
    expect(payoutStore.chopAgreement?.isActive).toBe(true);
    expect(payoutStore.chopAgreement?.remainingPot).toBe(140);
    expect(payoutStore.chopAgreement?.players.map((p) => p.playerName)).toEqual(['Mic', 'Bud']);
    expect(payoutStore.chopAgreement?.players.map((p) => p.finalAmount)).toEqual([85, 55]);

    for (const entry of payoutStore.chopAgreement?.players ?? []) {
      await payoutStore.toggleChopPlayerPaid(entry.playerId);
    }

    expect(bracketStore.activeTournament?.status).toBe('COMPLETED');
    expect(gf1?.tableId).toBeNull();
  });
});
