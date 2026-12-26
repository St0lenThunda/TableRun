/**
 * @file tableStore.ts
 * @description Pinia state management store for Venue Billiard Tables and Match Allocation.
 * Manages physical pool tables, real-time match assignments, warmup timers,
 * and syncs with the local Dexie.js database.
 */

import { defineStore } from 'pinia';
import { randomUuid } from '../utils/randomId';
import { ref, computed, watch } from 'vue';
import type { BilliardTable } from '../db';
import { db, DEFAULT_VENUE_TABLES, toPlainRecord } from '../db';
import { useBracketStore } from './bracketStore';
import { logger } from '../utils/logger';
import { t as translate } from '../i18n';

export const useTableStore = defineStore('tables', () => {
  const bracketStore = useBracketStore();

  // ==========================================
  // STATE
  // ==========================================
  const tables = ref<BilliardTable[]>([...DEFAULT_VENUE_TABLES.map((t) => ({ ...t }))]);
  // Default to collapsed for an uncluttered, pure-bracket experience (Option 5)
  const isDockExpanded = ref(false);
  const dragActivePayload = ref<{ type: 'TABLE' | 'MATCH'; id: string } | null>(null);
  /** Focused table for Quick View modal/popover */
  const selectedTableId = ref<string | null>(null);

  /** Whether the "Table Opened" assignment prompt modal is currently open */
  const isPromptOpen = ref(false);
  /** The specific table ID that just opened (or null for any open table) */
  const promptTableId = ref<string | null>(null);

  /** Opens the table assignment prompt for a newly opened table */
  function openPrompt(tableId?: string): void {
    promptTableId.value = tableId ?? null;
    isPromptOpen.value = true;
  }

  /** Dismisses the table assignment prompt */
  function closePrompt(): void {
    isPromptOpen.value = false;
    promptTableId.value = null;
  }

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
      closePrompt();
      autoAssignReadyMatches().catch((err) => logger.error('Auto-assign on enable failed', err));
    }
  }

  // ==========================================
  // COMPUTED
  // ==========================================

  /** Tables ready for a match */
  const availableTables = computed(() => tables.value.filter((t) => t.status === 'AVAILABLE'));

  /** Tables currently running a match */
  const activeTables = computed(() => tables.value.filter((t) => t.status === 'IN_MATCH'));

  /** Count of open tables */
  const openTableCount = computed(() => availableTables.value.length);

  /** Currently selected table for Quick View */
  const selectedTable = computed(() => (selectedTableId.value ? tables.value.find((t) => t.id === selectedTableId.value) ?? null : null));

  /** The match currently active on the selected table, if any */
  const selectedTableMatch = computed(() => (selectedTable.value?.currentMatchId ? bracketStore.matches.find((m) => m.id === selectedTable.value?.currentMatchId) ?? null : null));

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
          name: t.name && t.name.trim() !== '' ? t.name : `${translate('common.table')} ${t.tableNumber} (${t.size})`,
        }));
      } else {
        const initial = DEFAULT_VENUE_TABLES.map((t) => ({ ...t }));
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
      : `${translate('common.table')} ${table.tableNumber} (${table.size})`;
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
      await db.billiardTables.put(toPlainRecord(table));
      await db.matches.put(toPlainRecord(match));
    } catch (err) {
      logger.error('Failed to persist table assignment to Dexie', err);
    }

    const p1 = match.player1.player?.name || translate('common.tbd');
    const p2 = match.player2.player?.name || translate('common.tbd');
    const tableLabel = table.name && table.name.trim() !== '' ? table.name : `${translate('common.table')} ${table.tableNumber}`;
    bracketStore.notificationMessage = translate('bracket.notifications.tableAssigned', {
      p1,
      p2,
      table: tableLabel,
      code: match.code,
    });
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
          await db.matches.put(toPlainRecord(match));
        } catch (err) {
          logger.error('Failed to update match on table release', err);
        }
      }
    }

    table.status = 'AVAILABLE';
    table.currentMatchId = null;

    try {
      await db.billiardTables.put(toPlainRecord(table));
    } catch (err) {
      logger.error('Failed to update table in Dexie', err);
    }

    logger.info(`Table ${table.name} released to AVAILABLE.`);

    if (!autoAssignEnabled.value && bracketStore.canEditMatches && bracketStore.readyQueue.length > 0) {
      openPrompt(table.id);
    }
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
   * Whenever at least one table was freed:
   * - If autoAssign is ON: places next ready matches on open tables immediately.
   * - If autoAssign is OFF: prompts the director to assign a match to the freed table.
   */
  watch(
    () => bracketStore.matches,
    (currentMatches) => {
      // If tournament was reset, free all tables and dismiss prompt
      if (currentMatches.length === 0) {
        closePrompt();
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
      const freedTables: BilliardTable[] = [];
      for (const table of tables.value) {
        if (table.currentMatchId) {
          const match = currentMatches.find((m) => m.id === table.currentMatchId);
          // If match has completed or is no longer active, liberate the table
          if (!match || match.status === 'COMPLETED' || match.status === 'BYE') {
            table.status = 'AVAILABLE';
            table.currentMatchId = null;
            releasedAny = true;
            freedTables.push(table);
            db.billiardTables.put({ ...table }).catch((err) => {
              logger.error(`Failed to auto-release table ${table.id} in Dexie`, err);
            });
            logger.info(`Table "${table.name}" auto-released after match finished.`);
          }
        }
      }

      // A table just opened up: feed it next match or prompt director
      if (releasedAny && bracketStore.canEditMatches && !isAutoAssigning) {
        if (autoAssignEnabled.value) {
          isAutoAssigning = true;
          autoAssignReadyMatches()
            .catch((err) => logger.error('Auto-assign after table release failed', err))
            .finally(() => {
              isAutoAssigning = false;
            });
        } else if (bracketStore.readyQueue.length > 0) {
          openPrompt(freedTables[0]?.id);
        }
      }
    },
    { deep: true }
  );

  /**
   * When a different tournament becomes active (new/demo/restored), fill open
   * tables with its first ready matches or prompt director if auto-assign is off.
   */
  watch(
    () => bracketStore.activeTournament?.id,
    (id) => {
      if (id && bracketStore.canEditMatches && !isAutoAssigning) {
        if (autoAssignEnabled.value) {
          isAutoAssigning = true;
          autoAssignReadyMatches()
            .catch((err) => logger.error('Initial auto-assign failed', err))
            .finally(() => {
              isAutoAssigning = false;
            });
        } else if (bracketStore.readyQueue.length > 0 && availableTables.value.length > 0) {
          openPrompt(availableTables.value[0]?.id);
        }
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
      const p1 = match.player1.player?.name || translate('common.tbd');
      const p2 = match.player2.player?.name || translate('common.tbd');
      const tableLabel = table.name && table.name.trim() !== '' ? table.name : `${translate('common.table')} ${table.tableNumber}`;
      assignments.push(`${p1} vs ${p2} → ${tableLabel}`);
      assignedCount++;
    }

    if (assignedCount > 0) {
      if (assignedCount === 1) {
        bracketStore.notificationMessage = translate('bracket.notifications.autoAssignedOne', {
          assignment: assignments[0],
        });
      } else {
        bracketStore.notificationMessage = translate('bracket.notifications.autoAssignedMany', {
          count: assignedCount,
          assignments: assignments.join(' • '),
        });
      }
    }

    return assignedCount;
  }

  /**
   * Adds a new physical table to the venue pool and coordinates with auto-assign.
   */
  async function addTable(tableData: Omit<BilliardTable, 'id' | 'status' | 'currentMatchId'>): Promise<BilliardTable> {
    const newTable: BilliardTable = {
      id: `tbl-${randomUuid()}`,
      status: 'AVAILABLE',
      currentMatchId: null,
      ...tableData,
    };
    tables.value.push(newTable);
    try {
      await db.billiardTables.put(toPlainRecord(newTable));
    } catch (err) {
      logger.error('Failed to save added table to Dexie', err);
    }

    if (bracketStore.canEditMatches && bracketStore.readyQueue.length > 0 && !isAutoAssigning) {
      if (autoAssignEnabled.value) {
        isAutoAssigning = true;
        try {
          await autoAssignReadyMatches();
        } finally {
          isAutoAssigning = false;
        }
      } else {
        openPrompt(newTable.id);
      }
    }

    return newTable;
  }

  /**
   * Adds the next numbered physical table (e.g. Table 5) in one tap during competition.
   *
   * @param size - Optional table size (defaults to '9ft')
   */
  async function addNextTable(size: BilliardTable['size'] = '9ft'): Promise<BilliardTable> {
    const nextNum = tables.value.reduce((max, t) => Math.max(max, t.tableNumber), 0) + 1;
    return await addTable({
      tableNumber: nextNum,
      name: `${translate('common.table')} ${nextNum} (${size})`,
      size,
    });
  }

  /**
   * Removes a table from the venue pool, safely releasing any active match back to READY
   * and re-assigning it to another open table when auto-assign is enabled.
   */
  async function removeTable(tableId: string): Promise<void> {
    const idx = tables.value.findIndex((t) => t.id === tableId);
    if (idx === -1) return;

    const target = tables.value[idx];
    if (target.currentMatchId) {
      await unassignTable(tableId);
    }
    if (selectedTableId.value === tableId) {
      closeTableQuickView();
    }

    tables.value.splice(idx, 1);
    try {
      await db.billiardTables.delete(tableId);
    } catch (err) {
      logger.error('Failed to remove table from Dexie', err);
    }

    if (
      bracketStore.canEditMatches &&
      autoAssignEnabled.value &&
      bracketStore.readyQueue.length > 0 &&
      availableTables.value.length > 0 &&
      !isAutoAssigning
    ) {
      isAutoAssigning = true;
      try {
        await autoAssignReadyMatches();
      } finally {
        isAutoAssigning = false;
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
      await db.billiardTables.bulkPut(toPlainRecord([fromTable, toTable]));
      await db.matches.put(toPlainRecord(match));
    } catch (err) {
      logger.error('Failed to persist table relocation to Dexie', err);
    }

    bracketStore.notificationMessage = translate('bracket.notifications.movedMatch', {
      code: match.code,
      table: toTable.name,
    });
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
    isPromptOpen,
    promptTableId,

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
    openPrompt,
    closePrompt,
    addTable,
    addNextTable,
    removeTable,
    openTableQuickView,
    closeTableQuickView,
    moveMatchToTable,
    resetAllTables,
    applyRemoteTables,
  };
});
