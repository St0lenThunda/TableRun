/**
 * @file ownerStore.ts
 * @description Pinia state management store for the TableRun Owner Admin Suite.
 * Governs multi-venue CRM, hardware streaming stick fleet management,
 * commercial SaaS licensing, and offline financial records.
 *
 * Implements local-first Dexie persistence with automatic in-memory fallback.
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  VenueProfile,
  VenueTableItem,
  HardwareDevice,
  OwnerFinancialRecord,
  OwnerExportData,
} from '../types/owner';
import {
  db,
  DEFAULT_PRIMARY_VENUE,
  DEFAULT_HARDWARE_DEVICES,
} from '../db';
import { logger } from '../utils/logger';

const STORAGE_KEY_OWNER_PIN = 'tablerun_owner_pin';
const STORAGE_KEY_OWNER_AUTH = 'tablerun_owner_authenticated';
const STORAGE_KEY_ACTIVE_VENUE = 'tablerun_active_venue_id';
const DEFAULT_OWNER_PIN = '9999';

export const useOwnerStore = defineStore('owner', () => {
  // ==========================================
  // STATE: SECURITY & AUTHENTICATION
  // ==========================================
  const ownerPin = ref<string>(
    typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_KEY_OWNER_PIN) || DEFAULT_OWNER_PIN
      : DEFAULT_OWNER_PIN
  );

  const isOwnerAuthenticated = ref<boolean>(
    typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEY_OWNER_AUTH) === 'true'
      : false
  );

  // Active navigation tab within the Owner Admin Suite: 'VENUES' | 'HARDWARE' | 'BILLING' | 'SECURITY'
  const activeOwnerTab = ref<'VENUES' | 'HARDWARE' | 'BILLING' | 'SECURITY'>('VENUES');

  // ==========================================
  // STATE: VENUES, HARDWARE, FINANCIALS
  // ==========================================
  const venues = ref<VenueProfile[]>([{ ...DEFAULT_PRIMARY_VENUE }]);
  const hardwareList = ref<HardwareDevice[]>([...DEFAULT_HARDWARE_DEVICES.map((d) => ({ ...d }))]);
  const financials = ref<OwnerFinancialRecord[]>([
    {
      id: 'fin-seed-01',
      venueId: 'venue-champs-billiards',
      entryType: 'HARDWARE_KIT_SALE',
      description: 'Turnkey Venue Kit (Stick + Placards + License Card)',
      amount: 499,
      paymentMethod: 'CASH',
      status: 'PAID',
      date: 1761600000000,
      referenceNumber: 'INV-499-CHAMPS',
    },
    {
      id: 'fin-seed-02',
      venueId: 'venue-champs-billiards',
      entryType: 'SAAS_SUBSCRIPTION',
      description: 'Monthly Commercial Pro Software Maintenance',
      amount: 49,
      paymentMethod: 'CASH',
      status: 'PAID',
      date: 1761686400000,
      referenceNumber: 'SAAS-OCT-2026',
    },
  ]);

  const activeVenueId = ref<string>(
    typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_KEY_ACTIVE_VENUE) || DEFAULT_PRIMARY_VENUE.id
      : DEFAULT_PRIMARY_VENUE.id
  );

  const isStoreInitialized = ref<boolean>(false);

  // ==========================================
  // COMPUTED
  // ==========================================
  /**
   * Currently active venue profile for display and editing.
   */
  const activeVenue = computed<VenueProfile | null>(() => {
    return (
      venues.value.find((v) => v.id === activeVenueId.value) ||
      venues.value.find((v) => v.isPrimary) ||
      venues.value[0] ||
      null
    );
  });

  /**
   * Hardware streaming sticks deployed at the currently active venue.
   */
  const activeVenueHardware = computed<HardwareDevice[]>(() => {
    return hardwareList.value.filter((d) => d.venueId === activeVenueId.value);
  });

  /**
   * Financial ledger transactions associated with the active venue.
   */
  const activeVenueFinancials = computed<OwnerFinancialRecord[]>(() => {
    return financials.value.filter((f) => f.venueId === activeVenueId.value);
  });

  /**
   * High-level financial summaries for commercial health monitoring.
   */
  const financialMetrics = computed(() => {
    let totalRevenue = 0;
    let saasRevenue = 0;
    let hardwareRevenue = 0;
    let tdFeeRevenue = 0;
    let adSplitRevenue = 0;
    let pendingBalance = 0;

    for (const record of financials.value) {
      if (record.status === 'PAID') {
        totalRevenue += record.amount;
        if (record.entryType === 'SAAS_SUBSCRIPTION') saasRevenue += record.amount;
        else if (record.entryType === 'HARDWARE_KIT_SALE') hardwareRevenue += record.amount;
        else if (record.entryType === 'TD_ADMIN_FEE' || record.entryType === 'LEAGUE_ADMIN_FEE') tdFeeRevenue += record.amount;
        else if (record.entryType === 'AD_SPONSOR_SPLIT') adSplitRevenue += record.amount;
      } else if (record.status === 'PENDING' || record.status === 'OVERDUE') {
        pendingBalance += record.amount;
      }
    }

    return {
      totalRevenue,
      saasRevenue,
      hardwareRevenue,
      tdFeeRevenue,
      adSplitRevenue,
      pendingBalance,
      transactionCount: financials.value.length,
    };
  });

  // ==========================================
  // ACTIONS: AUTHENTICATION & SECURITY
  // ==========================================
  /**
   * Unlocks the Owner Admin Suite with the Master PIN.
   *
   * @param inputPin - 4-digit PIN entered by user
   * @returns boolean - True if authentication succeeded
   */
  function unlockOwner(inputPin: string): boolean {
    if (inputPin.trim() === ownerPin.value.trim()) {
      isOwnerAuthenticated.value = true;
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(STORAGE_KEY_OWNER_AUTH, 'true');
      }
      logger.info('Owner Admin Suite successfully unlocked with Master PIN');
      return true;
    }
    logger.warn('Failed attempt to unlock Owner Admin Suite with invalid PIN');
    return false;
  }

  /**
   * Locks the Owner Admin Suite and clears session credentials.
   */
  function lockOwner(): void {
    isOwnerAuthenticated.value = false;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(STORAGE_KEY_OWNER_AUTH);
    }
    logger.info('Owner Admin Suite locked');
  }

  /**
   * Updates the Master Owner PIN.
   *
   * @param currentPin - Existing PIN for verification
   * @param newPin - New 4-digit PIN
   * @returns boolean - True if successfully updated
   */
  function updateOwnerPin(currentPin: string, newPin: string): boolean {
    if (currentPin.trim() !== ownerPin.value.trim()) {
      return false;
    }
    if (!newPin || newPin.trim().length < 4) {
      return false;
    }
    const cleanPin = newPin.trim();
    ownerPin.value = cleanPin;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_OWNER_PIN, cleanPin);
    }
    logger.info('Owner Master PIN updated successfully');
    return true;
  }

  // ==========================================
  // ACTIONS: DATABASE INITIALIZATION
  // ==========================================
  /**
   * Initializes owner store data from IndexedDB, seeding defaults if empty.
   */
  async function initOwnerStore(): Promise<void> {
    if (isStoreInitialized.value) return;

    try {
      if (db.venues) {
        const loadedVenues = await db.venues.toArray();
        if (loadedVenues && loadedVenues.length > 0) {
          venues.value = loadedVenues;
        } else {
          await db.venues.put({ ...DEFAULT_PRIMARY_VENUE });
        }
      }

      if (db.hardwareDevices) {
        const loadedDevices = await db.hardwareDevices.toArray();
        if (loadedDevices && loadedDevices.length > 0) {
          hardwareList.value = loadedDevices;
        } else {
          for (const dev of DEFAULT_HARDWARE_DEVICES) {
            await db.hardwareDevices.put({ ...dev });
          }
        }
      }

      if (db.ownerFinancials) {
        const loadedFinancials = await db.ownerFinancials.toArray();
        if (loadedFinancials && loadedFinancials.length > 0) {
          financials.value = loadedFinancials;
        } else {
          for (const fin of financials.value) {
            await db.ownerFinancials.put({ ...fin });
          }
        }
      }

      isStoreInitialized.value = true;
      logger.info('OwnerStore initialized from Dexie.js database');
    } catch (err) {
      logger.warn('Failed to load OwnerStore from Dexie, operating in-memory', err);
      isStoreInitialized.value = true;
    }
  }

  // ==========================================
  // ACTIONS: VENUES MANAGEMENT
  // ==========================================
  /**
   * Switches the active venue in focus.
   */
  function setActiveVenue(venueId: string): void {
    const exists = venues.value.some((v) => v.id === venueId);
    if (!exists) return;
    activeVenueId.value = venueId;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_ACTIVE_VENUE, venueId);
    }
  }

  /**
   * Creates a new venue profile and persists to Dexie.
   */
  async function createVenue(data: Partial<VenueProfile>): Promise<VenueProfile> {
    const newVenue: VenueProfile = {
      id: data.id || `venue-${Date.now().toString(36)}`,
      name: data.name || 'New Pool Hall',
      slug: data.slug || 'pool-hall',
      address: data.address || '',
      contactName: data.contactName || '',
      contactPhone: data.contactPhone || '',
      contactEmail: data.contactEmail || '',
      wifiSsid: data.wifiSsid || '',
      wifiPassword: data.wifiPassword || '',
      tableInventory: data.tableInventory || [
        { id: `tbl-inv-1`, tableNumber: 1, name: 'Table 1', size: '9ft', model: 'Diamond Pro-Am', isAvailable: true },
        { id: `tbl-inv-2`, tableNumber: 2, name: 'Table 2', size: '9ft', model: 'Diamond Pro-Am', isAvailable: true },
      ],
      licenseTier: data.licenseTier || 'COMMERCIAL_ROOM',
      licenseKey: data.licenseKey || `LIC-${Date.now().toString(36).toUpperCase()}`,
      monthlyFee: data.monthlyFee ?? 49,
      monthlySaaSDueDay: data.monthlySaaSDueDay ?? 1,
      subscriptionStatus: data.subscriptionStatus || 'ACTIVE',
      tdAdminFeeDefault: data.tdAdminFeeDefault ?? 5,
      adRevSharePercent: data.adRevSharePercent ?? 50,
      isPrimary: data.isPrimary ?? false,
      notes: data.notes || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    venues.value.push(newVenue);

    try {
      if (db.venues) {
        await db.venues.put(newVenue);
      }
    } catch (err) {
      logger.warn('Failed to persist new venue to Dexie', err);
    }

    return newVenue;
  }

  /**
   * Updates an existing venue profile.
   */
  async function updateVenue(venueId: string, updates: Partial<VenueProfile>): Promise<void> {
    const index = venues.value.findIndex((v) => v.id === venueId);
    if (index === -1) return;

    venues.value[index] = {
      ...venues.value[index],
      ...updates,
      updatedAt: Date.now(),
    };

    try {
      if (db.venues) {
        await db.venues.put(venues.value[index]);
      }
    } catch (err) {
      logger.warn('Failed to update venue in Dexie', err);
    }
  }

  /**
   * Deletes a venue profile and cascades delete to its hardware devices.
   */
  async function deleteVenue(venueId: string): Promise<void> {
    venues.value = venues.value.filter((v) => v.id !== venueId);
    hardwareList.value = hardwareList.value.filter((d) => d.venueId !== venueId);
    financials.value = financials.value.filter((f) => f.venueId !== venueId);

    if (activeVenueId.value === venueId && venues.value.length > 0) {
      setActiveVenue(venues.value[0].id);
    }

    try {
      if (db.venues) await db.venues.delete(venueId);
    } catch (err) {
      logger.warn('Failed to delete venue from Dexie', err);
    }
  }

  // ==========================================
  // ACTIONS: HARDWARE DEVICES
  // ==========================================
  /**
   * Creates a new hardware streaming device.
   */
  async function createHardwareDevice(data: Partial<HardwareDevice>): Promise<HardwareDevice> {
    const newDevice: HardwareDevice = {
      id: data.id || `dev-${Date.now().toString(36)}`,
      venueId: data.venueId || activeVenueId.value,
      name: data.name || 'New TV Stick',
      deviceType: data.deviceType || 'ONN_GOOGLE_TV',
      assignedScreen: data.assignedScreen || 'Bar Overhead Screen',
      macAddress: data.macAddress || '',
      ipAddress: data.ipAddress || '',
      pairingPin: data.pairingPin || Math.floor(100000 + Math.random() * 900000).toString(),
      kioskBrowser: data.kioskBrowser || 'TV_BRO',
      defaultFeed: data.defaultFeed || 'TOURNAMENT',
      overscanMode: data.overscanMode || 'MINIMAL',
      notes: data.notes || '',
      deployedAt: Date.now(),
      lastSeenAt: Date.now(),
    };

    hardwareList.value.push(newDevice);

    try {
      if (db.hardwareDevices) {
        await db.hardwareDevices.put(newDevice);
      }
    } catch (err) {
      logger.warn('Failed to persist hardware device to Dexie', err);
    }

    return newDevice;
  }

  /**
   * Updates an existing hardware streaming device.
   */
  async function updateHardwareDevice(deviceId: string, updates: Partial<HardwareDevice>): Promise<void> {
    const index = hardwareList.value.findIndex((d) => d.id === deviceId);
    if (index === -1) return;

    hardwareList.value[index] = {
      ...hardwareList.value[index],
      ...updates,
    };

    try {
      if (db.hardwareDevices) {
        await db.hardwareDevices.put(hardwareList.value[index]);
      }
    } catch (err) {
      logger.warn('Failed to update hardware device in Dexie', err);
    }
  }

  /**
   * Removes a hardware device from the fleet.
   */
  async function deleteHardwareDevice(deviceId: string): Promise<void> {
    hardwareList.value = hardwareList.value.filter((d) => d.id !== deviceId);

    try {
      if (db.hardwareDevices) {
        await db.hardwareDevices.delete(deviceId);
      }
    } catch (err) {
      logger.warn('Failed to delete hardware device from Dexie', err);
    }
  }

  // ==========================================
  // ACTIONS: FINANCIAL LEDGER
  // ==========================================
  /**
   * Records a new commercial transaction in the financial ledger.
   */
  async function createFinancialRecord(data: Partial<OwnerFinancialRecord>): Promise<OwnerFinancialRecord> {
    const newRecord: OwnerFinancialRecord = {
      id: data.id || `fin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      venueId: data.venueId || activeVenueId.value,
      entryType: data.entryType || 'SAAS_SUBSCRIPTION',
      description: data.description || 'Commercial Transaction',
      amount: data.amount ?? 0,
      paymentMethod: data.paymentMethod || 'CASH',
      status: data.status || 'PAID',
      date: data.date || Date.now(),
      referenceNumber: data.referenceNumber || '',
      notes: data.notes || '',
    };

    financials.value.unshift(newRecord);

    try {
      if (db.ownerFinancials) {
        await db.ownerFinancials.put(newRecord);
      }
    } catch (err) {
      logger.warn('Failed to persist financial record to Dexie', err);
    }

    return newRecord;
  }

  /**
   * Updates an existing financial transaction record.
   */
  async function updateFinancialRecord(recordId: string, updates: Partial<OwnerFinancialRecord>): Promise<void> {
    const index = financials.value.findIndex((f) => f.id === recordId);
    if (index === -1) return;

    financials.value[index] = {
      ...financials.value[index],
      ...updates,
    };

    try {
      if (db.ownerFinancials) {
        await db.ownerFinancials.put(financials.value[index]);
      }
    } catch (err) {
      logger.warn('Failed to update financial record in Dexie', err);
    }
  }

  /**
   * Deletes a financial transaction record.
   */
  async function deleteFinancialRecord(recordId: string): Promise<void> {
    financials.value = financials.value.filter((f) => f.id !== recordId);

    try {
      if (db.ownerFinancials) {
        await db.ownerFinancials.delete(recordId);
      }
    } catch (err) {
      logger.warn('Failed to delete financial record from Dexie', err);
    }
  }

  // ==========================================
  // ACTIONS: PORTABLE BACKUP & RESTORE
  // ==========================================
  /**
   * Generates a complete JSON backup of the Owner Admin Suite data.
   */
  function exportOwnerBackup(): OwnerExportData {
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      venues: JSON.parse(JSON.stringify(venues.value)),
      hardware: JSON.parse(JSON.stringify(hardwareList.value)),
      financials: JSON.parse(JSON.stringify(financials.value)),
    };
  }

  /**
   * Imports an Owner Admin backup JSON payload.
   */
  async function importOwnerBackup(backup: OwnerExportData): Promise<{ success: boolean; message: string }> {
    if (!backup || !Array.isArray(backup.venues)) {
      return { success: false, message: 'Invalid backup file structure: missing venues list' };
    }

    try {
      venues.value = backup.venues;
      hardwareList.value = Array.isArray(backup.hardware) ? backup.hardware : [];
      financials.value = Array.isArray(backup.financials) ? backup.financials : [];

      if (venues.value.length > 0) {
        activeVenueId.value = venues.value[0].id;
      }

      // Sync to Dexie if storage is available
      try {
        if (db.venues && db.hardwareDevices && db.ownerFinancials) {
          await db.venues.clear();
          await db.hardwareDevices.clear();
          await db.ownerFinancials.clear();

          for (const v of venues.value) await db.venues.put(v);
          for (const h of hardwareList.value) await db.hardwareDevices.put(h);
          for (const f of financials.value) await db.ownerFinancials.put(f);
        }
      } catch (dbErr) {
        logger.warn('Failed to sync imported backup to Dexie, operating in-memory', dbErr);
      }

      logger.info('Successfully imported Owner Admin Suite backup');
      return { success: true, message: `Imported ${venues.value.length} venues and ${hardwareList.value.length} hardware devices` };
    } catch (err) {
      logger.error('Failed to parse Owner Admin backup', err);
      return { success: false, message: 'Invalid backup data format' };
    }
  }

  return {
    // Auth & Navigation
    ownerPin,
    isOwnerAuthenticated,
    activeOwnerTab,
    unlockOwner,
    lockOwner,
    updateOwnerPin,

    // Venues
    venues,
    activeVenueId,
    activeVenue,
    setActiveVenue,
    createVenue,
    updateVenue,
    deleteVenue,

    // Hardware
    hardwareList,
    activeVenueHardware,
    createHardwareDevice,
    updateHardwareDevice,
    deleteHardwareDevice,

    // Financials
    financials,
    activeVenueFinancials,
    financialMetrics,
    createFinancialRecord,
    updateFinancialRecord,
    deleteFinancialRecord,

    // Lifecycle & Backup
    initOwnerStore,
    exportOwnerBackup,
    importOwnerBackup,
  };
});
