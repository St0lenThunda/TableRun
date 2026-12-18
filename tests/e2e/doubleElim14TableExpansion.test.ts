/**
 * @file doubleElim14TableExpansion.test.ts
 * @description Replicates the 14-player Double Elimination tournament from the reference bracket,
 * starting with 3 tables, expanding to 4 tables midway through competition, and playing through
 * Grand Finals + Bracket Reset (GF-2) with Dave F winning the championship over medina.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../../src/stores/bracketStore';
import { useTableStore } from '../../src/stores/tableStore';
import { usePayoutStore } from '../../src/stores/payoutStore';
import type { Match, Player } from '../../src/types/bracket';

const settle = () => new Promise((r) => setTimeout(r, 25));

function findActiveMatchByPlayers(matches: Match[], nameA: string, nameB: string): Match {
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
  const match = findActiveMatchByPlayers(bracketStore.matches, winnerName, loserName);
  const isP1Winner = match.player1.player?.name === winnerName;
  const s1 = isP1Winner ? winnerScore : loserScore;
  const s2 = isP1Winner ? loserScore : winnerScore;
  await bracketStore.submitMatchScore(match.id, s1, s2);
  await settle();
}

describe('14-Player Double Elimination Table Expansion Replication (3 -> 4 Tables)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts on 3 tables, expands to 4 tables midway, and completes via GF-2 bracket reset', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    const payoutStore = usePayoutStore();

    tableStore.autoAssignEnabled = true;

    // Start the venue with 3 tables
    while (tableStore.tables.length > 3) {
      await tableStore.removeTable(tableStore.tables[tableStore.tables.length - 1].id);
    }
    expect(tableStore.tables).toHaveLength(3);

    const seedNames = [
      'Bill',    // 1
      'Dave E',  // 2
      'kyle',    // 3
      'Spanky',  // 4
      'Travis',  // 5
      'Dave F',  // 6
      'Mike',    // 7
      'Craig',   // 8
      'Tyler D', // 9
      'medina',  // 10
      'Tony',    // 11
      'Davie',   // 12
      'logan',   // 13
      'Dustin',  // 14
    ];

    const customPlayers: Player[] = seedNames.map((name, idx) => ({
      id: `p-${idx + 1}`,
      name,
      seed: idx + 1,
    }));

    await bracketStore.createNewTournament({
      name: '14-Player Double Elim (3 -> 4 Tables)',
      format: 'DOUBLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 2,
      trackFinancials: false,
      customPlayers,
    });
    await settle();

    // All 3 initial tables should be auto-assigned with Round 1 matches
    expect(tableStore.tables).toHaveLength(3);
    expect(tableStore.activeTables).toHaveLength(3);
    expect(bracketStore.readyQueue.length).toBeGreaterThan(0);

    // Winners Round 1
    await scoreByNames(bracketStore, 'Tyler D', 'Craig', 2, 0);
    await scoreByNames(bracketStore, 'Spanky', 'logan', 2, 1);
    await scoreByNames(bracketStore, 'Davie', 'Travis', 2, 1);
    await scoreByNames(bracketStore, 'medina', 'Mike', 2, 0);
    await scoreByNames(bracketStore, 'Dustin', 'kyle', 2, 1);
    await scoreByNames(bracketStore, 'Dave F', 'Tony', 2, 0);

    // Winners Round 2
    await scoreByNames(bracketStore, 'Tyler D', 'Bill', 2, 1);
    await scoreByNames(bracketStore, 'Spanky', 'Davie', 2, 1);
    await scoreByNames(bracketStore, 'medina', 'Dave E', 2, 0);
    await scoreByNames(bracketStore, 'Dave F', 'Dustin', 2, 1);

    // Losers Round 1
    await scoreByNames(bracketStore, 'Travis', 'logan', 2, 0);
    await scoreByNames(bracketStore, 'kyle', 'Tony', 3, 1);

    // MIDWAY: Venue opens a 4th table while Losers R2 & Winners R3 matches are queued
    expect(bracketStore.readyQueue.length).toBeGreaterThan(0);
    const fourthTable = await tableStore.addNextTable();
    await settle();

    expect(tableStore.tables).toHaveLength(4);
    expect(fourthTable.tableNumber).toBe(4);
    expect(fourthTable.status).toBe('IN_MATCH');
    expect(fourthTable.currentMatchId).toBeTruthy();

    // Losers Round 2 (in TableRun's cross-drop ordering, verify each active L2 pairing)
    await scoreByNames(bracketStore, 'Dustin', 'Craig', 2, 1);
    await scoreByNames(bracketStore, 'Travis', 'Dave E', 2, 0);
    await scoreByNames(bracketStore, 'Mike', 'Davie', 2, 1);
    await scoreByNames(bracketStore, 'Bill', 'kyle', 2, 0);

    // Winners Round 3 (Semifinals)
    await scoreByNames(bracketStore, 'Tyler D', 'Spanky', 2, 1);
    await scoreByNames(bracketStore, 'Dave F', 'medina', 2, 1);

    // Losers Round 3
    await scoreByNames(bracketStore, 'Travis', 'Dustin', 2, 0);
    await scoreByNames(bracketStore, 'Bill', 'Mike', 2, 0);

    // Losers Round 4 (TableRun's cross-drop pairs medina vs Travis and Spanky vs Bill)
    await scoreByNames(bracketStore, 'medina', 'Travis', 2, 1);
    await scoreByNames(bracketStore, 'Spanky', 'Bill', 2, 0);

    // Winners Finals (Round 4)
    await scoreByNames(bracketStore, 'Dave F', 'Tyler D', 2, 1);

    // Losers Round 5 (Losers Semifinals)
    await scoreByNames(bracketStore, 'medina', 'Spanky', 2, 0);

    // Losers Round 6 (Losers Finals)
    await scoreByNames(bracketStore, 'medina', 'Tyler D', 2, 1);

    // Grand Finals (GF-1): medina (from Losers) defeats Dave F (from Winners) -> triggers GF-2 reset!
    const gf1 = bracketStore.matches.find((m) => m.code === 'GF-1');
    expect(gf1?.player1.player?.name).toBe('Dave F');
    expect(gf1?.player2.player?.name).toBe('medina');
    await scoreByNames(bracketStore, 'medina', 'Dave F', 2, 0);

    // Grand Finals Bracket Reset (GF-RESET): Dave F defeats medina to win the tournament
    const gfReset = bracketStore.matches.find((m) => m.code === 'GF-RESET');
    expect(gfReset).toBeDefined();
    expect(gfReset?.status).not.toBe('BYE');
    await scoreByNames(bracketStore, 'Dave F', 'medina', 2, 0);
    expect(gfReset?.status).toBe('COMPLETED');

    // Verify final champion & placements
    expect(bracketStore.champion?.name).toBe('Dave F');
    expect(payoutStore.verifiedPlacements[1]?.[0]?.name).toBe('Dave F');
    expect(payoutStore.verifiedPlacements[2]?.[0]?.name).toBe('medina');
    expect(payoutStore.verifiedPlacements[3]?.[0]?.name).toBe('Tyler D');
    expect(payoutStore.verifiedPlacements[4]?.[0]?.name).toBe('Spanky');
  });
});
