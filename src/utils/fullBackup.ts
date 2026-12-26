/**
 * @file fullBackup.ts
 * @description 1-click full IndexedDB + localStorage backup and restore utility for TableRun.
 * Protects tournaments, league seasons, and owner ledgers against accidental browser data clears.
 */

import { db } from '../db';

export interface FullBackupPayload {
  schemaVersion: 1;
  app: 'TableRun';
  exportedAt: string;
  tables: {
    tournaments: unknown[];
    matches: unknown[];
    players: unknown[];
    billiardTables: unknown[];
    venues: unknown[];
    hardwareDevices: unknown[];
    ownerFinancials: unknown[];
    leagueMatchSheets: unknown[];
  };
  storage: Record<string, string>;
}

const BACKUP_STORAGE_KEYS = [
  'tablerun_channel_id',
  'tablerun_league_channel_id',
  'tablerun_auto_assign',
  'tablerun_payout_config',
];

/**
 * Exports all local Dexie tables and key localStorage settings into a portable JSON object.
 */
export async function exportFullTableRunBackup(): Promise<FullBackupPayload> {
  const [
    tournaments,
    matches,
    players,
    billiardTables,
    venues,
    hardwareDevices,
    ownerFinancials,
    leagueMatchSheets,
  ] = await Promise.all([
    db.tournaments.toArray(),
    db.matches.toArray(),
    db.players.toArray(),
    db.billiardTables.toArray(),
    db.venues.toArray(),
    db.hardwareDevices.toArray(),
    db.ownerFinancials.toArray(),
    db.leagueMatchSheets.toArray(),
  ]);

  const storage: Record<string, string> = {};
  if (typeof localStorage !== 'undefined') {
    for (const k of BACKUP_STORAGE_KEYS) {
      const val = localStorage.getItem(k);
      if (val !== null) storage[k] = val;
    }
  }

  return {
    schemaVersion: 1,
    app: 'TableRun',
    exportedAt: new Date().toISOString(),
    tables: {
      tournaments,
      matches,
      players,
      billiardTables,
      venues,
      hardwareDevices,
      ownerFinancials,
      leagueMatchSheets,
    },
    storage,
  };
}

/**
 * Restores a full TableRun JSON backup into local Dexie IndexedDB and localStorage.
 */
export async function importFullTableRunBackup(
  raw: string | FullBackupPayload,
): Promise<{ ok: boolean; error?: string; restoredRecords: number }> {
  let parsed: FullBackupPayload;
  try {
    parsed = typeof raw === 'string' ? (JSON.parse(raw) as FullBackupPayload) : raw;
  } catch {
    return { ok: false, error: 'Invalid JSON backup file.', restoredRecords: 0 };
  }

  if (!parsed || parsed.app !== 'TableRun' || !parsed.tables) {
    return { ok: false, error: 'Unrecognized TableRun backup format.', restoredRecords: 0 };
  }

  const t = parsed.tables;
  let restoredRecords = 0;

  const putTable = async (table: { bulkPut: (rows: any[]) => Promise<unknown> }, rows: unknown) => {
    if (Array.isArray(rows) && rows.length > 0) {
      await table.bulkPut(rows);
      restoredRecords += rows.length;
    }
  };

  await Promise.all([
    putTable(db.tournaments, t.tournaments),
    putTable(db.matches, t.matches),
    putTable(db.players, t.players),
    putTable(db.billiardTables, t.billiardTables),
    putTable(db.venues, t.venues),
    putTable(db.hardwareDevices, t.hardwareDevices),
    putTable(db.ownerFinancials, t.ownerFinancials),
    putTable(db.leagueMatchSheets, t.leagueMatchSheets),
  ]);

  if (typeof localStorage !== 'undefined' && parsed.storage && typeof parsed.storage === 'object') {
    for (const [k, v] of Object.entries(parsed.storage)) {
      if (BACKUP_STORAGE_KEYS.includes(k) && typeof v === 'string') {
        localStorage.setItem(k, v);
      }
    }
  }

  return { ok: true, restoredRecords };
}

/**
 * Triggers a browser download of the full TableRun JSON backup.
 */
export async function downloadFullBackupJson(): Promise<void> {
  if (typeof window === 'undefined') return;
  const payload = await exportFullTableRunBackup();
  const ymd = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tablerun-full-backup-${ymd}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
