/**
 * @file useChampsMultiTable.ts
 * @description Composable Pillar managing multi-table venue allocations, fixture routing,
 * concurrent live scoresheet indexing, and defensive remote synchronization.
 *
 * Implements:
 * 1. Physical venue table allocation (clamped 3..8, default 3, persisted in localStorage).
 * 2. Concurrent multi-table scoresheet registry (liveSheets indexed by fixtureId and sheet id).
 * 3. Seamless fixture switching with state preservation across physical pool tables.
 * 4. Defensive remote synchronization comparing updatedAt timestamps and monotonic revisions,
 *    protecting uncommitted local drawer entries and committed racks from stale remote packets.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, type Ref } from 'vue';
import type { ChampMatchSheet, LeaguePlayer } from '../types';
import { autoPopulateMatchSheet } from '../engine/champsRosterPopulationEngine';
import { getChampsSeasonSchedule } from '../engine/champsScheduleEngine';
import { upsertCanonicalHistoricalSheet } from '../engine/champsHistoricalSheetsEngine';
import { recalculateMatchSheet } from '../engine/champsLeagueEngine';
import { normalizeSheetTimestamp, isRemoteSheetStale } from '../engine/champsSyncEngine';
import { db } from '../../../db';
import { getActiveChannelId } from '../../../services/syncChannel';
import { getNamespacedSheetKey, sheetBelongsToChannel } from '../../../leagues/storageKey';
import { useBracketStore } from '../../../stores/bracketStore';
import { t } from '../../../i18n';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsMultiTable');

/** LocalStorage key for persisting venue billiard table count */
export const STORAGE_KEY_TABLE_COUNT = 'tablerun_champs_venue_table_count';

/** Minimum and maximum permitted billiard table capacity in a league venue */
export const MIN_VENUE_TABLES = 3;
export const MAX_VENUE_TABLES = 8;
export const DEFAULT_VENUE_TABLES = 3;

// Re-export pure engine utilities for consumers
export { normalizeSheetTimestamp, isRemoteSheetStale };

/** Loads persisted venue table count or defaults to 3 tables (clamped 3..8). */
function loadPersistedTableCount(): number {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_TABLE_COUNT);
      if (raw) {
        const parsed = parseInt(raw, 10);
        if (parsed >= MIN_VENUE_TABLES && parsed <= MAX_VENUE_TABLES) return parsed;
      }
    } catch {
      // Safe fallback
    }
  }
  return DEFAULT_VENUE_TABLES;
}

/** Dependencies injected from coordinating sub-stores to maintain loose coupling. */
export interface ChampsMultiTableDependencies {
  activeSheet: Ref<ChampMatchSheet>;
  activeRackSelection: Ref<{ roundIndex: number; rackIndex: number } | null>;
  isHistoricalView: Ref<boolean>;
  setActiveSheet: (sheet: ChampMatchSheet, options?: { skipPersist?: boolean }) => void;
  persistSheet: (isLocalMutation?: boolean) => void;
  flushPersistImmediately: (isLocalMutation?: boolean) => void;
  closeDrawer: () => void;
  setHistoricalMode: (enabled: boolean) => void;
  exitHistoricalView: () => void;
  getCanonicalHistoricalSheet: (fixtureId: string) => ChampMatchSheet | undefined;
}

/** Public interface contract for the Champs Multi-Table composable. */
export interface ChampsMultiTableComposable {
  venueTableCount: Ref<number>;
  liveSheets: Ref<Record<string, ChampMatchSheet>>;
  registerLiveSheet: (sheet: ChampMatchSheet) => void;
  setVenueTableCount: (count: number) => void;
  addLeagueTable: () => number;
  removeLeagueTable: () => number;
  setSheetTableNumber: (tableNum: number | null) => void;
  reassignFixtureTable: (fixtureId: string, newTable: number) => boolean;
  startNewScoresheet: (
    homeQuery: string | number, awayQuery: string | number, date?: string,
    customHomePlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    customAwayPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    fixtureId?: string, weekNumber?: number, tableNumber?: number | null,
  ) => void;
  switchActiveFixture: (fixtureId: string) => Promise<boolean>;
  syncRemoteSheet: (remoteSheet: ChampMatchSheet) => void;
}

