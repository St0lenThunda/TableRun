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

/** Standard default venue profile seeded on first offline launch */
export const DEFAULT_PRIMARY_VENUE: VenueProfile = {
  id: 'venue-champs-billiards',
  name: "Champ's Billiards & Sports Lounge",
  slug: 'champs-billiards',
  address: '1420 S Michigan Ave, Chicago, IL',
  contactName: 'Dave Kowalski (General Manager)',
  contactPhone: '(312) 555-0199',
  contactEmail: 'gm@champsbilliards.com',
  wifiSsid: 'Champs_Guest_5G',
  wifiPassword: 'runoutnineball',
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
  monthlyFee: 49,
  monthlySaaSDueDay: 1,
  subscriptionStatus: 'ACTIVE',
  tdAdminFeeDefault: 5,
  adRevSharePercent: 50,
  isPrimary: true,
  notes: 'Door access code: #4421. Bartender shift change occurs at 5:00 PM.',
  createdAt: 1761600000000,
  updatedAt: 1761600000000,
};

/** Default streaming sticks deployed at primary venue */
export const DEFAULT_HARDWARE_DEVICES: HardwareDevice[] = [
  {
    id: 'dev-onn-4k-01',
    venueId: 'venue-champs-billiards',
    name: 'Main Bar North Overheads',
    deviceType: 'ONN_GOOGLE_TV',
    assignedScreen: 'Main Horseshoe Bar (65" TCL 4K)',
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
];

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
