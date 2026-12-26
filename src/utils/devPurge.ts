/**
 * @file devPurge.ts
 * @description Safe development and test fixture purge utility for TableRun.
 * Completely wipes local IndexedDB tables, active league match sheets,
 * device session assignments, TV channel pairings, and localStorage tokens,
 * allowing developers and test runners to return TableRun to a factory-fresh zero state.
 */

import { db } from '../db';
import { logger } from './logger';

/**
 * Configuration options for development data purge.
 */
export interface DevPurgeOptions {
  /**
   * Whether to automatically reload the page after wiping storage.
   * Defaults to false in Node/Vitest environments, true in browser when unspecified.
   */
  reload?: boolean;
  /**
   * Whether to target only TableRun-specific localStorage keys (prefixed with "tablerun_")
   * or wipe the entire localStorage store for this origin.
   * Defaults to false (wipes all localStorage for origin).
   */
  preserveNonTableRunKeys?: boolean;
}

/**
 * Result details from a development data purge.
 */
export interface DevPurgeResult {
  success: boolean;
  clearedDexieTables: string[];
  clearedLocalStorageCount: number;
  clearedSessionStorage: boolean;
  error?: string;
}

/**
 * Known TableRun storage keys for telemetry and surgical cleanup.
 */
export const KNOWN_TABLERUN_STORAGE_KEYS = [
  'tablerun_channel_id',
  'tablerun_owner_pin',
  'tablerun_active_venue',
  'tablerun_champ_league_active_sheet',
  'tablerun_champs_device_session',
  'tablerun_champs_table_count',
  'tablerun_champs_live_tables_collapsed',
  'tablerun_champs_dues_payments',
  'tablerun_stick_identity',
  'tablerun_tv_feed',
  'tablerun_tv_layout',
  'tablerun_tv_overscan',
  'tablerun_tv_ads',
  'tablerun_mobile_director_mode',
  'tablerun_haptics_enabled',
  'tablerun_feedback_history',
  'tablerun_sponsors',
  'tablerun_sponsor_demo_mode',
  'tablerun_payout_config',
  'tablerun_calcutta_state',
  'tablerun_auto_assign_tables',
  'tablerun_device_locale',
  'tablerun_tv_display_locale',
] as const;

/**
 * Safe accessor for the global storage object across browser and test environments.
 */
function getStorage(type: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    if (typeof window !== 'undefined' && window[type]) {
      return window[type];
    }
    if (typeof globalThis !== 'undefined' && (globalThis as unknown as Record<string, Storage>)[type]) {
      return (globalThis as unknown as Record<string, Storage>)[type];
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

/**
 * Inspects and tallies current local storage records across Dexie and LocalStorage.
 * Useful for diagnostics modals and pre-purge verification summaries.
 *
 * @returns Object with record counts per Dexie table and localStorage key count.
 */
export async function getDevStorageSummary(): Promise<{
  dexieCounts: Record<string, number>;
  totalDexieRecords: number;
  localStorageCount: number;
  sessionStorageCount: number;
}> {
  const dexieCounts: Record<string, number> = {};
  let totalDexieRecords = 0;

  try {
    if (db && Array.isArray(db.tables)) {
      for (const table of db.tables) {
        try {
          const count = await table.count();
          dexieCounts[table.name] = count;
          totalDexieRecords += count;
        } catch {
          dexieCounts[table.name] = 0;
        }
      }
    }
  } catch (err) {
    logger.warn('[devPurge] Failed to read Dexie table counts:', err);
  }

  const local = getStorage('localStorage');
  const session = getStorage('sessionStorage');

  return {
    dexieCounts,
    totalDexieRecords,
    localStorageCount: local ? local.length : 0,
    sessionStorageCount: session ? session.length : 0,
  };
}

/**
 * Completely purges all local development and runtime tournament data.
 *
 * Execution Steps:
 * 1. Iterates all Dexie.js tables (`tournaments`, `matches`, `players`, `leagueMatchSheets`, etc.) and clears them.
 * 2. Clears browser localStorage (all or `tablerun_` prefixed keys based on options).
 * 3. Clears browser sessionStorage.
 * 4. Optionally reloads the page to reboot all Pinia stores and Vue reactive states with clean zero-state defaults.
 *
 * @param options - Configuration controlling reload and key filtering.
 * @returns Details on which tables and keys were purged.
 */
export async function purgeAllDevData(options: DevPurgeOptions = {}): Promise<DevPurgeResult> {
  const clearedDexieTables: string[] = [];
  let clearedLocalStorageCount = 0;
  let clearedSessionStorage = false;

  logger.info('[devPurge] Initiating full development data purge...');

  try {
    // 1. Clear all Dexie.js IndexedDB tables
    if (db && Array.isArray(db.tables)) {
      for (const table of db.tables) {
        try {
          await table.clear();
          clearedDexieTables.push(table.name);
        } catch (err) {
          logger.warn(`[devPurge] Table ${table.name} clear skipped:`, err);
        }
      }
      logger.info(`[devPurge] Cleared ${clearedDexieTables.length} Dexie tables: ${clearedDexieTables.join(', ')}`);
    }

    // 2. Clear LocalStorage
    const local = getStorage('localStorage');
    if (local) {
      if (options.preserveNonTableRunKeys) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < local.length; i++) {
          const key = local.key(i);
          if (
            key &&
            (key.startsWith('tablerun_') ||
              KNOWN_TABLERUN_STORAGE_KEYS.includes(key as unknown as (typeof KNOWN_TABLERUN_STORAGE_KEYS)[number]))
          ) {
            keysToRemove.push(key);
          }
        }
        for (const k of keysToRemove) {
          local.removeItem(k);
          clearedLocalStorageCount++;
        }
      } else {
        clearedLocalStorageCount = local.length;
        local.clear();
      }
      logger.info(`[devPurge] Cleared ${clearedLocalStorageCount} localStorage items`);
    }

    // 3. Clear SessionStorage
    const session = getStorage('sessionStorage');
    if (session) {
      session.clear();
      clearedSessionStorage = true;
      logger.info('[devPurge] Cleared sessionStorage');
    }

    // 4. Optional Reload
    if (options.reload && typeof window !== 'undefined' && typeof window.location !== 'undefined') {
      logger.info('[devPurge] Reloading application to reboot stores with clean zero state...');
      window.location.reload();
    }

    return {
      success: true,
      clearedDexieTables,
      clearedLocalStorageCount,
      clearedSessionStorage,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error('[devPurge] Data purge failed:', errorMsg);
    return {
      success: false,
      clearedDexieTables,
      clearedLocalStorageCount,
      clearedSessionStorage,
      error: errorMsg,
    };
  }
}

// Expose on globalThis and window in browser environment for rapid developer console 1-line execution:
// window.__tablerun_purge()
if (typeof globalThis !== 'undefined') {
  (globalThis as unknown as Record<string, unknown>).__tablerun_purge = purgeAllDevData;
}
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__tablerun_purge = purgeAllDevData;
}
