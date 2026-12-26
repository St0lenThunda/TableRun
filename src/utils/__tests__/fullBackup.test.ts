import { describe, it, expect } from 'vitest';
import { db } from '../../db';
import { exportFullTableRunBackup, importFullTableRunBackup } from '../fullBackup';

describe('fullBackup utility', () => {
  it('exports and restores Dexie tables cleanly', async () => {
    await db.venues.put({
      id: 'v-bak-1',
      name: 'Backup Test Hall',
      slug: 'backup-test-hall',
      isPrimary: false,
      tableInventory: [],
      licenseTier: 'COMMERCIAL_ROOM',
      monthlyFee: 42,
      subscriptionStatus: 'ACTIVE',
      leagueEnabled: true,
      createdAt: 1000,
      updatedAt: 1000,
    });

    const exported = await exportFullTableRunBackup();
    expect(exported.app).toBe('TableRun');
    expect(exported.tables.venues.length).toBeGreaterThanOrEqual(1);

    await db.venues.clear();
    const res = await importFullTableRunBackup(JSON.stringify(exported));
    expect(res.ok).toBe(true);
    expect(res.restoredRecords).toBeGreaterThanOrEqual(1);

    const restored = await db.venues.get('v-bak-1');
    expect(restored?.name).toBe('Backup Test Hall');
  });

  it('rejects malformed backup payloads', async () => {
    const res = await importFullTableRunBackup('{"invalid":true}');
    expect(res.ok).toBe(false);
  });
});
