/**
 * @file owner.ts
 * @description Domain types and data models for the TableRun Owner Admin Suite.
 * Governs multi-venue CRM, commercial licensing tiers, streaming hardware fleet
 * management, and offline financial ledgers.
 */

import type { SupportedLocale } from '../i18n/schema';

/**
 * Commercial software license tiers available for venue operations.
 */
export type CommercialLicenseTier =
  | 'COMMUNITY'         // Free tier: up to 16 players & 4 tables, basic brackets
  | 'COMMERCIAL_ROOM'   // $42/mo or $385 turnkey kit: up to 16 tables, TV signage, ads
  | 'TOURNAMENT_PRO'    // $68/mo: up to 32 tables, shot clock, Calcutta block
  | 'ENTERPRISE_MULTI'; // $115/mo: unlimited tables, multi-division, multi-venue

/**
 * Commercial subscription invoice and account payment status.
 */
export type VenueSubscriptionStatus =
  | 'ACTIVE'        // Account current and paid
  | 'TRIAL'         // 14-day or 30-day initial trial
  | 'DUE'           // Monthly dues invoice pending
  | 'PAST_DUE'      // Grace period active; soft-expiry banner
  | 'LIFETIME';     // Perpetual license (e.g. Turnkey Kit buyout)

/**
 * Physical billiard table specification within a venue's inventory.
 */
export interface VenueTableItem {
  /** Unique table identifier */
  id: string;
  /** Physical room table number (e.g., 1, 2, 7) */
  tableNumber: number;
  /** Human-readable label (e.g., "Diamond Arena 1") */
  name: string;
  /** Physical playing surface length */
  size: '7ft' | '8ft' | '9ft' | '10ft';
  /** Table brand / model specification */
  model?: string;
  /** Operational availability (whether table is open for tournament use) */
  isAvailable: boolean;
}

/**
 * Complete profile record for a commercial venue or billiard lounge.
 */
export interface VenueProfile {
  /** Unique venue identifier (e.g. "venue-champs-billiards") */
  id: string;
  /** Legal or business trade name */
  name: string;
  /** Permanent broadcast vanity slug (e.g. "champs-billiards") */
  slug: string;
  /** Physical street address */
  address?: string;
  /** Primary General Manager or Owner contact name */
  contactName?: string;
  /** Primary contact phone number */
  contactPhone?: string;
  /** Primary contact email address */
  contactEmail?: string;
  /** Venue Wi-Fi Network SSID for streaming sticks and TD iPad */
  wifiSsid?: string;
  /** Venue Wi-Fi Network Password */
  wifiPassword?: string;
  /** Complete physical table fleet allocated to this facility */
  tableInventory: VenueTableItem[];
  /** Activated commercial tier */
  licenseTier: CommercialLicenseTier;
  /** Cryptographic license verification key or capability token */
  licenseKey?: string;
  /** Monthly recurring fee in USD */
  monthlyFee: number;
  /** Calendar day of month billing is assessed (1-28) */
  monthlySaaSDueDay?: number;
  /** Current billing account standing */
  subscriptionStatus: VenueSubscriptionStatus;
  /** Whether the paid League Night Suite (#league) is enabled for this venue (Champ's North is permanently exempt) */
  leagueEnabled?: boolean;
  /** Associated LeagueRuleKit ID for this venue (e.g. 'champs-8ball-10pt', 'bca-8ball-standard') */
  leagueKitId?: string;
  /** Whether the separately purchased Calcutta Auction addon is enabled for this venue */
  calcuttaEnabled?: boolean;
  /** Default director admin deduction per player (e.g. $5) */
  tdAdminFeeDefault?: number;
  /** Local TV sponsor ad revenue share percentage (e.g., 50 for 50/50 split) */
  adRevSharePercent?: number;
  /** Whether this venue is currently active on this local TableRun device */
  isPrimary?: boolean;
  /** Default Bar TV (`#display`) language configured for this venue */
  defaultDisplayLocale?: SupportedLocale;
  /** Operational notes (e.g., "Door code: 4421, Bartender shift starts 5pm") */
  notes?: string;
  /** Creation timestamp in milliseconds */
  createdAt: number;
  /** Last modification timestamp in milliseconds */
  updatedAt: number;
}

/**
 * Type of streaming media player or hardware deployed at venue.
 */
export type HardwareDeviceType =
  | 'ONN_GOOGLE_TV'     // Walmart onn. Google TV 4K ($19.88 commodity streaming stick)
  | 'FIRE_TV_STICK'     // Amazon Fire TV Stick Lite / 4K
  | 'CHROMECAST'        // Google Chromecast with Google TV
  | 'SMART_TV_BROWSER'  // Native Samsung Tizen, LG webOS, or Sony TV browser
  | 'IPAD_TABLET'       // iPad or Android tablet at Director desk
  | 'OTHER';

/**
 * Kiosk browser engine installed on the streaming stick.
 */
export type KioskBrowserType =
  | 'TV_BRO'      // Open-source Android TV browser with kiosk lock
  | 'SILK'        // Amazon Silk Browser on Fire TV
  | 'CHROME'      // Google Chrome on Android TV
  | 'SAFARI'      // Apple Safari on iPad
  | 'OTHER';

/**
 * Inventory lifecycle state for a physical media stick.
 */
