/**
 * @file ownerAndTableStoreExtra.test.ts
 * @description Extra branch & action coverage for ownerStore and tableStore.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useOwnerStore } from '../ownerStore';
import { useTableStore } from '../tableStore';
import { useBracketStore } from '../bracketStore';
import { useLeagueStore } from '../leagueStore';
import { db } from '../../db';

const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storageMap.set(k, v);
  },
  removeItem: (k: string) => {
    storageMap.delete(k);
  },
  clear: () => {
    storageMap.clear();
  },
};

describe('ownerStore & tableStore extra coverage', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    setActivePinia(createPinia());
    await db.venues.clear();
    await db.hardwareDevices.clear();
    await db.ownerFinancials.clear();
    await db.billiardTables.clear();
  });

  it('initializes ownerStore from Dexie, updates PIN, manages venues, hardware, and financials', async () => {
    const owner = useOwnerStore();
    await owner.initOwnerStore();
    expect(owner.venues.length).toBeGreaterThanOrEqual(1);

    // Invalid PIN updates rejected
    expect(owner.updateOwnerPin('0000', '9999')).toBe(false);
    expect(owner.updateOwnerPin('0415', '12')).toBe(false);
    expect(owner.updateOwnerPin('0415', '5678')).toBe(true);

    // Create & switch venue with associated LeagueRuleKit
    const v = await owner.createVenue({ name: 'Side Pocket', slug: 'side-pocket', leagueKitId: 'bca-8ball-standard' });
    owner.setActiveVenue(v.id);
    expect(owner.activeVenueId).toBe(v.id);
    expect(useLeagueStore().activeKitId).toBe('bca-8ball-standard');

    await owner.updateVenue(v.id, { leagueKitId: 'apa-8ball-points' });
    expect(useLeagueStore().activeKitId).toBe('apa-8ball-points');

    // Financial CRUD
    const rec = await owner.createFinancialRecord({
      venueId: v.id,
      entryType: 'SAAS_SUBSCRIPTION',
      amount: 42,
      description: 'Monthly sub',
      date: Date.now(),
      status: 'PAID',
    });
    await owner.updateFinancialRecord(rec.id, { status: 'PENDING' });
    expect(owner.financials.find((f) => f.id === rec.id)?.status).toBe('PENDING');
    await owner.deleteFinancialRecord(rec.id);
    expect(owner.financials.some((f) => f.id === rec.id)).toBe(false);

    // Seed sample venues & ledger
    const seedRes = await owner.seedSampleVenuesAndLedger();
    expect(seedRes.venuesAdded).toBe(3);
    expect(seedRes.recordsAdded).toBeGreaterThan(0);

    // Delete hardware device
    const dev = await owner.createHardwareDevice({
      name: 'Temp Stick',
      serialNumber: 'TR-TEMP-99',
      deviceType: 'ONN_GOOGLE_TV',
      status: 'IN_STOCK',
      assignedScreen: 'DISPLAY',
      preconfigured: false,
    });
    await owner.deleteHardwareDevice(dev.id);
    expect(owner.hardwareList.some((d) => d.id === dev.id)).toBe(false);
  });

  it('handles tableStore add, remove, clear, and remote table sync', async () => {
    const bracket = useBracketStore();
    await bracket.initDemoTournament('SINGLE_ELIMINATION', 4, '8-BALL', 5);
    const matchId = bracket.matches[0].id;

    const tables = useTableStore();
    await tables.initTables();
    const initialCount = tables.tables.length;

    const added = await tables.addTable({ tableNumber: initialCount + 1, name: 'Diamond 7ft', size: '7ft' });
    expect(tables.tables.length).toBe(initialCount + 1);

    await tables.assignMatchToTable(added.id, matchId);
    expect(tables.tables.find((t) => t.id === added.id)?.currentMatchId).toBe(matchId);

    await tables.unassignTable(added.id);
    expect(tables.tables.find((t) => t.id === added.id)?.status).toBe('AVAILABLE');

    await tables.removeTable(added.id);
    expect(tables.tables.length).toBe(initialCount);

    await tables.addNextTable();
    await tables.resetAllTables();

    tables.applyRemoteTables([
      { id: 'tbl-remote-1', tableNumber: 1, name: 'Table 1', size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    ]);
    expect(tables.tables).toHaveLength(1);
  });
});
