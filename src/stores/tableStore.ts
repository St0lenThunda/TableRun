/**
 * @file tableStore.ts
 * @description Pinia state management store for Venue Billiard Tables and Match Allocation.
 * Manages physical pool tables, real-time match assignments, warmup timers,
 * and syncs with the local Dexie.js database.
 */

import { defineStore } from 'pinia';
import { ref, computed, watch } from 'vue';
import type { BilliardTable } from '../db';
import { db } from '../db';
import { useBracketStore } from './bracketStore';
import { logger } from '../utils/logger';

function createInitialVenueTables(): BilliardTable[] {
  return [
    { id: 'tbl-1', name: 'Table 1 (Diamond 9ft)', tableNumber: 1, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-2', name: 'Table 2 (Diamond 9ft)', tableNumber: 2, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-3', name: 'Table 3 (Gold Crown 9ft)', tableNumber: 3, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-4', name: 'Table 4 (Gold Crown 9ft)', tableNumber: 4, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-5', name: 'Table 5 (Diamond 9ft)', tableNumber: 5, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-6', name: 'Table 6 (Gold Crown 9ft)', tableNumber: 6, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  ];
}

export const useTableStore = defineStore('tables', () => {
  const bracketStore = useBracketStore();

  // ==========================================
  // STATE
  // ==========================================
  const tables = ref<BilliardTable[]>(createInitialVenueTables());
  // Default to collapsed for an uncluttered, pure-bracket experience (Option 5)
  const isDockExpanded = ref(false);
  const dragActivePayload = ref<{ type: 'TABLE' | 'MATCH'; id: string } | null>(null);
  /** Focused table for Quick View modal/popover */
  const selectedTableId = ref<string | null>(null);

  /**
   * Auto-assign master switch. Defaults to ON: ready matches are placed on open
   * tables automatically (at tournament start and whenever a table frees up).
   * Persisted so a director's OFF choice survives page refreshes.
   */
  const AUTO_ASSIGN_STORAGE_KEY = 'tablerun_auto_assign';
  const autoAssignEnabled = ref<boolean>(
    typeof localStorage === 'undefined' || localStorage.getItem(AUTO_ASSIGN_STORAGE_KEY) !== 'off'
  );

  /** Turns auto-assign on/off and remembers the choice. Turning it on fills open tables now. */
  function setAutoAssign(enabled: boolean): void {
    autoAssignEnabled.value = enabled;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTO_ASSIGN_STORAGE_KEY, enabled ? 'on' : 'off');
    }
    if (enabled && bracketStore.canEditMatches) {
      autoAssignReadyMatches().catch((err) => logger.error('Auto-assign on enable failed', err));
    }
  }

  // ==========================================
  // COMPUTED
  // ==========================================

  /** Tables ready for a match */
  const availableTables = computed(() => {
    return tables.value.filter((t) => t.status === 'AVAILABLE');
  });

  /** Tables currently running a match */
  const activeTables = computed(() => {
    return tables.value.filter((t) => t.status === 'IN_MATCH');
  });

  /** Count of open tables */
  const openTableCount = computed(() => availableTables.value.length);

  /** Currently selected table for Quick View */
  const selectedTable = computed(() => {
    if (!selectedTableId.value) return null;
    return tables.value.find((t) => t.id === selectedTableId.value) ?? null;
  });

  /** The match currently active on the selected table, if any */
  const selectedTableMatch = computed(() => {
    if (!selectedTable.value?.currentMatchId) return null;
    return bracketStore.matches.find((m) => m.id === selectedTable.value?.currentMatchId) ?? null;
  });

  // ==========================================
  // ACTIONS
  // ==========================================

  /**
   * Initializes venue tables from Dexie or seeds initial inventory.
   */
  async function initTables(): Promise<void> {
    try {
      const persisted = await db.billiardTables.toArray();
      if (persisted.length > 0) {
        tables.value = persisted.map((t) => ({
          ...t,
          name: t.name && t.name.trim() !== '' ? t.name : `Table ${t.tableNumber} (${t.size})`,
        }));
      } else {
        const initial = createInitialVenueTables();
        await db.billiardTables.bulkPut(initial);
        tables.value = initial;
      }
      logger.info(`Loaded ${tables.value.length} venue billiard tables.`);
    } catch (err) {
      logger.error('Failed to load tables from Dexie', err);
    }
  }

  /**
   * Assigns a ready tournament match to a specific billiard table.
   *
   * @param tableId - Target table ID
   * @param matchId - Target match ID
   */
  async function assignMatchToTable(tableId: string, matchId: string): Promise<boolean> {
    const table = tables.value.find((t) => t.id === tableId);
    if (!table) {
      logger.warn(`Cannot assign: Table "${tableId}" not found.`);
      return false;
    }

    const match = bracketStore.matches.find((m) => m.id === matchId);
    if (!match) {
      logger.warn(`Cannot assign: Match "${matchId}" not found.`);
      return false;
    }

    const resolvedTableName = table.name && table.name.trim() !== ''
      ? table.name
      : `Table ${table.tableNumber} (${table.size})`;
    table.name = resolvedTableName;

    // If table was running another match, detach it first
    if (table.currentMatchId && table.currentMatchId !== matchId) {
      const oldMatch = bracketStore.matches.find((m) => m.id === table.currentMatchId);
      if (oldMatch) {
        oldMatch.tableId = null;
        oldMatch.tableName = null;
        if (oldMatch.status === 'ASSIGNED' || oldMatch.status === 'IN_PROGRESS') {
          oldMatch.status = 'READY';
        }
      }
    }

    // Update match state
    match.tableId = table.id;
    match.tableName = resolvedTableName;
    match.status = 'ASSIGNED';
    match.startTime = new Date().toISOString();

    // Update table state
    table.status = 'IN_MATCH';
    table.currentMatchId = match.id;

    logger.info(`Assigned Match ${match.code} to ${resolvedTableName}`);

    // Persist to Dexie
    try {
      await db.billiardTables.put(table);
      await db.matches.put(match);
    } catch (err) {
      logger.error('Failed to persist table assignment to Dexie', err);
    }

    const p1 = match.player1.player?.name || 'TBD';
    const p2 = match.player2.player?.name || 'TBD';
    const tableLabel = table.name && table.name.trim() !== '' ? table.name : `Table ${table.tableNumber}`;
    bracketStore.notificationMessage = `${p1} vs ${p2} assigned to ${tableLabel} (${match.code})!`;
    return true;
  }

  /**
   * Releases a billiard table back to AVAILABLE status and frees the match.
   *
   * @param tableId - Target table ID
   */
  async function unassignTable(tableId: string): Promise<void> {
    const table = tables.value.find((t) => t.id === tableId);
    if (!table) return;

    if (table.currentMatchId) {
      const match = bracketStore.matches.find((m) => m.id === table.currentMatchId);
      if (match) {
        match.tableId = null;
        match.tableName = null;
        if (match.status === 'ASSIGNED' || match.status === 'IN_PROGRESS') {
          match.status = 'READY';
        }
        try {
          await db.matches.put(match);
        } catch (err) {
          logger.error('Failed to update match on table release', err);
        }
      }
    }

    table.status = 'AVAILABLE';
    table.currentMatchId = null;

    try {
      await db.billiardTables.put(table);
    } catch (err) {
      logger.error('Failed to update table in Dexie', err);
    }

    logger.info(`Table ${table.name} released to AVAILABLE.`);
  }

  /**
   * Resets all tables to AVAILABLE status and clears all match links.
   */
  async function resetAllTables(): Promise<void> {
    for (const table of tables.value) {
      table.status = 'AVAILABLE';
      table.currentMatchId = null;
    }
    try {
      await db.billiardTables.bulkPut(tables.value.map((t) => ({ ...t })));
      logger.info('All venue tables reset to AVAILABLE.');
    } catch (err) {
      logger.error('Failed to reset all tables in Dexie', err);
    }
  }

  /**
   * Re-entrancy guard: autoAssignReadyMatches mutates matches, which re-triggers
   * the watcher below. This flag prevents overlapping auto-assign runs.
   */
  let isAutoAssigning = false;

  /**
   * Reactive Watcher: Automatically releases tables when their assigned match
   * completes, finishes as a bye, or when the tournament is cleared.
   * Whenever at least one table was freed, the next READY matches (from both the
   * Winners and Losers brackets) are immediately placed on the open tables.
   * Only the director device does this; phone viewers just mirror synced state.
   */
  watch(
    () => bracketStore.matches,
    (currentMatches) => {
      // If tournament was reset, free all tables
      if (currentMatches.length === 0) {
        let modified = false;
        for (const t of tables.value) {
          if (t.status !== 'AVAILABLE' || t.currentMatchId !== null) {
            t.status = 'AVAILABLE';
            t.currentMatchId = null;
            modified = true;
          }
        }
        if (modified) {
          db.billiardTables.bulkPut(tables.value.map((t) => ({ ...t }))).catch((err) => {
            logger.error('Failed to reset tables on tournament clear', err);
          });
        }
        return;
      }

      // Check each table currently marked IN_MATCH
      let releasedAny = false;
      for (const table of tables.value) {
        if (table.currentMatchId) {
          const match = currentMatches.find((m) => m.id === table.currentMatchId);
          // If match has completed or is no longer active, liberate the table
          if (!match || match.status === 'COMPLETED' || match.status === 'BYE') {
            table.status = 'AVAILABLE';
            table.currentMatchId = null;
            releasedAny = true;
            db.billiardTables.put({ ...table }).catch((err) => {
              logger.error(`Failed to auto-release table ${table.id} in Dexie`, err);
            });
            logger.info(`Table "${table.name}" auto-released after match finished.`);
          }
        }
      }

      // A table just opened up: feed it the next ready match right away
      if (releasedAny && autoAssignEnabled.value && bracketStore.canEditMatches && !isAutoAssigning) {
        isAutoAssigning = true;
        autoAssignReadyMatches()
          .catch((err) => logger.error('Auto-assign after table release failed', err))
          .finally(() => {
            isAutoAssigning = false;
          });
      }
    },
    { deep: true }
  );

  /**
   * When a different tournament becomes active (new/demo/restored), fill open
   * tables with its first ready matches. Skipped when auto-assign is off or on viewers.
   */
  watch(
    () => bracketStore.activeTournament?.id,
    (id) => {
      if (id && autoAssignEnabled.value && bracketStore.canEditMatches && !isAutoAssigning) {
        isAutoAssigning = true;
        autoAssignReadyMatches()
          .catch((err) => logger.error('Initial auto-assign failed', err))
          .finally(() => {
            isAutoAssigning = false;
          });
      }
    }
  );

  /**
   * Automatically assigns all currently READY matches to AVAILABLE tables in priority order.
   */
  async function autoAssignReadyMatches(): Promise<number> {
    const readyMatches = [...bracketStore.readyQueue];
    const openTables = tables.value.filter((t) => t.status === 'AVAILABLE');

    let assignedCount = 0;
    const maxAssignments = Math.min(readyMatches.length, openTables.length);
    const assignments: string[] = [];

    for (let i = 0; i < maxAssignments; i++) {
      const match = readyMatches[i];
      const table = openTables[i];
      await assignMatchToTable(table.id, match.id);
      const p1 = match.player1.player?.name || 'TBD';
      const p2 = match.player2.player?.name || 'TBD';
      const tableLabel = table.name && table.name.trim() !== '' ? table.name : `Table ${table.tableNumber}`;
      assignments.push(`${p1} vs ${p2} → ${tableLabel}`);
      assignedCount++;
    }

    if (assignedCount > 0) {
      if (assignedCount === 1) {
        bracketStore.notificationMessage = `Auto-Assigned: ${assignments[0]}`;
      } else {
        bracketStore.notificationMessage = `Auto-Assigned (${assignedCount}): ${assignments.join(' • ')}`;
      }
    }

    return assignedCount;
  }

  /**
   * Adds a new physical table to the venue pool.
   */
  async function addTable(tableData: Omit<BilliardTable, 'id' | 'status' | 'currentMatchId'>): Promise<BilliardTable> {
    const newTable: BilliardTable = {
      id: `tbl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'AVAILABLE',
      currentMatchId: null,
      ...tableData,
    };
    tables.value.push(newTable);
    try {
      await db.billiardTables.put(newTable);
    } catch (err) {
      logger.error('Failed to save added table to Dexie', err);
    }
    return newTable;
  }

  /**
   * Removes a table from the venue pool.
   */
  async function removeTable(tableId: string): Promise<void> {
    const idx = tables.value.findIndex((t) => t.id === tableId);
    if (idx !== -1) {
      tables.value.splice(idx, 1);
      try {
        await db.billiardTables.delete(tableId);
      } catch (err) {
        logger.error('Failed to remove table from Dexie', err);
      }
    }
  }

  /**
   * Opens the Table Allocation shelf focused on a specific table for Quick View.
   *
   * @param tableId - Table to inspect
   */
  function openTableQuickView(tableId: string): void {
    selectedTableId.value = tableId;
    isDockExpanded.value = true;
  }

  /**
   * Closes the Table Quick View panel.
   */
  function closeTableQuickView(): void {
    selectedTableId.value = null;
  }

  /**
   * Transfers an in-progress match from one table to another available table.
   *
   * @param fromTableId - Source table ID
   * @param toTableId - Destination table ID
   */
  async function moveMatchToTable(fromTableId: string, toTableId: string): Promise<boolean> {
    const fromTable = tables.value.find((t) => t.id === fromTableId);
    const toTable = tables.value.find((t) => t.id === toTableId);
    if (!fromTable || !toTable || toTable.status !== 'AVAILABLE') return false;

    const matchId = fromTable.currentMatchId;
    if (!matchId) return false;

    const match = bracketStore.matches.find((m) => m.id === matchId);
    if (!match) return false;

    // Relocate match
    fromTable.status = 'AVAILABLE';
    fromTable.currentMatchId = null;

    toTable.status = 'IN_MATCH';
    toTable.currentMatchId = match.id;

    match.tableId = toTable.id;
    match.tableName = toTable.name;

    selectedTableId.value = toTable.id;

    try {
      await db.billiardTables.bulkPut([fromTable, toTable]);
      await db.matches.put(match);
    } catch (err) {
      logger.error('Failed to persist table relocation to Dexie', err);
    }

    bracketStore.notificationMessage = `Moved match ${match.code} to ${toTable.name}`;
    logger.info(`Transferred match ${match.code} from ${fromTable.name} to ${toTable.name}`);
    return true;
  }

  /**
   * Replaces in-memory tables state with a remote snapshot received from sync.
   *
   * @param incomingTables - Table array from remote sync
   */
  function applyRemoteTables(incomingTables: BilliardTable[]): void {
    if (!incomingTables || !incomingTables.length) return;
    tables.value = incomingTables;
  }

  return {
    // State
    tables,
    isDockExpanded,
    dragActivePayload,
    selectedTableId,
    autoAssignEnabled,

    // Computed
    availableTables,
    activeTables,
    openTableCount,
    selectedTable,
    selectedTableMatch,

    // Actions
    initTables,
    assignMatchToTable,
    unassignTable,
    autoAssignReadyMatches,
    setAutoAssign,
    addTable,
    removeTable,
    openTableQuickView,
    closeTableQuickView,
    moveMatchToTable,
    resetAllTables,
    applyRemoteTables,
  };
});
