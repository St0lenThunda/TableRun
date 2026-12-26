/**
 * @file champsHistoricalStore.ts
 * @description Specialized Pinia store managing the historical league scorebook and season archive.
 *
 * Implements:
 * 1. Digital scorebook review for completed past match sheets (Weeks 1 - 9).
 * 2. Dual-key Dexie resolution: queries by primary key 'id' and secondary indexed 'fixtureId'.
 * 3. Sub-to-permanent roster promotions with $25 upgrade ledger fee in useChampsDuesStore.
 * 4. Season standings, roster breakdowns, top shooters, and award showcases.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { ref, shallowRef, triggerRef } from 'vue';
import { getActiveChannelId } from '../../../services/syncChannel';
import { getNamespacedSheetKey, sheetBelongsToChannel } from '../../../leagues/storageKey';
import type { ChampMatchSheet, LeagueSeasonStats } from '../types';
import { createChampsPhotoSeasonDemo } from '../engine/champsSeasonEngine';
import {
  getCanonicalHistoricalSheet as getCanonicalHistoricalSheetEngine,
  getCanonicalSheetsForWeek,
  getAllCanonicalHistoricalSheets,
  upsertCanonicalHistoricalSheet,
} from '../engine/champsHistoricalSheetsEngine';
import { useChampsDuesStore } from './champsDuesStore';
import { useChampsScoresheetStore } from './champsScoresheetStore';
import { useChampsFixtureStore } from './champsFixtureStore';
import { db } from '../../../db';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsHistorical');

export const useChampsHistoricalStore = defineStore('champsHistorical', () => {
  // --- 1. Reactive State ---
  /** Whether the user is currently reviewing an archived historical match sheet */
  const isHistoricalView = ref<boolean>(false);

  /** Override toggle allowing captains/directors to edit past weeks or other teams' sheets */
  const isScorebookEditUnlocked = ref<boolean>(false);

  /** Temporary backup of tonight's active match sheet while browsing past records */
  const historicalReturnSheet = ref<ChampMatchSheet | null>(null);

  /**
   * Season statistics: standings, rosters, top shooters, and awards.
   * Uses shallowRef to avoid recursive Proxy overhead across large historical datasets.
   */
  const seasonStats = shallowRef<LeagueSeasonStats>(createChampsPhotoSeasonDemo());

  // --- 2. Actions ---
  /**
   * Opens a historical scoresheet for review weeks later (read-only mode by default).
   * Queries edited `liveSheets` and Dexie via dual-key lookup first,
   * then falls back to pre-seeded canonical division history (Weeks 1 - 9).
   *
   * @param fixtureOrMatchId - Schedule fixture ID (e.g. "W8-T2") or match sheet ID
   * @returns Promise<boolean> - True if sheet was found and loaded, false otherwise
   */
  async function viewHistoricalScoresheet(fixtureOrMatchId: string): Promise<boolean> {
    const scoresheetStore = useChampsScoresheetStore();
    const fixtureStore = useChampsFixtureStore();
    isScorebookEditUnlocked.value = false;

    // 0. Check in-memory liveSheets for any updated/unlocked historical sheet first
    const liveMatch = fixtureStore.liveSheets?.[fixtureOrMatchId];
    if (liveMatch && liveMatch.id && !liveMatch.id.startsWith('hist-')) {
      if (!isHistoricalView.value) {
        historicalReturnSheet.value = JSON.parse(JSON.stringify(scoresheetStore.activeSheet));
      }
      scoresheetStore.setActiveSheet(liveMatch, { skipPersist: true });
      scoresheetStore.setHistoricalMode(true);
      isHistoricalView.value = true;
      scoresheetStore.openModal();
      logger.info(`Loaded edited scoresheet from liveSheets: ${fixtureOrMatchId}`);
      return true;
    }

    // 1. Check local Dexie IndexedDB with dual-key query
    try {
      if (db?.leagueMatchSheets) {
        const channel = getActiveChannelId();
        let fromDb = await db.leagueMatchSheets.get(getNamespacedSheetKey(channel, fixtureOrMatchId));
        if (!fromDb) {
          const legacy = await db.leagueMatchSheets.get(fixtureOrMatchId);
          if (legacy && sheetBelongsToChannel(legacy, channel)) fromDb = legacy;
        }
        if (!fromDb) {
          const byFixture = await db.leagueMatchSheets.where('fixtureId').equals(fixtureOrMatchId).toArray();
          fromDb = byFixture.find((s) => sheetBelongsToChannel(s, channel));
        }
        if (fromDb) {
          if (!isHistoricalView.value) {
            historicalReturnSheet.value = JSON.parse(JSON.stringify(scoresheetStore.activeSheet));
          }
          scoresheetStore.setActiveSheet(fromDb, { skipPersist: true });
          scoresheetStore.setHistoricalMode(true);
          isHistoricalView.value = true;
          scoresheetStore.openModal();
          logger.info(`Loaded historical scoresheet from Dexie: ${fixtureOrMatchId}`);
          return true;
        }
      }
    } catch (err) {
      logger.warn('Failed to query Dexie for historical sheet', err);
    }

    // 2. Fall back to pre-seeded canonical division history (Weeks 1 - 9)
    const canonical = getCanonicalHistoricalSheetEngine(fixtureOrMatchId);
    if (canonical) {
      if (!isHistoricalView.value) {
        historicalReturnSheet.value = JSON.parse(JSON.stringify(scoresheetStore.activeSheet));
      }
      scoresheetStore.setActiveSheet(canonical, { skipPersist: true });
      scoresheetStore.setHistoricalMode(true);
      isHistoricalView.value = true;
      scoresheetStore.openModal();
      logger.info(`Loaded canonical historical scoresheet: ${fixtureOrMatchId}`);
      return true;
    }

    logger.warn(`Historical sheet not found for identifier: ${fixtureOrMatchId}`);
    return false;
  }

  /**
   * Unlocks the currently viewed past week or other team's scoresheet for editing,
   * converting canonical `hist-` archives into persistent syncable `sheet-` records.
   */
  function unlockSheetForEditing(): void {
    const scoresheetStore = useChampsScoresheetStore();
    const fixtureStore = useChampsFixtureStore();

    isScorebookEditUnlocked.value = true;
    isHistoricalView.value = false;
    scoresheetStore.setHistoricalMode(false);

    if (scoresheetStore.activeSheet.id?.startsWith('hist-')) {
      scoresheetStore.activeSheet.id = `sheet-${scoresheetStore.activeSheet.fixtureId || Date.now()}`;
    }
    const nowMs = Date.now();
    scoresheetStore.activeSheet.homeSideUpdatedAt = nowMs;
    scoresheetStore.activeSheet.awaySideUpdatedAt = nowMs;

    upsertCanonicalHistoricalSheet(scoresheetStore.activeSheet);
    fixtureStore.registerLiveSheet(scoresheetStore.activeSheet);
    scoresheetStore.flushPersistImmediately(true);
    logger.info(`Unlocked sheet ${scoresheetStore.activeSheet.fixtureId || scoresheetStore.activeSheet.id} for scorebook editing`);
  }

  /**
   * Exits historical review mode and restores tonight's live match sheet.
   */
  function exitHistoricalView(): void {
    const scoresheetStore = useChampsScoresheetStore();
    if (historicalReturnSheet.value) {
      scoresheetStore.setActiveSheet(historicalReturnSheet.value);
      historicalReturnSheet.value = null;
    } else {
      scoresheetStore.setActiveSheet(scoresheetStore.loadStoredSheet());
    }
    scoresheetStore.setHistoricalMode(false);
    isHistoricalView.value = false;
    isScorebookEditUnlocked.value = false;
    logger.info('Exited historical review mode; restored live match sheet');
  }

  /**
   * Promotes a substitute player to official permanent team roster status.
   * Updates seasonal rosters and registers the $25 upgrade fee in the dues ledger.
   *
   * @param teamName - Official team name (e.g. "Da Pooligans")
   * @param playerName - Substitute player name (e.g. "Bill")
   * @param handicap - Official numerical handicap rating (1..10)
   */
  function promoteSubToPermanentRoster(
    teamName: string,
    playerName: string,
    handicap: number,
  ): void {
    const roster = seasonStats.value.teamRosters.find(
      (r) => r.teamName.toLowerCase() === teamName.toLowerCase(),
    );
    const teamNumber = roster?.teamNumber ?? 1;

    if (roster) {
      const existingMember = roster.members.find(
        (m) => m.playerName.toLowerCase() === playerName.toLowerCase(),
      );
      if (existingMember) {
        existingMember.handicap = handicap;
      } else {
        roster.members.push({
          playerName,
          totalPoints: 0,
          totalGamesPlayed: 0,
          totalWins: 0,
          ero: 0,
          eightOnBreak: 0,
          tenZero: 0,
          totalFeats: 0,
          handicap,
          winPercentage: 0,
        });
      }
      // Reassign and triggerRef to ensure shallowRef reactivity and Pinia $subscribe
      seasonStats.value = { ...seasonStats.value };
      triggerRef(seasonStats);
    }

    const duesStore = useChampsDuesStore();
    duesStore.recordPlayerPayment(
      teamNumber,
      playerName,
      25,
      'CASH',
      undefined,
      `Promoted sub to permanent roster: ${playerName} ($25.00 upgrade dues)`,
      'PLAYER_START',
    );

    logger.info(
      `Promoted sub ${playerName} to permanent roster for ${teamName} (Team #${teamNumber})`,
    );
  }

  /** Resolves a canonical historical match sheet by fixture ID or sheet ID */
  function getCanonicalHistoricalSheet(fixtureOrMatchId: string): ChampMatchSheet | undefined {
    return getCanonicalHistoricalSheetEngine(fixtureOrMatchId);
  }

  /** Retrieves all canonical historical sheets, optionally filtered by week number */
  function getCanonicalSheets(weekNumber?: number): ChampMatchSheet[] {
    return weekNumber ? getCanonicalSheetsForWeek(weekNumber) : getAllCanonicalHistoricalSheets();
  }

  return {
    isHistoricalView,
    isScorebookEditUnlocked,
    historicalReturnSheet,
    seasonStats,
    viewHistoricalScoresheet,
    unlockSheetForEditing,
    exitHistoricalView,
    promoteSubToPermanentRoster,
    getCanonicalHistoricalSheet,
    getCanonicalSheets,
  };
});