export type HardwareStockStatus =
  | 'IN_STOCK'      // Unassigned in warehouse / trunk inventory
  | 'DEPLOYED'      // Installed and active at a venue
  | 'MAINTENANCE';  // Pulled for troubleshooting or RMA

/**
 * Hardware device record tracking physical TV monitors and streaming sticks,
 * both unassigned in warehouse stock and deployed at venues.
 */
export interface HardwareDevice {
  /** Unique device identifier (e.g. "dev-onn-4k-01") */
  id: string;
  /** Associated venue identifier, or "IN_STOCK" when unassigned in inventory */
  venueId: string;
  /** Friendly device nickname (e.g. "Main Bar TV Stick #1" or "onn. 4K Stock Unit #3") */
  name: string;
  /** Physical hardware category */
  deviceType: HardwareDeviceType;
  /** Physical screen location in the bar, or storage location when in stock */
  assignedScreen: string;
  /** Inventory lifecycle status (defaults to DEPLOYED if assigned to a venue, or IN_STOCK) */
  status?: HardwareStockStatus;
  /** Whether the stick has been unboxed and pre-flashed with Kiosk Browser & TableRun PWA */
  preconfigured?: boolean;
  /** Hardware acquisition unit cost in USD (e.g. 20 for Walmart onn. 4K) */
  unitCost?: number;
  /** Serial number or asset tag sticker (e.g. "TR-STICK-003") */
  serialNumber?: string;
  /** Network MAC address for DHCP reservation */
  macAddress?: string;
  /** Local LAN IP address (e.g. "192.168.1.145") */
  ipAddress?: string;
  /** 6-digit display rendezvous pairing PIN */
  pairingPin?: string;
  /** Installed kiosk browser wrapper */
  kioskBrowser: KioskBrowserType;
  /** Default signage feed: 'TOURNAMENT', 'LEAGUE', or 'AUTO' */
  defaultFeed: 'TOURNAMENT' | 'LEAGUE' | 'AUTO';
  /** Preset overscan safe margin compensation mode */
  overscanMode: 'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE';
  /** Hardware or installation notes */
  notes?: string;
  /** Timestamp when device was acquired or provisioned */
  deployedAt: number;
  /** Timestamp of most recent telemetry check-in */
  lastSeenAt?: number;
  /**
   * Per-stick secret minted when the stick is added to inventory. Printed (inside a QR) on
   * the box label and used to derive offline kill / unlock / renewal codes. Owner-device only.
   */
  stickKey?: string;
  /** Owner's remote suspend flag (non-payment kill switch). Pushed to the relay. */
  suspended?: boolean;
  /** Whether online check-ins keep the 35-day lease renewed (turn off for non-payers). */
  autoRenew?: boolean;
  /** Epoch ms the stick's local lease ends; null/undefined = no expiry (lifetime kit). */
  leaseExpiresAt?: number | null;
  /** Viewport the stick last reported (e.g. "3840x2160"). */
  reportedResolution?: string;
  /** App version the stick last reported. */
  reportedAppVersion?: string;
  /** Boot counter the stick last reported. */
  reportedBootCount?: number;
}

/**
 * Category of commercial transaction in the offline financial ledger.
 */
export type OwnerFinancialCategory =
  | 'SAAS_SUBSCRIPTION'   // Monthly recurring venue software fee ($42-$115)
  | 'HARDWARE_KIT_SALE'   // Upfront Turnkey Kit or TV Stick sale ($58-$385)
  | 'TD_ADMIN_FEE'        // Weekly tournament director administrative fee cut
  | 'LEAGUE_ADMIN_FEE'    // Weekly Champ's League secretarial / admin fee ($50)
  | 'AD_SPONSOR_SPLIT'    // 50% revenue share from local Bar TV sponsors
  | 'OTHER';

/**
 * Payment tender method for financial transaction.
 */
export type OwnerPaymentMethod =
  | 'CASH'
  | 'CASH_ENVELOPE'
  | 'CHECK'
  | 'ZELLE'
  | 'VENMO'
  | 'CASH_APP'
  | 'SQUARE'
  | 'PAYPAL'
  | 'STRIPE';

/**
 * Settlement status of a financial ledger entry.
 */
export type OwnerTransactionStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'VOID';

/**
 * Financial ledger transaction record for commercial venue accounting.
 */
export interface OwnerFinancialRecord {
  /** Unique transaction identifier (e.g. "fin-tx-1793200000000-a1b2") */
  id: string;
  /** Associated venue identifier */
  venueId: string;
  /** Transaction category */
  entryType: OwnerFinancialCategory;
  /** Human-readable memo or description */
  description: string;
  /** Transaction amount in USD (positive = revenue, negative = expense/refund) */
  amount: number;
  /** Settlement tender method */
  paymentMethod: OwnerPaymentMethod;
  /** Settlement status */
  status: OwnerTransactionStatus;
  /** Effective date of the transaction */
  date: number;
  /** External check #, invoice #, or Stripe charge ID */
  referenceNumber?: string;
  /** Internal bookkeeping notes */
  notes?: string;
}

/**
 * Portable backup structure for 1-click JSON offline export/import.
 */
export interface OwnerExportData {
  /** Backup schema version number */
  schemaVersion: number;
  /** ISO export timestamp */
  exportedAt: string;
  /** Master venue records */
  venues: VenueProfile[];
  /** Streaming sticks and TV hardware */
  hardware: HardwareDevice[];
  /** Financial ledger history */
  financials: OwnerFinancialRecord[];
}

