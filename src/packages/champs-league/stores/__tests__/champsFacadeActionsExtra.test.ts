/**
 * @file champsFacadeActionsExtra.test.ts
 * @description Extra coverage for champsLeagueStore facade delegated actions and fixture routing.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsLeagueStore } from '../champsLeagueStore';

describe('champsLeagueStore facade extra coverage', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('exercises UI, scoring, roster, signature, and table delegation actions', () => {
    const store = useChampsLeagueStore();
    store.openModal();
    expect(store.isOpen).toBe(true);
    expect(store.viewMode).toBe('matrix');

    store.setViewMode('drawer');
    expect(store.viewMode).toBe('drawer');
    store.setActiveViewTab('standings');
    expect(store.activeViewTab).toBe('standings');

    store.loadDemoSheet();
    store.selectRack(1, 0);
    expect(store.activeRackSelection).toEqual({ roundIndex: 1, rackIndex: 0 });
    store.updateRackScore(1, 0, 10, 4);
    store.autoFillOpponentScores('home');
    store.toggleBadge(1, 0, 'home', 'isERO');
    store.closeDrawer();
    expect(store.activeRackSelection).toBeNull();

    store.updatePlayer('home', 0, 'Updated Player', 8);
    store.substitutePlayer('away', 1, { id: 'sub-1', name: 'Sub Player', handicap: 6, isSub: true });
    store.updateTeamName('home', 'Renamed Home');
    expect(store.activeSheet.homeTeam.name).toBe('Renamed Home');

    store.signSheet('home', 'sig-1');
    store.signSheet('away', 'sig-2');
    store.clearSignatures();
    expect(store.activeSheet.homeCaptainSignature).toBeNull();

    store.setVenueTableCount(4);
    const addedTable = store.addLeagueTable();
    expect(addedTable).toBe(5);
    store.setSheetTableNumber(2);
    expect(store.activeSheet.tableNumber).toBe(2);
    store.removeLeagueTable();

    store.resetSheet();
    store.closeModal();
    expect(store.isOpen).toBe(false);
  });
});
