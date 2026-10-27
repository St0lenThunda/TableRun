/**
 * @file index.ts
 * @description Local-First IndexedDB database instance using Dexie.js.
 * Implements ADR-001 by persisting all tournaments, players, matches, and tables
 * locally in the browser so directors can run tournaments offline in pool halls
 * without Wi-Fi dropouts causing data loss.
 */

import Dexie, { type Table } from 'dexie';
import type { Tournament, Match, Player } from '../types/bracket';
import { logger } from '../utils/logger';

/**
 * Physical billiard table representation for tournament scheduling.
 */
export interface BilliardTable {
  id: string;
  name: string;
  tableNumber: number;
  size: '7ft' | '8ft' | '9ft';
  status: 'AVAILABLE' | 'IN_MATCH' | 'WARMUP' | 'RESERVED' | 'MAINTENANCE';
  currentMatchId: string | null;
}

/** Standard default venue tables seeded on first offline launch */
export const DEFAULT_VENUE_TABLES: BilliardTable[] = [
  { id: 'tbl-1', name: 'Table 1 (Diamond 9ft)', tableNumber: 1, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  { id: 'tbl-2', name: 'Table 2 (Diamond 9ft)', tableNumber: 2, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  { id: 'tbl-3', name: 'Table 3 (Gold Crown 9ft)', tableNumber: 3, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  { id: 'tbl-4', name: 'Table 4 (Gold Crown 9ft)', tableNumber: 4, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  { id: 'tbl-5', name: 'Table 5 (Diamond 9ft)', tableNumber: 5, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  { id: 'tbl-6', name: 'Table 6 (Gold Crown 9ft)', tableNumber: 6, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
];

/**
 * Dexie database class holding the TableRun offline-first tables.
 */
export class TableRunDB extends Dexie {
  tournaments!: Table<Tournament, string>;
  players!: Table<Player, string>;
  matches!: Table<Match, string>;
  billiardTables!: Table<BilliardTable, string>;

  constructor() {
    super('TableRunDB');

    /**
     * Define the schema versions.
     * Note: IndexedDB indexes are declared here (primary key followed by comma-separated indexed fields).
     */
    this.version(1).stores({
      tournaments: 'id, format, status, createdAt',
      players: 'id, name, seed, fargoRate',
      matches: 'id, tournamentId, bracketType, round, status, tableId',
      billiardTables: 'id, tableNumber, status, currentMatchId',
    });
  }
}

/** Central database singleton */
export const db = new TableRunDB();

// Log database connection
db.open()
  .then(() => {
    logger.info('Dexie.js database connected successfully to TableRunDB');
  })
  .catch((err) => {
    logger.error('Failed to initialize Dexie.js database', err);
  });
