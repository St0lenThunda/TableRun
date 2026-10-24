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
});
