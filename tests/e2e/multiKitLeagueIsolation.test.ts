/**
 * @file multiKitLeagueIsolation.test.ts
 * @description Cross-kit E2E isolation test verifying two different leagues
 * (Champ's 8-Ball 10-Pt Must and BCA 8-Ball Standard) run concurrently with
 * isolated Dexie keys, Pinia leagueStore state, and server sync rooms.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { db } from '../../src/db';
import { useLeagueStore } from '../../src/stores/leagueStore';
import { getNamespacedSheetKey, sheetBelongsToChannel } from '../../src/leagues/storageKey';
import { createDefaultChampMatchSheet } from '../../src/packages/champs-league/engine/champsLeagueEngine';
import type { LeagueTeam } from '../../src/packages/champs-league/types';

function makeTeam(id: string, name: string): LeagueTeam {
  return {
    id,
    name,
    captainId: `${id}-p1`,
    players: [
      { id: `${id}-p1`, name: `${name} P1`, handicap: 7, isSub: false },
      { id: `${id}-p2`, name: `${name} P2`, handicap: 6, isSub: false },
      { id: `${id}-p3`, name: `${name} P3`, handicap: 6, isSub: false },
    ],
  };
}
import {
  handlePublish,
  handleGetState,
  type SyncStorage,
} from '../../server/syncCore';

const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => {
    storageMap.set(key, String(val));
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

function createMemorySyncStorage(): SyncStorage {
  const map = new Map<string, unknown>();
  return {
    async get(key: string) {
      return map.has(key) ? JSON.parse(JSON.stringify(map.get(key))) : null;
    },
    async set(key: string, value: unknown) {
      map.set(key, JSON.parse(JSON.stringify(value)));
    },
    async delete(key: string) {
      map.delete(key);
    },
    async update<T>(key: string, fn: (cur: T | null) => T | null) {
      const cur = (map.has(key) ? JSON.parse(JSON.stringify(map.get(key))) : null) as T | null;
      const next = fn(cur);
      if (next !== null) map.set(key, JSON.parse(JSON.stringify(next)));
      return next as T;
    },
  };
}

describe('Multi-Kit League Isolation E2E', () => {
  beforeEach(async () => {
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    setActivePinia(createPinia());
    await db.leagueMatchSheets.clear();
  });

  afterEach(() => {
    storageMap.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('isolates W1-T1 Dexie rows and server rooms across Champs 8-Ball and BCA 8-Ball', async () => {
    const leagueStore = useLeagueStore();
    const serverStorage = createMemorySyncStorage();

    // 1. Venue A configures Champ's 8-Ball on champs-billiards-8ball
    leagueStore.configureLeague({
      leagueId: 'champs-2026',
      leagueName: "Champ's North 8-Ball",
      kitId: 'champs-8ball-10pt',
      channelId: 'champs-billiards-8ball',
      teamCount: 7,
      tableCount: 3,
      seasonStartDate: '2026-09-01',
    });
    expect(leagueStore.activeKit.id).toBe('champs-8ball-10pt');

    const champsSheet = createDefaultChampMatchSheet(
      makeTeam('c-home', 'Champs Team A'),
      makeTeam('c-away', 'Champs Team B'),
      '2026-09-01',
    );
    champsSheet.fixtureId = 'W1-T1';
    champsSheet.channelId = 'champs-billiards-8ball';
    champsSheet.id = getNamespacedSheetKey('champs-billiards-8ball', 'W1-T1');
    await db.leagueMatchSheets.put(JSON.parse(JSON.stringify(champsSheet)));

    // 2. Venue B configures BCA 8-Ball on bca-tuesday-west with identical fixtureId W1-T1
    leagueStore.configureLeague({
      leagueId: 'bca-west-2026',
      leagueName: 'BCA Tuesday West',
      kitId: 'bca-8ball-standard',
      channelId: 'bca-tuesday-west',
      teamCount: 8,
      tableCount: 5,
      seasonStartDate: '2026-09-08',
    });
    expect(leagueStore.activeKit.id).toBe('bca-8ball-standard');
    expect(leagueStore.venueTableCount).toBe(5);

    const bcaSheet = createDefaultChampMatchSheet(
      makeTeam('b-home', 'BCA Sharks'),
      makeTeam('b-away', 'BCA Breakers'),
      '2026-09-08',
    );
    bcaSheet.fixtureId = 'W1-T1';
    bcaSheet.channelId = 'bca-tuesday-west';
    bcaSheet.id = getNamespacedSheetKey('bca-tuesday-west', 'W1-T1');
    await db.leagueMatchSheets.put(JSON.parse(JSON.stringify(bcaSheet)));

    // 3. Verify both W1-T1 rows coexist in Dexie with zero overwrite or cross-talk
    const allRows = await db.leagueMatchSheets.toArray();
    expect(allRows).toHaveLength(2);

    const champsRows = allRows.filter((r) => sheetBelongsToChannel(r, 'champs-billiards-8ball'));
    const bcaRows = allRows.filter((r) => sheetBelongsToChannel(r, 'bca-tuesday-west'));
    expect(champsRows).toHaveLength(1);
    expect(bcaRows).toHaveLength(1);
    expect(champsRows[0].homeTeam.name).toBe('Champs Team A');
    expect(bcaRows[0].homeTeam.name).toBe('BCA Sharks');

    // 4. Verify server sync rooms keep both leagues isolated
    const resChamps = await handlePublish(serverStorage, {
      bearer: 'champs-captain-secret-16',
      clientKey: '203.0.113.1',
      rawBody: JSON.stringify({
        type: 'STATE_UPDATE',
        channel: 'champs-billiards-8ball',
        data: { leagueKitId: 'champs-8ball-10pt', isLeagueRoom: true, champsSheet },
      }),
    });
    const resBca = await handlePublish(serverStorage, {
      bearer: 'bca-captain-secret-16chars',
      clientKey: '203.0.113.2',
      rawBody: JSON.stringify({
        type: 'STATE_UPDATE',
        channel: 'bca-tuesday-west',
        data: { leagueKitId: 'bca-8ball-standard', isLeagueRoom: true, champsSheet: bcaSheet },
      }),
    });
    expect(resChamps.status).toBe(200);
    expect(resBca.status).toBe(200);

    const stateChamps = await handleGetState(serverStorage, { channel: 'champs-billiards-8ball', since: null });
    const stateBca = await handleGetState(serverStorage, { channel: 'bca-tuesday-west', since: null });
    expect((stateChamps.body as any).snapshot.data.champsSheet.homeTeam.name).toBe('Champs Team A');
    expect((stateBca.body as any).snapshot.data.champsSheet.homeTeam.name).toBe('BCA Sharks');
  });
});
