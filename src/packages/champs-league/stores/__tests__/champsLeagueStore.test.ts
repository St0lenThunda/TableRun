/**
 * @file champsLeagueStore.test.ts
 * @description Unit tests for the Champ's League Pinia store.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsLeagueStore } from '../champsLeagueStore';

describe('champsLeagueStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('initializes with default sheet and modal closed', () => {
    const store = useChampsLeagueStore();
    expect(store.isOpen).toBe(false);
    expect(store.activeSheet).toBeDefined();
    expect(store.activeSheet.rounds).toHaveLength(4);
    expect(store.viewMode).toBe('matrix');
  });

  it('opens and closes modal cleanly', () => {
    const store = useChampsLeagueStore();
    store.openModal();
    expect(store.isOpen).toBe(true);

    store.closeModal();
    expect(store.isOpen).toBe(false);
  });

  it('selects and updates rack scores accurately', () => {
    const store = useChampsLeagueStore();
    store.selectRack(0, 0);

    expect(store.activeRackSelection).toEqual({ roundIndex: 0, rackIndex: 0 });
    expect(store.viewMode).toBe('drawer');
    expect(store.currentMatchup).toBeDefined();

    // Update rack score: Home 10, Away 5
    store.updateRackScore(0, 0, 10, 5);
    expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
    expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(5);
  });

  it('loads real-world photo demo and populates 4-round match sheet', () => {
    const store = useChampsLeagueStore();
    store.loadDemoSheet();

    expect(store.activeSheet.homeTotalHandicap).toBe(22);
    expect(store.activeSheet.awayTotalHandicap).toBe(18);
    expect(store.activeSheet.totalMatchPoints.home).toBe(88);
    expect(store.activeSheet.totalMatchPoints.away).toBe(121);
    expect(store.activeSheet.status).toBe('signed');
  });

  it('toggles achievement badges on individual racks', () => {
    const store = useChampsLeagueStore();
    expect(store.activeSheet.rounds[0].matchups[0].homeBadges.isERO).toBe(false);

    store.toggleBadge(0, 0, 'home', 'isERO');
    expect(store.activeSheet.rounds[0].matchups[0].homeBadges.isERO).toBe(true);

    store.toggleBadge(0, 0, 'home', 'isERO');
    expect(store.activeSheet.rounds[0].matchups[0].homeBadges.isERO).toBe(false);
  });

  it('switches active fixture cleanly and persists multiple tables simultaneously', async () => {
    const store = useChampsLeagueStore();

    // Switch to Week 10 Table 1
    const switchedT1 = await store.switchActiveFixture('W10-T1');
    expect(switchedT1).toBe(true);
    expect(store.activeSheet.fixtureId).toBe('W10-T1');
    expect(store.liveSheets['W10-T1']).toBeDefined();

    // Score a rack on Table 1: Home 10, Away 4
    store.updateRackScore(0, 0, 10, 4);
    expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);

    // Switch to Week 10 Table 3
    const switchedT3 = await store.switchActiveFixture('W10-T3');
    expect(switchedT3).toBe(true);
    expect(store.activeSheet.fixtureId).toBe('W10-T3');
    expect(store.liveSheets['W10-T3']).toBeDefined();

    // Table 3 is blank/unscored
    expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBeNull();

    // Switch back to Table 1 -> previous scores remain intact!
    await store.switchActiveFixture('W10-T1');
    expect(store.activeSheet.fixtureId).toBe('W10-T1');
    expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
  });

  it('defensively merges remote sheets matching active fixture and isolates non-active tables', async () => {
    const store = useChampsLeagueStore();

    // Currently on Table 1
    await store.switchActiveFixture('W10-T1');

    // Create remote payload for Table 3
    await store.switchActiveFixture('W10-T3');
    const table3Sheet = JSON.parse(JSON.stringify(store.activeSheet));
    table3Sheet.rounds[0].matchups[0].homeScore = 10;
    table3Sheet.rounds[0].matchups[0].awayScore = 8;

    // Switch back to Table 1
    await store.switchActiveFixture('W10-T1');
    expect(store.activeSheet.fixtureId).toBe('W10-T1');

    // Remote sync arrives for Table 3
    store.syncRemoteSheet(table3Sheet);

    // Active sheet must NOT be overwritten by Table 3's incoming broadcast
    expect(store.activeSheet.fixtureId).toBe('W10-T1');

    // But liveSheets['W10-T3'] must be updated with the remote score!
    expect(store.liveSheets['W10-T3']).toBeDefined();
    expect(store.liveSheets['W10-T3'].rounds[0].matchups[0].homeScore).toBe(10);
    expect(store.liveSheets['W10-T3'].rounds[0].matchups[0].awayScore).toBe(8);
  });

  it('defaults venueTableCount to 3 tables and allows adjusting up to 5', () => {
    const store = useChampsLeagueStore();
    expect(store.venueTableCount).toBe(3);

    store.setVenueTableCount(5);
    expect(store.venueTableCount).toBe(5);

    store.setVenueTableCount(4);
    expect(store.venueTableCount).toBe(4);
  });

  it('reassigns active sheet table number and updates fixture identifier cleanly', () => {
    const store = useChampsLeagueStore();
    store.activeSheet.weekNumber = 10;
    store.setSheetTableNumber(5);

    expect(store.activeSheet.tableNumber).toBe(5);
    expect(store.activeSheet.fixtureId).toBe('W10-T5');
    expect(store.liveSheets['W10-T5']).toBeDefined();
  });

  it('adds and removes league tables and rebalances displaced liveSheets onto active tables', () => {
    const store = useChampsLeagueStore();
    store.setVenueTableCount(3);
    store.addLeagueTable();
    expect(store.venueTableCount).toBe(4);

    store.activeSheet.weekNumber = 10;
    store.setSheetTableNumber(4);
    expect(store.liveSheets['W10-T4']).toBeDefined();

    store.removeLeagueTable();
    expect(store.venueTableCount).toBe(3);
    expect(store.activeSheet.tableNumber).toBe(1);
    expect(store.activeSheet.fixtureId).toBe('W10-T1');
    expect(store.liveSheets['W10-T4']).toBeUndefined();
    expect(store.liveSheets['W10-T1']).toBeDefined();
  });
});
