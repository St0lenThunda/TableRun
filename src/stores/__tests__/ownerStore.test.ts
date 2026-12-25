/**
 * @file ownerStore.test.ts
 * @description Unit tests for the TableRun Owner Admin Suite Pinia Store.
 * Validates Master PIN authentication, multi-venue CRUD, hardware device management,
 * financial metric calculations, and offline backup/export mechanisms.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useOwnerStore, MAX_BATCH_MINT } from '../ownerStore';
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
    it('initializes with default PIN 0415 and unauthenticated status', () => {
      const store = useOwnerStore();
      expect(store.ownerPin).toBe('0415');
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('rejects an invalid PIN attempt', () => {
      const store = useOwnerStore();
      const result = store.unlockOwner('1234');
      expect(result).toBe(false);
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('unlocks with the correct Master PIN 0415', () => {
      const store = useOwnerStore();
      const result = store.unlockOwner('0415');
      expect(result).toBe(true);
      expect(store.isOwnerAuthenticated).toBe(true);
    });

    it('locks the session on lockOwner()', () => {
      const store = useOwnerStore();
      store.unlockOwner('0415');
      expect(store.isOwnerAuthenticated).toBe(true);
      store.lockOwner();
      expect(store.isOwnerAuthenticated).toBe(false);
    });

    it('updates Master PIN only when current PIN is verified', () => {
      const store = useOwnerStore();
      // Failed verification
      const fail = store.updateOwnerPin('0000', '5555');
      expect(fail).toBe(false);
      expect(store.ownerPin).toBe('0415');

      // Successful update
      const success = store.updateOwnerPin('0415', '5555');
      expect(success).toBe(true);
      expect(store.ownerPin).toBe('5555');

      // Re-test unlock with new PIN
      expect(store.unlockOwner('0415')).toBe(false);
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
        monthlyFee: 68,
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
        monthlyFee: 85,
      });

      expect(store.activeVenue?.contactName).toBe('Sarah Jenkins');
      expect(store.activeVenue?.contactPhone).toBe('(555) 987-6543');
      expect(store.activeVenue?.monthlyFee).toBe(85);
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

    it('tracks warehouse stock separately from deployed venue sticks and supports deploy/recall', async () => {
      const store = useOwnerStore();
      const initialStockCount = store.inStockHardware.length;
      const initialDeployedCount = store.activeVenueHardware.length;
      expect(initialStockCount).toBeGreaterThanOrEqual(2);
      expect(store.hardwareInventoryMetrics.stockValue).toBeGreaterThanOrEqual(40);

      // Add a new stick to warehouse stock
      const stockStick = await store.createHardwareDevice({
        status: 'IN_STOCK',
        name: 'onn. 4K Stock Unit #5',
        unitCost: 20,
        preconfigured: true,
      });
      expect(stockStick.venueId).toBe('IN_STOCK');
      expect(store.inStockHardware.length).toBe(initialStockCount + 1);

      // Deploy that stick to the active venue
      await store.deployStickToVenue(stockStick.id, store.activeVenueId, 'Back Room TV #2');
      expect(store.inStockHardware.length).toBe(initialStockCount);
      expect(store.activeVenueHardware.length).toBe(initialDeployedCount + 1);

      // Recall the stick back to warehouse stock
      await store.returnStickToStock(stockStick.id);
      expect(store.inStockHardware.length).toBe(initialStockCount + 1);
      expect(store.activeVenueHardware.length).toBe(initialDeployedCount);
    });
  });

  describe('Financial Ledger & Metrics Calculations', () => {
    it('calculates total revenue and category breakdowns correctly', () => {
      const store = useOwnerStore();
      // Initially has 385 (kit) + 42 (SaaS) = 427
      const metrics = store.financialMetrics;
      expect(metrics.totalRevenue).toBe(427);
      expect(metrics.hardwareRevenue).toBe(385);
      expect(metrics.saasRevenue).toBe(42);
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
      expect(metrics.totalRevenue).toBe(427 + 160);
      expect(metrics.tdFeeRevenue).toBe(160);
    });

    it('tracks pending overdue balances separately from collected revenue', async () => {
      const store = useOwnerStore();
      await store.createFinancialRecord({
        entryType: 'SAAS_SUBSCRIPTION',
        description: 'November 2026 Monthly SaaS',
        amount: 42,
        status: 'PENDING',
        paymentMethod: 'CHECK',
      });

      const metrics = store.financialMetrics;
      expect(metrics.totalRevenue).toBe(427); // Unchanged
      expect(metrics.pendingBalance).toBe(42); // Tracked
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
            monthlyFee: 115,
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
  describe('Self-Aware Stick Fleet (batch mint, license guard, tap-to-claim)', () => {
    it('batch mints sealed stock sticks with unique serials and secret keys', async () => {
      const store = useOwnerStore();
      const before = store.hardwareList.length;
      const minted = await store.batchMintSticks(3);

      expect(minted).toHaveLength(3);
      expect(store.hardwareList.length).toBe(before + 3);
      expect(new Set(minted.map((d) => d.serialNumber)).size).toBe(3);
      expect(new Set(minted.map((d) => d.stickKey)).size).toBe(3);
      for (const d of minted) {
        expect(d.status).toBe('IN_STOCK');
        expect(d.venueId).toBe('IN_STOCK');
        expect(d.preconfigured).toBe(false);
        expect(d.stickKey).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      }
    });

    it('clamps batch size and ignores non-positive counts', async () => {
      const store = useOwnerStore();
      expect(await store.batchMintSticks(0)).toEqual([]);
      expect(await store.batchMintSticks(-4)).toEqual([]);
      expect((await store.batchMintSticks(999)).length).toBe(MAX_BATCH_MINT);
    });

    it('continues serial numbering after the highest existing tag', async () => {
      const store = useOwnerStore();
      const highest = Math.max(
        ...store.hardwareList.map((d) => Number.parseInt((d.serialNumber ?? '').replace('TR-STICK-', ''), 10) || 0)
      );
      const [first] = await store.batchMintSticks(1);
      expect(first.serialNumber).toBe(`TR-STICK-${String(highest + 1).padStart(3, '0')}`);
    });

    it('mints a key on demand for legacy devices and reuses it afterwards', async () => {
      const store = useOwnerStore();
      const legacy = store.hardwareList.find((d) => !d.stickKey)!;
      expect(legacy).toBeDefined();
      const key = await store.ensureStickKey(legacy.id);
      expect(key).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      expect(await store.ensureStickKey(legacy.id)).toBe(key);
      expect(await store.ensureStickKey('missing-id')).toBeNull();
    });

    it('assigns a stock stick to a venue with a 35-day auto-renewing lease', async () => {
      const store = useOwnerStore();
      const [stick] = await store.batchMintSticks(1);
      const ok = await store.assignStickToVenue(stick.id, store.activeVenueId, {
        screenName: 'North Overhead TV',
        defaultFeed: 'LEAGUE',
        overscanMode: 'SAFE',
      });
      expect(ok).toBe(true);

      const updated = store.hardwareList.find((d) => d.id === stick.id)!;
      expect(updated.status).toBe('DEPLOYED');
      expect(updated.assignedScreen).toBe('North Overhead TV');
      expect(updated.defaultFeed).toBe('LEAGUE');
      expect(updated.autoRenew).toBe(true);
      expect(updated.leaseExpiresAt).toBeGreaterThan(Date.now() + 34 * 86_400_000);

      const control = store.buildStickControl(stick.id)!;
      expect(control.assignment?.venueSlug).toBe(store.activeVenue?.slug);
      expect(control.assignment?.screenName).toBe('North Overhead TV');
      expect(control.suspended).toBe(false);
    });

    it('gives lifetime venues no lease expiry and past-due venues no auto-renew', async () => {
      const store = useOwnerStore();
      const [a, b] = await store.batchMintSticks(2);

      await store.updateVenue(store.activeVenueId, { subscriptionStatus: 'LIFETIME' });
      await store.assignStickToVenue(a.id, store.activeVenueId, { screenName: 'A', defaultFeed: 'AUTO', overscanMode: 'AUTO' });
      expect(store.hardwareList.find((d) => d.id === a.id)!.leaseExpiresAt).toBeNull();

      await store.updateVenue(store.activeVenueId, { subscriptionStatus: 'PAST_DUE' });
      await store.assignStickToVenue(b.id, store.activeVenueId, { screenName: 'B', defaultFeed: 'AUTO', overscanMode: 'AUTO' });
      const pastDue = store.hardwareList.find((d) => d.id === b.id)!;
      expect(pastDue.autoRenew).toBe(false);
      expect(pastDue.leaseExpiresAt).not.toBeNull();
    });

    it('refuses to assign to an unknown venue or stick', async () => {
      const store = useOwnerStore();
      const [stick] = await store.batchMintSticks(1);
      const opts = { screenName: 'X', defaultFeed: 'AUTO', overscanMode: 'AUTO' } as const;
      expect(await store.assignStickToVenue(stick.id, 'no-such-venue', opts)).toBe(false);
      expect(await store.assignStickToVenue('no-such-stick', store.activeVenueId, opts)).toBe(false);
    });

    it('drops the assignment from the control record when a stick returns to stock', async () => {
      const store = useOwnerStore();
      const [stick] = await store.batchMintSticks(1);
      await store.assignStickToVenue(stick.id, store.activeVenueId, { screenName: 'T', defaultFeed: 'AUTO', overscanMode: 'AUTO' });
      await store.returnStickToStock(stick.id);
      expect(store.buildStickControl(stick.id)?.assignment).toBeNull();
      expect(store.buildStickControl('missing')).toBeNull();
    });

    it('tracks suspend and auto-renew flags in the control record', async () => {
      const store = useOwnerStore();
      const [stick] = await store.batchMintSticks(1);
      await store.setStickSuspended(stick.id, true);
      await store.setStickAutoRenew(stick.id, true);
      const control = store.buildStickControl(stick.id)!;
      expect(control.suspended).toBe(true);
      expect(control.autoRenew).toBe(true);
    });

    it('auto-flips a sealed stock stick to Flashed & Ready when it reports in', async () => {
      const store = useOwnerStore();
      const [stick] = await store.batchMintSticks(1);
      expect(stick.preconfigured).toBe(false);

      await store.applyStickReport(stick.id, {
        resolution: '3840x2160',
        appVersion: '0.12.0',
        bootCount: 1,
        venueSlug: null,
        lastSeenAt: 1234567,
      });
      const updated = store.hardwareList.find((d) => d.id === stick.id)!;
      expect(updated.preconfigured).toBe(true);
      expect(updated.reportedResolution).toBe('3840x2160');
      expect(updated.reportedBootCount).toBe(1);
      expect(updated.lastSeenAt).toBe(1234567);
    });

    it('remembers and clears a pending claim request', () => {
      const store = useOwnerStore();
      expect(store.pendingClaimStickId).toBeNull();
      store.requestStickClaim('TR-STICK-009');
      expect(store.pendingClaimStickId).toBe('TR-STICK-009');
      store.clearStickClaim();
      expect(store.pendingClaimStickId).toBeNull();
    });

    it('seeds 3 sample venues and matching random ledger entries', async () => {
      const store = useOwnerStore();
      const initialVenueCount = store.venues.length;
      const res = await store.seedSampleVenuesAndLedger();

      expect(res.venuesAdded).toBe(3);
      expect(res.recordsAdded).toBeGreaterThanOrEqual(6);
      expect(store.venues.length).toBe(initialVenueCount + 3);
      expect(store.venues.some((v) => v.slug === 'cue-and-cushion')).toBe(true);
      expect(store.venues.some((v) => v.slug === 'rack-em-up')).toBe(true);
      expect(store.venues.some((v) => v.slug === 'breaktime-billiards')).toBe(true);
    });
  });
});
