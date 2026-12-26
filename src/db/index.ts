/**
 * @file index.ts
 * @description Local-First IndexedDB database instance using Dexie.js.
 * Implements ADR-001 by persisting all tournaments, players, matches, and tables
 * locally in the browser so directors can run tournaments offline in pool halls
 * without Wi-Fi dropouts causing data loss.
 */

import Dexie, { type Table } from 'dexie';
import type { Tournament, Match, Player } from '../types/bracket';
import type { VenueProfile, HardwareDevice, OwnerFinancialRecord } from '../types/owner';
import type { ChampMatchSheet } from '../packages/champs-league/types';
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
 * DEMO SEED DATA (non-production fictional defaults seeded on first offline launch).
 * Phone `(312) 555-0199`, `champsbilliards.com`, and `LIC-CHAMPS-88219-PRO`
 * are placeholder demo values; Wi-Fi password is intentionally left blank.
 */
export const DEFAULT_PRIMARY_VENUE: VenueProfile = {
  id: 'venue-champs-billiards',
  name: "Champ's Billiards & Sports Lounge",
  slug: 'champs-billiards',
  address: '1420 S Michigan Ave, Chicago, IL',
  contactName: 'Dave Kowalski (General Manager)',
  contactPhone: '(312) 555-0199',
  contactEmail: 'gm@champsbilliards.com',
  wifiSsid: 'Venue_Guest_WiFi',
  wifiPassword: '',
  tableInventory: [
    { id: 'tbl-inv-1', tableNumber: 1, name: 'Table 1', size: '9ft', model: 'Diamond Pro-Am', isAvailable: true },
    { id: 'tbl-inv-2', tableNumber: 2, name: 'Table 2', size: '9ft', model: 'Diamond Pro-Am', isAvailable: true },
    { id: 'tbl-inv-3', tableNumber: 3, name: 'Table 3', size: '9ft', model: 'Brunswick Gold Crown IV', isAvailable: true },
    { id: 'tbl-inv-4', tableNumber: 4, name: 'Table 4', size: '9ft', model: 'Brunswick Gold Crown IV', isAvailable: true },
    { id: 'tbl-inv-5', tableNumber: 5, name: 'Table 5', size: '9ft', model: 'Diamond Pro-Am', isAvailable: true },
    { id: 'tbl-inv-6', tableNumber: 6, name: 'Table 6', size: '9ft', model: 'Brunswick Gold Crown IV', isAvailable: true },
  ],
  licenseTier: 'COMMERCIAL_ROOM',
  licenseKey: 'LIC-CHAMPS-88219-PRO',
  monthlyFee: 42,
  monthlySaaSDueDay: 1,
  subscriptionStatus: 'ACTIVE',
  leagueEnabled: true,
  tdAdminFeeDefault: 5,
  adRevSharePercent: 50,
  isPrimary: true,
  defaultDisplayLocale: 'en',
  notes: '[DEMO SEED] Replace with your venue door code and shift notes.',
  createdAt: 1761600000000,
  updatedAt: 1761600000000,
};

/** Default streaming sticks deployed at primary venue and held in warehouse stock */
export const DEFAULT_HARDWARE_DEVICES: HardwareDevice[] = [
  {
    id: 'dev-onn-4k-01',
    venueId: 'venue-champs-billiards',
    name: 'Main Bar North Overheads',
    deviceType: 'ONN_GOOGLE_TV',
    assignedScreen: 'Main Horseshoe Bar (65" TCL 4K)',
    status: 'DEPLOYED',
    preconfigured: true,
    unitCost: 20,
    serialNumber: 'TR-STICK-001',
    macAddress: 'E4:5F:01:8A:2B:3C',
    ipAddress: '192.168.1.145',
    pairingPin: '739281',
    kioskBrowser: 'TV_BRO',
    defaultFeed: 'TOURNAMENT',
    overscanMode: 'MINIMAL',
    notes: 'Mounted on swivel ceiling mount above draft taps. Plugged into HDMI 2.',
    deployedAt: 1761600000000,
    lastSeenAt: Date.now(),
  },
  {
    id: 'dev-onn-4k-02',
    venueId: 'venue-champs-billiards',
    name: 'Diamond Arena Projector',
    deviceType: 'ONN_GOOGLE_TV',
    assignedScreen: 'Table 1 & 2 Championship Arena (Optoma 1080p)',
    status: 'DEPLOYED',
    preconfigured: true,
    unitCost: 20,
    serialNumber: 'TR-STICK-002',
    macAddress: 'E4:5F:01:8A:9D:4E',
    ipAddress: '192.168.1.146',
    pairingPin: '482910',
    kioskBrowser: 'TV_BRO',
    defaultFeed: 'LEAGUE',
    overscanMode: 'SAFE',
    notes: 'Connected to ceiling projector via HDMI amplifier.',
    deployedAt: 1761600000000,
    lastSeenAt: Date.now(),
  },
  {
    id: 'dev-onn-stock-03',
    venueId: 'IN_STOCK',
    name: 'onn. 4K Stock Unit #3',
    deviceType: 'ONN_GOOGLE_TV',
    assignedScreen: 'Trunk Kit / Ready to Deploy',
    status: 'IN_STOCK',
    preconfigured: true,
    unitCost: 20,
    serialNumber: 'TR-STICK-003',
    pairingPin: '618402',
    kioskBrowser: 'TV_BRO',
    defaultFeed: 'AUTO',
    overscanMode: 'MINIMAL',
    notes: 'Pre-flashed with TV Bro & TableRun PWA. Includes HDMI extender & USB power brick.',
    deployedAt: 1761686400000,
  },
  {
    id: 'dev-onn-stock-04',
    venueId: 'IN_STOCK',
    name: 'onn. 4K Stock Unit #4',
    deviceType: 'ONN_GOOGLE_TV',
    assignedScreen: 'Warehouse Shelf (Factory Sealed)',
    status: 'IN_STOCK',
    preconfigured: false,
    unitCost: 20,
    serialNumber: 'TR-STICK-004',
    pairingPin: '904157',
    kioskBrowser: 'TV_BRO',
    defaultFeed: 'AUTO',
    overscanMode: 'MINIMAL',
    notes: 'Unopened retail box from Walmart batch.',
    deployedAt: 1761686400000,
  },
];

