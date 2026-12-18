/**
 * @file tableStore.test.ts
 * @description Unit tests for venue table allocation and drag-and-drop assignment store.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { nextTick } from 'vue';
import { useBracketStore } from '../bracketStore';
import { useTableStore } from '../tableStore';

const realSetTimeout = globalThis.setTimeout.bind(globalThis);

/** Lets the table watcher and its async auto-assign settle (Vue flush + microtasks). */
async function settle(): Promise<void> {
  await nextTick();
  await new Promise((resolve) => realSetTimeout(resolve, 0));
}

describe('Table Allocation Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // Most tests drive assignment manually; the auto-assign tests switch it back on.
    useTableStore().autoAssignEnabled = false;
  });

  it('defaults auto-assign to ON and fills tables when a tournament starts', async () => {
    setActivePinia(createPinia());
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    expect(tableStore.autoAssignEnabled).toBe(true);

    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3);
    await settle();

    expect(tableStore.activeTables.length).toBe(4);
    expect(bracketStore.readyQueue.length).toBe(0);
  });

  it('initializes default venue tables with 9ft regulation sizes', () => {
    const tableStore = useTableStore();
    expect(tableStore.tables.length).toBeGreaterThanOrEqual(6);
    expect(tableStore.openTableCount).toBeGreaterThanOrEqual(6);
    tableStore.tables.forEach((table) => {
      expect(table.size).toBe('9ft');
    });
  });

  it('assigns a ready match to an available table', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const readyMatch = bracketStore.readyQueue[0];
    expect(readyMatch).toBeDefined();

    const targetTable = tableStore.tables[0];
    expect(targetTable.status).toBe('AVAILABLE');

    const success = await tableStore.assignMatchToTable(targetTable.id, readyMatch.id);
    expect(success).toBe(true);

    // Verify table updated
    expect(targetTable.status).toBe('IN_MATCH');
    expect(targetTable.currentMatchId).toBe(readyMatch.id);

    // Verify match updated
    expect(readyMatch.tableId).toBe(targetTable.id);
    expect(readyMatch.tableName).toBe(targetTable.name);
    expect(readyMatch.status).toBe('ASSIGNED');
  });

  it('unassigns an active table and returns match to READY', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const readyMatch = bracketStore.readyQueue[0];
    const targetTable = tableStore.tables[0];

    await tableStore.assignMatchToTable(targetTable.id, readyMatch.id);
    expect(targetTable.status).toBe('IN_MATCH');

    await tableStore.unassignTable(targetTable.id);
    expect(targetTable.status).toBe('AVAILABLE');
    expect(targetTable.currentMatchId).toBeNull();
    expect(readyMatch.tableId).toBeNull();
    expect(readyMatch.status).toBe('READY');
  });

  it('auto-assigns ready matches to open tables', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const initialReadyCount = bracketStore.readyQueue.length;
    expect(initialReadyCount).toBeGreaterThan(0);

    const assignedCount = await tableStore.autoAssignReadyMatches();
    expect(assignedCount).toBe(initialReadyCount);

    expect(bracketStore.readyQueue.length).toBe(0);
    expect(tableStore.activeTables.length).toBe(initialReadyCount);
  });

  it('controls Table Quick View focus and expands shelf', () => {
    const tableStore = useTableStore();
    expect(tableStore.isDockExpanded).toBe(false);
    expect(tableStore.selectedTableId).toBeNull();
    expect(tableStore.selectedTable).toBeNull();

    tableStore.openTableQuickView('tbl-2');
    expect(tableStore.isDockExpanded).toBe(true);
    expect(tableStore.selectedTableId).toBe('tbl-2');
    expect(tableStore.selectedTable?.id).toBe('tbl-2');

    tableStore.closeTableQuickView();
    expect(tableStore.selectedTableId).toBeNull();
    expect(tableStore.selectedTable).toBeNull();
  });

  it('transfers an active match from one table to another available table', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const readyMatch = bracketStore.readyQueue[0];
    const sourceTable = tableStore.tables[0];
    const destTable = tableStore.tables[1];

    await tableStore.assignMatchToTable(sourceTable.id, readyMatch.id);
    expect(sourceTable.status).toBe('IN_MATCH');
    expect(destTable.status).toBe('AVAILABLE');

    const success = await tableStore.moveMatchToTable(sourceTable.id, destTable.id);
    expect(success).toBe(true);

    expect(sourceTable.status).toBe('AVAILABLE');
    expect(sourceTable.currentMatchId).toBeNull();
    expect(destTable.status).toBe('IN_MATCH');
    expect(destTable.currentMatchId).toBe(readyMatch.id);
    expect(readyMatch.tableId).toBe(destTable.id);
    expect(readyMatch.tableName).toBe(destTable.name);
  });

  it('automatically frees a table when its active match completes', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    tableStore.autoAssignEnabled = true;
    const readyMatch = bracketStore.readyQueue[0];
    const targetTable = tableStore.tables[0];

    // Assign match to table
    await tableStore.assignMatchToTable(targetTable.id, readyMatch.id);
    expect(targetTable.status).toBe('IN_MATCH');
    expect(tableStore.openTableCount).toBe(tableStore.tables.length - 1);

    // Score the match to completion
    await bracketStore.submitMatchScore(readyMatch.id, 5, 2);
    await settle();

    // The completed match must no longer occupy any table
    expect(readyMatch.status).toBe('COMPLETED');
    expect(tableStore.tables.some((t) => t.currentMatchId === readyMatch.id)).toBe(false);
    // The other waiting Round 1 match is immediately given the freed table
    expect(tableStore.activeTables.length).toBe(1);
  });

  it('auto-assigns next winners AND losers matches as soon as tables free up', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    tableStore.autoAssignEnabled = true;

    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3);
    await tableStore.autoAssignReadyMatches(); // 4 Round-1 matches on 4 tables
    expect(tableStore.activeTables.length).toBe(4);

    const [m1, m2, m3, m4] = bracketStore.matches.filter(
      (m) => m.bracketType === 'WINNERS' && m.round === 1
    );
    for (const m of [m1, m2, m3, m4]) {
      await bracketStore.submitMatchScore(m.id, 3, 1);
      await settle();
    }

    // Next-round matches (Winners R2 + Losers R1) should already be on tables
    const onTable = bracketStore.matches.filter(
      (m) => m.tableId && (m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS')
    );
    expect(onTable.some((m) => m.bracketType === 'WINNERS' && m.round === 2)).toBe(true);
    expect(onTable.some((m) => m.bracketType === 'LOSERS')).toBe(true);
  });

  it('keeps auto-assign available whenever free tables and ready matches exist', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 8, '9-BALL', 5);
    tableStore.autoAssignEnabled = true;
    // Initially 4 matches ready, 6 tables available
    expect(bracketStore.readyQueue.length).toBe(4);
    expect(tableStore.openTableCount).toBe(6);

    // Auto-assign the 4 matches
    await tableStore.autoAssignReadyMatches();
    expect(bracketStore.readyQueue.length).toBe(0);
    expect(tableStore.openTableCount).toBe(2);

    // Complete match 1 (Round 1 Match 1)
    const match1 = bracketStore.matches[0];
    await bracketStore.submitMatchScore(match1.id, 5, 3);

    // Complete match 2 (Round 1 Match 2) - this advances both winners to Round 2 Match 1!
    const match2 = bracketStore.matches[1];
    await bracketStore.submitMatchScore(match2.id, 5, 1);
    await settle();

    // Freed tables were refilled automatically: Round 2 Match 1 is on a table, queue is drained
    expect(bracketStore.readyQueue.length).toBe(0);
    const round2 = bracketStore.matches.find((m) => m.round === 2 && m.matchNumber === 1)!;
    expect(round2.tableId).toBeTruthy();
    expect(round2.status).toBe('ASSIGNED');
  });

  it('prompts the director when a table opens and autoAssign is turned off', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    tableStore.autoAssignEnabled = false;

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const readyMatch = bracketStore.readyQueue[0];
    const targetTable = tableStore.tables[0];

    // Assign match to table
    await tableStore.assignMatchToTable(targetTable.id, readyMatch.id);
    expect(targetTable.status).toBe('IN_MATCH');
    tableStore.closePrompt();

    // Score the match to completion so the table is released
    await bracketStore.submitMatchScore(readyMatch.id, 5, 2);
    await settle();

    // Table is freed, but autoAssign is OFF: director should be prompted
    expect(targetTable.status).toBe('AVAILABLE');
    expect(tableStore.isPromptOpen).toBe(true);
    expect(tableStore.promptTableId).toBe(targetTable.id);

    // Closing prompt clears state
    tableStore.closePrompt();
    expect(tableStore.isPromptOpen).toBe(false);
    expect(tableStore.promptTableId).toBeNull();
  });

  it('prompts the director when a table is manually unassigned with waiting ready matches', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    tableStore.autoAssignEnabled = false;

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const readyMatch = bracketStore.readyQueue[0];
    const targetTable = tableStore.tables[0];

    await tableStore.assignMatchToTable(targetTable.id, readyMatch.id);
    tableStore.closePrompt();

    // Manually release table
    await tableStore.unassignTable(targetTable.id);

    expect(tableStore.isPromptOpen).toBe(true);
    expect(tableStore.promptTableId).toBe(targetTable.id);
  });

  it('auto-assigns a queued ready match when addNextTable is called with autoAssignEnabled', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    tableStore.autoAssignEnabled = true;

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 16, '9-BALL', 5);
    await settle();

    // All initial tables should be occupied while ready matches still remain in queue
    const initialCount = tableStore.tables.length;
    expect(bracketStore.readyQueue.length).toBeGreaterThan(0);

    const newTable = await tableStore.addNextTable();
    await settle();

    expect(tableStore.tables.length).toBe(initialCount + 1);
    expect(newTable.status).toBe('IN_MATCH');
    expect(newTable.currentMatchId).toBeTruthy();
  });

  it('releases an active match and re-assigns it to another open table when removeTable is called', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    tableStore.autoAssignEnabled = true;

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    await settle();

    // Ensure at least 2 tables exist and 1 match is running on table 0
    const firstTable = tableStore.tables[0];
    const displacedMatchId = firstTable.currentMatchId;
    expect(displacedMatchId).toBeTruthy();

    // Free table 1 if it is occupied, or add a fresh open table so an open table exists
    const extraTable = await tableStore.addNextTable();
    await settle();
    if (extraTable.status === 'IN_MATCH') {
      tableStore.autoAssignEnabled = false;
      await tableStore.unassignTable(extraTable.id);
      tableStore.autoAssignEnabled = true;
    }

    await tableStore.removeTable(firstTable.id);
    await settle();

    expect(tableStore.tables.some((t) => t.id === firstTable.id)).toBe(false);
    const reassigned = tableStore.tables.find((t) => t.currentMatchId === displacedMatchId);
    expect(reassigned).toBeDefined();
    expect(reassigned?.status).toBe('IN_MATCH');
  });
});


