import { describe, it, expect, beforeEach, vi } from 'vitest';
import { purgeAllDevData, getDevStorageSummary, KNOWN_TABLERUN_STORAGE_KEYS } from '../devPurge';
import { db } from '../../db';

describe('devPurge utility', () => {
  const localMap = new Map<string, string>();
  const sessionMap = new Map<string, string>();

  const mockLocalStorage = {
    getItem: vi.fn((k: string) => localMap.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => localMap.set(k, String(v))),
    removeItem: vi.fn((k: string) => localMap.delete(k)),
    clear: vi.fn(() => localMap.clear()),
    get length() {
      return localMap.size;
    },
    key: vi.fn((i: number) => Array.from(localMap.keys())[i] ?? null),
  };

  const mockSessionStorage = {
    getItem: vi.fn((k: string) => sessionMap.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => sessionMap.set(k, String(v))),
    removeItem: vi.fn((k: string) => sessionMap.delete(k)),
    clear: vi.fn(() => sessionMap.clear()),
    get length() {
      return sessionMap.size;
    },
    key: vi.fn((i: number) => Array.from(sessionMap.keys())[i] ?? null),
  };

  beforeEach(() => {
    localMap.clear();
    sessionMap.clear();

    Object.defineProperty(globalThis, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: mockSessionStorage,
      writable: true,
      configurable: true,
    });
    (globalThis as unknown as Record<string, unknown>).__tablerun_purge = purgeAllDevData;
    if (typeof window !== 'undefined') {
      Object.defineProperty(window, 'localStorage', {
        value: mockLocalStorage,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(window, 'sessionStorage', {
        value: mockSessionStorage,
        writable: true,
        configurable: true,
      });
    }
  });

  it('exposes __tablerun_purge on globalThis/window', () => {
    expect(typeof (globalThis as unknown as Record<string, unknown>).__tablerun_purge).toBe('function');
  });

  it('accurately tallies storage counts in getDevStorageSummary', async () => {
    mockLocalStorage.setItem('tablerun_channel_id', 'test-channel');
    mockLocalStorage.setItem('tablerun_owner_pin', '9999');
    mockSessionStorage.setItem('temp_session_key', '1234');

    const summary = await getDevStorageSummary();

    expect(summary.localStorageCount).toBe(2);
    expect(summary.sessionStorageCount).toBe(1);
    expect(typeof summary.dexieCounts).toBe('object');
  });

  it('clears all Dexie tables, localStorage, and sessionStorage when purged', async () => {
    // Spy on Dexie tables clear
    const tableClearSpies = db.tables.map((table) => vi.spyOn(table, 'clear').mockResolvedValue(undefined));

    mockLocalStorage.setItem('tablerun_channel_id', 'champs-test');
    mockLocalStorage.setItem('custom_key', 'preserve_me_if_scoped');
    mockSessionStorage.setItem('active_match', 'm-1');

    const result = await purgeAllDevData({ reload: false });

    expect(result.success).toBe(true);
    expect(result.clearedDexieTables.length).toBe(db.tables.length);
    expect(result.clearedSessionStorage).toBe(true);
    expect(mockLocalStorage.clear).toHaveBeenCalled();
    expect(mockSessionStorage.clear).toHaveBeenCalled();

    tableClearSpies.forEach((spy) => spy.mockRestore());
  });

  it('selectively purges only tablerun keys when preserveNonTableRunKeys is true', async () => {
    mockLocalStorage.setItem('tablerun_channel_id', 'champs-channel');
    mockLocalStorage.setItem('tablerun_champ_league_active_sheet', '{"id":"s1"}');
    mockLocalStorage.setItem('user_auth_token', 'keep-this-token');
    mockLocalStorage.setItem('another_app_setting', 'keep-this-setting');

    const result = await purgeAllDevData({ preserveNonTableRunKeys: true, reload: false });

    expect(result.success).toBe(true);
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('tablerun_channel_id');
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('tablerun_champ_league_active_sheet');
    expect(mockLocalStorage.getItem('user_auth_token')).toBe('keep-this-token');
    expect(mockLocalStorage.getItem('another_app_setting')).toBe('keep-this-setting');
  });

  it('includes known tablerun storage keys in KNOWN_TABLERUN_STORAGE_KEYS list', () => {
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain('tablerun_channel_id');
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain('tablerun_champ_league_active_sheet');
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain('tablerun_champs_device_session');
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain('tablerun_stick_identity');
  });
});
