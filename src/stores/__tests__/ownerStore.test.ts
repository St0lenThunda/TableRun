/**
 * @file ownerStore.test.ts
 * @description Unit tests for the TableRun Owner Admin Suite Pinia Store.
 * Validates Master PIN authentication, multi-venue CRUD, hardware device management,
 * financial metric calculations, and offline backup/export mechanisms.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useOwnerStore } from '../ownerStore';
import type { OwnerExportData } from '../../types/owner';

describe('Owner Admin Store (useOwnerStore)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  });

  describe('Security & Master PIN Authentication', () => {
    it('initializes with default PIN 9999 and unauthenticated status', () => {
      const store = useOwnerStore();
      expect(store.ownerPin).toBe('9999');
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('rejects an invalid PIN attempt', () => {
      const store = useOwnerStore();
      const result = store.unlockOwner('1234');
      expect(result).toBe(false);
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('unlocks with the correct Master PIN 9999', () => {
      const store = useOwnerStore();
      const result = store.unlockOwner('9999');
      expect(result).toBe(true);
      expect(store.isOwnerAuthenticated).toBe(true);
    });

    it('locks the session on lockOwner()', () => {
      const store = useOwnerStore();
      store.unlockOwner('9999');
      expect(store.isOwnerAuthenticated).toBe(true);
      store.lockOwner();
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('updates Master PIN only when current PIN is verified', () => {
      const store = useOwnerStore();
      // Failed verification
      const fail = store.updateOwnerPin('0000', '5555');
      expect(fail).toBe(false);
      expect(store.ownerPin).toBe('9999');

      // Successful update
      const success = store.updateOwnerPin('9999', '5555');
      expect(success).toBe(true);
      expect(store.ownerPin).toBe('5555');

      // Re-test unlock with new PIN
      expect(store.unlockOwner('9999')).toBe(false);
      expect(store.unlockOwner('5555')).toBe(true);
    });
  });

  describe('Venue CRM & Multi-Venue Management', () => {
    it('initializes with default primary venue (Champ\'s Billiards)', () => {
      const store = useOwnerStore();
      expect(store.venues.length).toBeGreaterThanOrEqual(1);
      expect(store.activeVenue?.name).toContain("Champ's Billiards");
      expect(store.activeVenue?.tableInventory.length).toBe(6);
    });

    it('creates a new venue and switches active focus', async () => {
      const store = useOwnerStore();
      const newVenue = await store.createVenue({
        name: 'The Rack Sports Bar & Grill',
        slug: 'the-rack',
        monthlyFee: 79,
        licenseTier: 'TOURNAMENT_PRO',
      });

      expect(store.venues.some((v) => v.id === newVenue.id)).toBe(true);
      store.setActiveVenue(newVenue.id);
      expect(store.activeVenue?.name).toBe('The Rack Sports Bar & Grill');
      expect(store.activeVenue?.licenseTier).toBe('TOURNAMENT_PRO');
    });

    it('updates venue profile details', async () => {
      const store = useOwnerStore();
      const venueId = store.activeVenueId;
      await store.updateVenue(venueId, {
        contactName: 'Sarah Jenkins',
        contactPhone: '(555) 987-6543',
        monthlyFee: 89,
      });

      expect(store.activeVenue?.contactName).toBe('Sarah Jenkins');
      expect(store.activeVenue?.contactPhone).toBe('(555) 987-6543');
      expect(store.activeVenue?.monthlyFee).toBe(89);
    });

    it('deletes a venue cleanly', async () => {
      const store = useOwnerStore();
      const newVenue = await store.createVenue({ name: 'Temporary Lounge', slug: 'temp' });
      expect(store.venues.some((v) => v.id === newVenue.id)).toBe(true);

      await store.deleteVenue(newVenue.id);
      expect(store.venues.some((v) => v.id === newVenue.id)).toBe(false);
    });
  });

  describe('Hardware Streaming Device Fleet', () => {
    it('filters hardware devices by active venue', () => {
      const store = useOwnerStore();
      expect(store.activeVenueHardware.length).toBeGreaterThanOrEqual(1);
      expect(store.activeVenueHardware[0].deviceType).toBe('ONN_GOOGLE_TV');
    });

    it('provisions a new TV stick and adds to fleet', async () => {
      const store = useOwnerStore();
      const initialCount = store.hardwareList.length;

      const device = await store.createHardwareDevice({
        name: 'Patio Outdoor TV Stick',
        deviceType: 'FIRE_TV_STICK',
        assignedScreen: 'Covered Patio TV 3',
        defaultFeed: 'LEAGUE',
        overscanMode: 'SAFE',
      });

      expect(store.hardwareList.length).toBe(initialCount + 1);
      expect(device.name).toBe('Patio Outdoor TV Stick');
      expect(device.deviceType).toBe('FIRE_TV_STICK');
      expect(device.pairingPin?.length).toBe(6);
    });

    it('updates hardware device settings', async () => {
      const store = useOwnerStore();
      const firstDevice = store.hardwareList[0];
      await store.updateHardwareDevice(firstDevice.id, {
        overscanMode: 'NONE',
        notes: 'Updated to 75 inch Samsung 4K',
      });

      const updated = store.hardwareList.find((d) => d.id === firstDevice.id);
      expect(updated?.overscanMode).toBe('NONE');
      expect(updated?.notes).toContain('Updated to 75 inch');
    });

    it('deletes a hardware device', async () => {
      const store = useOwnerStore();
      const targetId = store.hardwareList[0].id;
      await store.deleteHardwareDevice(targetId);
      expect(store.hardwareList.some((d) => d.id === targetId)).toBe(false);
    });
  });

  describe('Financial Ledger & Metrics Calculations', () => {
    it('calculates total revenue and category breakdowns correctly', () => {
      const store = useOwnerStore();
      // Initially has 499 (kit) + 49 (SaaS) = 548
      const metrics = store.financialMetrics;
      expect(metrics.totalRevenue).toBe(548);
      expect(metrics.hardwareRevenue).toBe(499);
      expect(metrics.saasRevenue).toBe(49);
      expect(metrics.pendingBalance).toBe(0);
    });

    it('records a new commercial transaction and updates metrics', async () => {
      const store = useOwnerStore();
      await store.createFinancialRecord({
        entryType: 'TD_ADMIN_FEE',
        description: 'Saturday 9-Ball Tournament Admin Cut (32 players @ $5)',
        amount: 160,
        status: 'PAID',
        paymentMethod: 'CASH',
      });

      const metrics = store.financialMetrics;
      expect(metrics.totalRevenue).toBe(548 + 160);
      expect(metrics.tdFeeRevenue).toBe(160);
    });

    it('tracks pending overdue balances separately from collected revenue', async () => {
      const store = useOwnerStore();
      await store.createFinancialRecord({
        entryType: 'SAAS_SUBSCRIPTION',
        description: 'November 2026 Monthly SaaS',
        amount: 49,
        status: 'PENDING',
        paymentMethod: 'CHECK',
      });

      const metrics = store.financialMetrics;
      expect(metrics.totalRevenue).toBe(548); // Unchanged
      expect(metrics.pendingBalance).toBe(49); // Tracked
    });
  });

  describe('Backup Export & Import', () => {
    it('exports complete snapshot of venues, hardware, and financials', () => {
      const store = useOwnerStore();
      const backup = store.exportOwnerBackup();

      expect(backup.schemaVersion).toBe(1);
      expect(backup.exportedAt).toBeDefined();
      expect(backup.venues.length).toBeGreaterThanOrEqual(1);
      expect(backup.hardware.length).toBeGreaterThanOrEqual(1);
      expect(backup.financials.length).toBeGreaterThanOrEqual(1);
    });

    it('imports backup and restores state', async () => {
      const store = useOwnerStore();
      const customBackup: OwnerExportData = {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        venues: [
          {
            id: 'venue-custom-bar',
            name: 'Downtown Billiard Club',
            slug: 'downtown-billiards',
            tableInventory: [],
            licenseTier: 'ENTERPRISE_MULTI',
            monthlyFee: 149,
            subscriptionStatus: 'ACTIVE',
            createdAt: 1000,
            updatedAt: 1000,
          },
        ],
        hardware: [],
        financials: [],
      };

      const result = await store.importOwnerBackup(customBackup);
      expect(result.success).toBe(true);
      expect(store.venues.length).toBe(1);
      expect(store.venues[0].name).toBe('Downtown Billiard Club');
      expect(store.activeVenue?.licenseTier).toBe('ENTERPRISE_MULTI');
    });
  });
});

