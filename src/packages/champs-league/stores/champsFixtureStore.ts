/**
 * @file champsFixtureStore.ts
 * @description Specialized Pinia store managing physical venue tables, concurrent live sheets,
 * multi-table fixture routing, and defensive remote synchronization.
 *
 * Implements:
 * 1. Venue table allocation (clamped 3..8, default 3, persisted in localStorage).
 * 2. Concurrent multi-table scoresheet registry (liveSheets indexed by fixtureId and sheet id).
 * 3. Fixture switching with state preservation across tables.
 * 4. Defensive remote synchronization protecting uncommitted local edits and non-active tables.
 *
 * Decomposed under Milestone 1 to delegate multi-table allocation, fixture switching,
 * and defensive remote sync to useChampsMultiTable composable pillar.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { toRef } from 'vue';
import { useChampsScoresheetStore } from './champsScoresheetStore';
import { useChampsHistoricalStore } from './champsHistoricalStore';
import {
  useChampsMultiTable,
  isRemoteSheetStale,
  normalizeSheetTimestamp,
  STORAGE_KEY_TABLE_COUNT,
  MIN_VENUE_TABLES,
  MAX_VENUE_TABLES,
  DEFAULT_VENUE_TABLES,
} from '../composables/useChampsMultiTable';

export const useChampsFixtureStore = defineStore('champsFixture', () => {
  const scoresheetStore = useChampsScoresheetStore();
  const historicalStore = useChampsHistoricalStore();

  // Instantiate composable pillar with loosely coupled dependencies
  const multiTable = useChampsMultiTable({
    activeSheet: toRef(scoresheetStore, 'activeSheet'),
    activeRackSelection: toRef(scoresheetStore, 'activeRackSelection'),
    isHistoricalView: toRef(historicalStore, 'isHistoricalView'),
    setActiveSheet: scoresheetStore.setActiveSheet,
    persistSheet: scoresheetStore.persistSheet,
    flushPersistImmediately: scoresheetStore.flushPersistImmediately,
    closeDrawer: scoresheetStore.closeDrawer,
    setHistoricalMode: scoresheetStore.setHistoricalMode,
    exitHistoricalView: historicalStore.exitHistoricalView,
    getCanonicalHistoricalSheet: historicalStore.getCanonicalHistoricalSheet,
  });

  // Automatically keep liveSheets in sync with active sheet mutations
  scoresheetStore.$subscribe(() => {
    if (scoresheetStore.activeSheet && !historicalStore.isHistoricalView) {
      multiTable.registerLiveSheet(scoresheetStore.activeSheet);
    }
  });

  return {
    venueTableCount: multiTable.venueTableCount,
    liveSheets: multiTable.liveSheets,
    registerLiveSheet: multiTable.registerLiveSheet,
    setVenueTableCount: multiTable.setVenueTableCount,
    addLeagueTable: multiTable.addLeagueTable,
    removeLeagueTable: multiTable.removeLeagueTable,
    setSheetTableNumber: multiTable.setSheetTableNumber,
    reassignFixtureTable: multiTable.reassignFixtureTable,
    startNewScoresheet: multiTable.startNewScoresheet,
    switchActiveFixture: multiTable.switchActiveFixture,
    syncRemoteSheet: multiTable.syncRemoteSheet,
  };
});

export {
  isRemoteSheetStale,
  normalizeSheetTimestamp,
  STORAGE_KEY_TABLE_COUNT,
  MIN_VENUE_TABLES,
  MAX_VENUE_TABLES,
  DEFAULT_VENUE_TABLES,
};
