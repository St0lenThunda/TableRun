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
