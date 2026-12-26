/**
 * @file fullBackupExtra.test.ts
 * @description Extra branch coverage for fullBackup.ts (invalid JSON, unrecognized format, localStorage restore, downloadFullBackupJson).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { importFullTableRunBackup, downloadFullBackupJson } from '../fullBackup';

describe('fullBackup extra coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects malformed JSON and unrecognized backup formats', async () => {
    const badJson = await importFullTableRunBackup('{bad-json');
    expect(badJson.ok).toBe(false);

    const wrongApp = await importFullTableRunBackup(JSON.stringify({ app: 'Other', tables: {} }));
    expect(wrongApp.ok).toBe(false);
  });

  it('restores whitelisted localStorage keys and triggers browser download', async () => {
    const storageMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
    });

    const res = await importFullTableRunBackup({
      app: 'TableRun',
      schemaVersion: 1,
      exportedAt: '2026-12-25T00:00:00.000Z',
      tables: {
        tournaments: [],
        matches: [],
        players: [],
        billiardTables: [],
        venues: [],
        hardwareDevices: [],
        ownerFinancials: [],
        leagueMatchSheets: [],
      },
      storage: {
        tablerun_channel_id: 'restored-slug-99',
        evil_ignored_key: 'bad',
      },
    });
    expect(res.ok).toBe(true);
    expect(storageMap.get('tablerun_channel_id')).toBe('restored-slug-99');
    expect(storageMap.has('evil_ignored_key')).toBe(false);

    const clickSpy = vi.fn();
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { createElement: vi.fn(() => ({ href: '', download: '', click: clickSpy })) });
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:bkp'), revokeObjectURL: vi.fn() });

    await downloadFullBackupJson();
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