/**
 * Composable Pillar managing multi-table venue allocations, fixture routing,
 * and defensive remote synchronization.
 *
 * @param deps - Injected dependencies from scoresheet and historical stores
 * @returns ChampsMultiTableComposable
 */
export function useChampsMultiTable(
  deps: ChampsMultiTableDependencies,
): ChampsMultiTableComposable {
  const venueTableCount = ref<number>(loadPersistedTableCount());
  const liveSheets = ref<Record<string, ChampMatchSheet>>({});

  // Seed liveSheets with initial active scoresheet
  if (deps.activeSheet.value) {
    const initialKey = deps.activeSheet.value.fixtureId || deps.activeSheet.value.id;
    if (initialKey) liveSheets.value[initialKey] = deps.activeSheet.value;
  }

  /** Registers or updates a match sheet in the concurrent venue liveSheets index. */
  function registerLiveSheet(sheet: ChampMatchSheet): void {
    if (!sheet) return;
    const key = sheet.fixtureId || sheet.id;
    if (key) liveSheets.value[key] = sheet;
    if (sheet.fixtureId) liveSheets.value[sheet.fixtureId] = sheet;
    if (sheet.id) liveSheets.value[sheet.id] = sheet;
    if (sheet.id && !sheet.id.startsWith('hist-')) {
      upsertCanonicalHistoricalSheet(sheet);
    }
  }

  /** Hydrates all locally stored match sheets from Dexie into liveSheets so updated weeks sync cleanly on reconnect */
  async function hydrateLiveSheetsFromDb(): Promise<void> {
    try {
      if (!db?.leagueMatchSheets) return;
      const storedSheets = await db.leagueMatchSheets.toArray();
      const channel = getActiveChannelId();
      for (const raw of storedSheets) {
        if (!raw || !raw.rounds) continue;
        if (!sheetBelongsToChannel(raw, channel)) continue;
        const recalculated = recalculateMatchSheet(raw);
        const existing =
          liveSheets.value[recalculated.fixtureId || recalculated.id];
        if (!existing || !isRemoteSheetStale(existing, recalculated)) {
          registerLiveSheet(recalculated);
        }
      }
    } catch {
      // Graceful fallback when running outside browser IndexedDB
    }
  }
  void hydrateLiveSheetsFromDb();

  /** Sets the venue table capacity (clamped between 3 and 8) and rebalances displaced sheets. */
  function setVenueTableCount(count: number): void {
    const validCount = Math.max(MIN_VENUE_TABLES, Math.min(MAX_VENUE_TABLES, Math.round(count)));
    venueTableCount.value = validCount;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY_TABLE_COUNT, String(validCount));
      } catch {
        // Safe fallback
      }
    }

    // Rebalance any liveSheets assigned to removed tables (> validCount) onto active tables (1..validCount)
    const displacedEntries = new Map<string, number>();
    for (const sheet of Object.values(liveSheets.value)) {
      if (sheet?.tableNumber && sheet.tableNumber > validCount) {
        const key = sheet.fixtureId || sheet.id;
        if (key && !displacedEntries.has(key)) {
          const targetTable = ((sheet.tableNumber - 1) % validCount) + 1;
          displacedEntries.set(key, targetTable);
        }
      }
    }
    for (const [fixtureId, targetTable] of displacedEntries) {
      reassignFixtureTable(fixtureId, targetTable);
    }

    if (deps.activeSheet.value.tableNumber && deps.activeSheet.value.tableNumber > validCount) {
      const targetTable = ((deps.activeSheet.value.tableNumber - 1) % validCount) + 1;
      setSheetTableNumber(targetTable);
    }

    logger.info(`Venue table capacity updated to ${validCount} tables.`);
  }

  /** Adds one venue table to the active league night (up to MAX_VENUE_TABLES). */
  function addLeagueTable(): number {
    setVenueTableCount(venueTableCount.value + 1);
    return venueTableCount.value;
  }

  /** Removes one venue table from the active league night (down to MIN_VENUE_TABLES) and rebalances live sheets. */
  function removeLeagueTable(): number {
    setVenueTableCount(venueTableCount.value - 1);
    return venueTableCount.value;
  }

  /** Reassigns the active match sheet to a specific table (e.g. Table 1 to 5). */
  function setSheetTableNumber(tableNum: number | null): void {
    deps.activeSheet.value.tableNumber = tableNum;
    const oldKey = deps.activeSheet.value.fixtureId || deps.activeSheet.value.id;
    if (deps.activeSheet.value.weekNumber && tableNum) {
      deps.activeSheet.value.fixtureId = `W${deps.activeSheet.value.weekNumber}-T${tableNum}`;
    }
    const newKey = deps.activeSheet.value.fixtureId || deps.activeSheet.value.id;
    if (oldKey && oldKey !== newKey && liveSheets.value[oldKey]) {
      delete liveSheets.value[oldKey];
    }
    registerLiveSheet(deps.activeSheet.value);
    deps.persistSheet(true);
    logger.info(`Active match table reassigned to Table ${tableNum || 'TBD'}.`);
  }

  /**
   * Reassigns a specific fixture (by fixture ID e.g. "W10-T1") to a new table number.
   * If the fixture is currently active in activeSheet, updates activeSheet.tableNumber and fixtureId.
   * If the fixture is registered in liveSheets, updates its tableNumber, fixtureId, and re-indexes the key.
   *
   * @param fixtureId - Source fixture ID (e.g. "W10-T1")
   * @param newTable - Target pool table number (clamped 1..MAX_VENUE_TABLES)
   * @returns boolean - True if an active or live sheet was matched and updated
   */
  function reassignFixtureTable(fixtureId: string, newTable: number): boolean {
    if (!fixtureId || !newTable) return false;
    let updated = false;

    // Check activeSheet
    if (deps.activeSheet.value && deps.activeSheet.value.fixtureId === fixtureId) {
      setSheetTableNumber(newTable);
      updated = true;
    }

    // Check liveSheets cache
    if (liveSheets.value[fixtureId]) {
      const sheet = liveSheets.value[fixtureId];
      sheet.tableNumber = newTable;
      const oldKey = fixtureId;
      if (sheet.weekNumber) {
        sheet.fixtureId = `W${sheet.weekNumber}-T${newTable}`;
      }
      const newKey = sheet.fixtureId || sheet.id;
      if (oldKey !== newKey) {
        delete liveSheets.value[oldKey];
      }
      liveSheets.value[newKey] = sheet;
      deps.persistSheet(true);
      updated = true;
    }

    return updated;
  }

  /** Starts a new official scoresheet populated from official league stats. */
  function startNewScoresheet(
    homeQuery: string | number, awayQuery: string | number, date?: string,
    customHomePlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    customAwayPlayers?: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    fixtureId?: string, weekNumber?: number, tableNumber?: number | null,
  ): void {
    const activeMatch =
      fixtureId &&
      deps.activeSheet.value.fixtureId === fixtureId &&
      Boolean(deps.activeSheet.value.homeCaptain || deps.activeSheet.value.awayCaptain);
    const existingSheet =
      (fixtureId && liveSheets.value[fixtureId]) || (activeMatch ? deps.activeSheet.value : null);

    if (existingSheet) {
      deps.exitHistoricalView();
      deps.setActiveSheet(existingSheet);
      registerLiveSheet(existingSheet);
      deps.closeDrawer();
      deps.persistSheet(false);
      return;
    }

    const newSheet = autoPopulateMatchSheet(
      homeQuery, awayQuery, date,
      customHomePlayers, customAwayPlayers,
      fixtureId, weekNumber, tableNumber,
    );

    deps.exitHistoricalView();
    deps.setActiveSheet(newSheet);
    registerLiveSheet(newSheet);
    deps.closeDrawer();
    deps.persistSheet(true);
    logger.info(`Started new scoresheet automatically populated for ${homeQuery} vs ${awayQuery}`);
  }

  /** Switches the active scorecard view to a specified fixture (e.g. "W10-T1", "W10-T2"). */
  async function switchActiveFixture(fixtureId: string): Promise<boolean> {
    if (!fixtureId) return false;

    // 1. If already on this fixture and not in history review, nothing to do
    if (deps.activeSheet.value.fixtureId === fixtureId && !deps.isHistoricalView.value) {
      return true;
    }

    // 2. Persist and cache current sheet before transitioning (non-mutating flush)
    if (deps.activeSheet.value) registerLiveSheet(deps.activeSheet.value);
    deps.flushPersistImmediately(false);
    deps.exitHistoricalView();

    // 3. Check in-memory liveSheets
    if (liveSheets.value[fixtureId]) {
      deps.setActiveSheet(liveSheets.value[fixtureId]);
      deps.closeDrawer();
      deps.persistSheet(false);
      return true;
    }

    // 4. Check Dexie with dual-key lookup
    try {
      if (db?.leagueMatchSheets) {
        const channel = getActiveChannelId();
        const namespacedKey = getNamespacedSheetKey(channel, fixtureId);
        let fromDb = await db.leagueMatchSheets.get(namespacedKey);
        if (!fromDb) {
          const legacy = await db.leagueMatchSheets.get(fixtureId);
          if (legacy && sheetBelongsToChannel(legacy, channel)) fromDb = legacy;
        }
        if (!fromDb) {
          const byFixture = await db.leagueMatchSheets.where('fixtureId').equals(fixtureId).toArray();
          fromDb = byFixture.find((s) => sheetBelongsToChannel(s, channel));
        }
        if (fromDb) {
          const sheet = recalculateMatchSheet(fromDb);
          deps.setActiveSheet(sheet);
          registerLiveSheet(sheet);
          deps.closeDrawer();
          deps.persistSheet(false);
          return true;
        }
      }
    } catch (err) {
      logger.warn(`Failed to load fixture ${fixtureId} from Dexie`, err);
    }

    // 5. Check if it's an official canonical historical sheet
    const hist = deps.getCanonicalHistoricalSheet(fixtureId);
    if (hist) {
      deps.setActiveSheet(hist, { skipPersist: true });
      deps.setHistoricalMode(true);
      deps.isHistoricalView.value = true;
      deps.closeDrawer();
      return true;
    }

    // 6. Look up in schedule and auto-populate
    const schedule = getChampsSeasonSchedule(venueTableCount.value);
    for (const week of schedule.weeks) {
      for (const fix of week.fixtures) {
        if (fix.id === fixtureId && !fix.isBye) {
          const sheet = autoPopulateMatchSheet(
            fix.homeTeamName, fix.awayTeamName, week.date,
            undefined, undefined, fix.id, week.weekNumber, fix.tableNumber,
          );
          deps.setActiveSheet(sheet);
          registerLiveSheet(sheet);
          deps.closeDrawer();
          deps.persistSheet(false);
          return true;
        }
      }
    }

    return false;
  }

  function notifyCaptainLogin(side: 'home' | 'away', captainName: string, teamName: string): void {
    const roleLabel =
      side === 'home' ? t('league.champs.roles.homeCaptain') : t('league.champs.roles.awayCaptain');
    try {
      useBracketStore().showNotification(
        t('league.champs.notifications.captainLoggedIn', {
          role: roleLabel,
          name: captainName,
          team: teamName,
        }),
        5000,
      );
    } catch {
      // Safe fallback in isolated environments without bracketStore
    }
  }

  function mergeTwoSheetsBySide(
    localSheet: ChampMatchSheet,
    remoteSheet: ChampMatchSheet,
  ): { merged: ChampMatchSheet; localContributed: boolean } {
    const localHomeTs = localSheet.homeSideUpdatedAt || (localSheet.homeCaptain ? 1 : 0);
    const remoteHomeTs = remoteSheet.homeSideUpdatedAt || (remoteSheet.homeCaptain ? 1 : 0);
    const localAwayTs = localSheet.awaySideUpdatedAt || (localSheet.awayCaptain ? 1 : 0);
    const remoteAwayTs = remoteSheet.awaySideUpdatedAt || (remoteSheet.awayCaptain ? 1 : 0);

    const localIsNewer = isRemoteSheetStale(localSheet, remoteSheet);
    const base = JSON.parse(JSON.stringify(localIsNewer ? localSheet : remoteSheet)) as ChampMatchSheet;
    let localContributed = false;

    if (localHomeTs > remoteHomeTs) {
      base.homeCaptain = localSheet.homeCaptain ?? null;
      base.homeTeam = localSheet.homeTeam;
      base.homeCaptainSignature = localSheet.homeCaptainSignature;
      base.homeSideUpdatedAt = localSheet.homeSideUpdatedAt;
      localContributed = true;
    } else if (remoteHomeTs > localHomeTs) {
      base.homeCaptain = remoteSheet.homeCaptain ?? null;
      base.homeTeam = remoteSheet.homeTeam;
      base.homeCaptainSignature = remoteSheet.homeCaptainSignature;
      base.homeSideUpdatedAt = remoteSheet.homeSideUpdatedAt;
    }

    if (localAwayTs > remoteAwayTs) {
      base.awayCaptain = localSheet.awayCaptain ?? null;
      base.awayTeam = localSheet.awayTeam;
      base.awayCaptainSignature = localSheet.awayCaptainSignature;
      base.awaySideUpdatedAt = localSheet.awaySideUpdatedAt;
      localContributed = true;
    } else if (remoteAwayTs > localAwayTs) {
      base.awayCaptain = remoteSheet.awayCaptain ?? null;
      base.awayTeam = remoteSheet.awayTeam;
      base.awayCaptainSignature = remoteSheet.awayCaptainSignature;
      base.awaySideUpdatedAt = remoteSheet.awaySideUpdatedAt;
    }

    base.revision = Math.max(localSheet.revision || 0, remoteSheet.revision || 0);
    base.updatedAt =
      Math.max(
        normalizeSheetTimestamp(localSheet.updatedAt),
        normalizeSheetTimestamp(remoteSheet.updatedAt),
      ) || Date.now();

    return { merged: recalculateMatchSheet(base), localContributed };
  }

  /**
   * Defensive merge of remote league match sheet from paired director or secondary device.
   * Compares updatedAt timestamps, revisions, and per-side timestamps while merging
   * opponent captain claims + lineups and notifying connected operators.
   */
  function syncRemoteSheet(remoteSheet: ChampMatchSheet): void {
    if (!remoteSheet || !remoteSheet.rounds) return;
    let recalculated = recalculateMatchSheet(remoteSheet);
    const key = recalculated.fixtureId || recalculated.id;

    // 1. Guard against clobbering historical review mode while still persisting synced sheets
    if (deps.isHistoricalView.value) {
      logger.info(`[ChampsFixture] Cached remote sync in liveSheets (active view is historical): ${key}`);
      const existing = liveSheets.value[key];
      const toStore = existing ? mergeTwoSheetsBySide(existing, recalculated).merged : recalculated;
      registerLiveSheet(toStore);
      try {
        if (db?.leagueMatchSheets && toStore.id) {
          const channel = getActiveChannelId();
          const cloned = JSON.parse(JSON.stringify(toStore)) as ChampMatchSheet;
          cloned.channelId = channel;
          cloned.id = getNamespacedSheetKey(channel, cloned.fixtureId || cloned.id);
          db.leagueMatchSheets.put(cloned).catch(() => {});
        }
      } catch {
        // In-memory fallback
      }
      return;
    }

    const active = deps.activeSheet.value;
    const isUntouchedDefault =
      !active.fixtureId &&
      active.homeTeam.name === 'Home Team' &&
      !active.homeCaptain &&
      !active.awayCaptain;
    const isCurrentActive =
      (recalculated.fixtureId && recalculated.fixtureId === active.fixtureId) ||
      recalculated.id === active.id ||
      (isUntouchedDefault && Boolean(recalculated.fixtureId || recalculated.homeCaptain || recalculated.awayCaptain));

    const existingRefSheet =
      recalculated.fixtureId === active.fixtureId || recalculated.id === active.id
        ? active
        : liveSheets.value[key];
    const prevHomeCap = existingRefSheet?.homeCaptain?.name || null;
    const prevAwayCap = existingRefSheet?.awayCaptain?.name || null;

    const bringsNewHomeCaptain = Boolean(recalculated.homeCaptain?.name && !prevHomeCap);
    const bringsNewAwayCaptain = Boolean(recalculated.awayCaptain?.name && !prevAwayCap);
    const hasNewerHomeSide = Boolean(
      recalculated.homeSideUpdatedAt &&
        (!existingRefSheet?.homeSideUpdatedAt || recalculated.homeSideUpdatedAt > existingRefSheet.homeSideUpdatedAt),
    );
    const hasNewerAwaySide = Boolean(
      recalculated.awaySideUpdatedAt &&
        (!existingRefSheet?.awaySideUpdatedAt || recalculated.awaySideUpdatedAt > existingRefSheet.awaySideUpdatedAt),
    );
    const isStale = existingRefSheet ? isRemoteSheetStale(existingRefSheet, recalculated) : false;

    // 2. Defensive Staleness Check (allow new captain claims or newer side lineups to merge)
    if (isStale && !bringsNewHomeCaptain && !bringsNewAwayCaptain && !hasNewerHomeSide && !hasNewerAwaySide) {
      logger.warn(
        `[ChampsFixture] Dropped stale remote sync for ${isCurrentActive ? 'ACTIVE sheet' : `liveSheets[${key}]`} (${key}): ` +
        `remote (updatedAt=${recalculated.updatedAt}, rev=${recalculated.revision}) is older than ` +
        `local (updatedAt=${existingRefSheet?.updatedAt}, rev=${existingRefSheet?.revision})`,
      );
      return;
    }

    let mergedLocalSide = false;
    if (existingRefSheet) {
      const mergedResult = mergeTwoSheetsBySide(existingRefSheet, recalculated);
      recalculated = mergedResult.merged;
      mergedLocalSide = mergedResult.localContributed;
    }

    // 3. Notify if Home or Away captain newly logged in
    const nextHomeCap = recalculated.homeCaptain?.name || null;
    const nextAwayCap = recalculated.awayCaptain?.name || null;
    if (nextHomeCap && nextHomeCap !== prevHomeCap) {
      notifyCaptainLogin('home', nextHomeCap, recalculated.homeTeam.name);
    }
    if (nextAwayCap && nextAwayCap !== prevAwayCap) {
      notifyCaptainLogin('away', nextAwayCap, recalculated.awayTeam.name);
    }

    // 4. Update multi-table live collection
    registerLiveSheet(recalculated);

    // 5. Persist to Dexie for offline-first SSOT using deep serialization
    try {
      if (db?.leagueMatchSheets && recalculated.id) {
        const channel = getActiveChannelId();
        const cloned = JSON.parse(JSON.stringify(recalculated)) as ChampMatchSheet;
        cloned.channelId = channel;
        cloned.id = getNamespacedSheetKey(channel, cloned.fixtureId || cloned.id);
        db.leagueMatchSheets.put(cloned).catch(() => {});
      }
    } catch {
      // In-memory fallback
    }

    // 6. Apply to activeSheet if this incoming sheet matches the one currently in view
    if (isCurrentActive) {
      // Preserve active rack entry if operator has quick-score drawer open
      if (deps.activeRackSelection.value !== null) {
        const { roundIndex, rackIndex } = deps.activeRackSelection.value;
        const activeLocalMatchup = deps.activeSheet.value.rounds?.[roundIndex]?.matchups?.[rackIndex];
        if (activeLocalMatchup && (activeLocalMatchup.homeScore !== null || activeLocalMatchup.awayScore !== null)) {
          const targetRound = recalculated.rounds?.[roundIndex];
          if (targetRound && targetRound.matchups?.[rackIndex]) {
            targetRound.matchups[rackIndex].homeScore = activeLocalMatchup.homeScore;
            targetRound.matchups[rackIndex].awayScore = activeLocalMatchup.awayScore;
          }
        }
      }

      // Preserve incoming timestamp/revision when no local side merge occurred
      deps.setActiveSheet(recalculated, { skipPersist: mergedLocalSide });
      if (mergedLocalSide) {
        deps.persistSheet(true);
      }
      logger.info(`[ChampsFixture] Applied defensive sync to ACTIVE sheet (${key})`);
    } else {
      logger.info(`[ChampsFixture] Cached remote sync for secondary table (${key})`);
    }
  }

  return {
    venueTableCount,
    liveSheets,
    registerLiveSheet,
    setVenueTableCount,
    addLeagueTable,
    removeLeagueTable,
    setSheetTableNumber,
    reassignFixtureTable,
    startNewScoresheet,
    switchActiveFixture,
    syncRemoteSheet,
  };
}