/**
 * Persisted simulation session manifest stored in Dexie.js.
 */
export interface PersistedSimulationRecord {
  /** Unique simulation run ID (e.g. 'sim_1731120000000_abc12') */
  id: string;
  /** Human-readable session name (e.g. 'Friday 8-Ball Night Soak') */
  name: string;
  /** Primary league or tournament format key */
  format: string;
  /** Master PRNG seed guaranteeing bit-exact reproducibility */
  seed: number;
  /** Last recorded playback status */
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'STEPPING' | 'COMPLETED';
  /** Last virtual simulation clock in milliseconds */
  virtualClock: number;
  /** Serialized simulation context configuration */
  config: Record<string, unknown>;
  /** Cumulative telemetry metrics */
  metrics: Record<string, unknown>;
  /** Optional aggregate results if simulation was a Monte Carlo batch */
  monteCarloResults?: unknown;
  /** Creation epoch timestamp */
  createdAt: number;
  /** Last updated epoch timestamp */
  updatedAt: number;
}
export type SimulationRecord = PersistedSimulationRecord;

/**
 * Persisted world state snapshot for offline time travel and replay.
 */
export interface PersistedSimulationSnapshotRecord {
  /** Unique snapshot persistence ID (e.g. 'snap_sim_1731120000000_42') */
  id: string;
  /** Foreign key pointing to parent simulation session */
  simulationId: string;
  /** Internal snapshot identifier generated by SimulationContext */
  snapshotId: string;
  /** User or system label (e.g. 'auto_save', 'before_dispute', 'round_2_start') */
  label: string;
  /** Virtual clock timestamp when snapshot was captured */
  virtualTimestamp: number;
  /** Bit-exact serialized world snapshot payload */
  snapshot: unknown;
  /** Creation epoch timestamp */
  createdAt: number;
}
export type SimulationSnapshotRecord = PersistedSimulationSnapshotRecord;

/**
 * Dexie database class holding the TableRun offline-first tables.
 */
export class TableRunDB extends Dexie {
  tournaments!: Table<Tournament, string>;
  players!: Table<Player, string>;
  matches!: Table<Match, string>;
  billiardTables!: Table<BilliardTable, string>;
  venues!: Table<VenueProfile, string>;
  hardwareDevices!: Table<HardwareDevice, string>;
  ownerFinancials!: Table<OwnerFinancialRecord, string>;
  leagueMatchSheets!: Table<ChampMatchSheet, string>;
  // --- Milestone 5: Swarm Simulation Persistence Tables ---
  simulations!: Table<PersistedSimulationRecord, string>;
  simulationSnapshots!: Table<PersistedSimulationSnapshotRecord, string>;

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

    this.version(2).stores({
      tournaments: 'id, format, status, createdAt',
      players: 'id, name, seed, fargoRate',
      matches: 'id, tournamentId, bracketType, round, status, tableId',
      billiardTables: 'id, tableNumber, status, currentMatchId',
      venues: 'id, slug, isPrimary, createdAt',
      hardwareDevices: 'id, venueId, deviceType, assignedScreen, lastSeenAt',
      ownerFinancials: 'id, venueId, entryType, date, status',
    });

    this.version(3).stores({
      tournaments: 'id, format, status, createdAt',
      players: 'id, name, seed, fargoRate',
      matches: 'id, tournamentId, bracketType, round, status, tableId',
      billiardTables: 'id, tableNumber, status, currentMatchId',
      venues: 'id, slug, isPrimary, createdAt',
      hardwareDevices: 'id, venueId, deviceType, assignedScreen, lastSeenAt',
      ownerFinancials: 'id, venueId, entryType, date, status',
      leagueMatchSheets: 'id, fixtureId, weekNumber, date, status',
    });

    this.version(4).stores({
      tournaments: 'id, format, status, createdAt',
      players: 'id, name, seed, fargoRate',
      matches: 'id, tournamentId, bracketType, round, status, tableId',
      billiardTables: 'id, tableNumber, status, currentMatchId',
      venues: 'id, slug, isPrimary, createdAt',
      hardwareDevices: 'id, venueId, deviceType, assignedScreen, lastSeenAt',
      ownerFinancials: 'id, venueId, entryType, date, status',
      leagueMatchSheets: 'id, fixtureId, weekNumber, date, status',
      simulations: 'id, format, status, createdAt, updatedAt',
      simulationSnapshots: 'id, simulationId, virtualTimestamp, createdAt',
    });
  }
}

/** Central database singleton */
export const db = new TableRunDB();

/**
 * Strips Vue reactive Proxies so IndexedDB structured-clone writes succeed cleanly.
 *
 * @param value - Reactive object or array to serialize
 * @returns Plain JSON-cloned value safe for Dexie put/bulkPut
 */
export function toPlainRecord<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// Log database connection
db.open()
  .then(() => {
    logger.info('Dexie.js database connected successfully to TableRunDB');
  })
  .catch((err) => {
    logger.error('Failed to initialize Dexie.js database', err);
  });
