/**
 * @file ownerStickActions.ts
 * @description Hardware device & self-aware stick fleet actions extracted from ownerStore.ts.
 */

import type { Ref } from 'vue';
import type { HardwareDevice, VenueProfile } from '../types/owner';
import type { StickControl, StickFeed, StickOverscan, StickReport } from '../types/stick';
import { db } from '../db';
import { logger } from '../utils/logger';
import { randomUuid } from '../utils/randomId';
import { randomUrlSafe, generatePairingPin } from '../services/syncChannel';
import { nextStickSerials, renewLease } from '../engine/license/licenseGuard';

export interface OwnerStickDeps {
  venues: Ref<VenueProfile[]>;
  hardwareList: Ref<HardwareDevice[]>;
  activeVenueId: Ref<string>;
  pendingClaimStickId: Ref<string | null>;
  maxBatchMint: number;
  stickKeyBytes: number;
}

/**
 * Creates hardware inventory & self-aware stick fleet actions bound to ownerStore refs.
 */
export function createOwnerStickActions(deps: OwnerStickDeps) {
  const { venues, hardwareList, activeVenueId, pendingClaimStickId, maxBatchMint, stickKeyBytes } = deps;

  /** Adds a new hardware streaming device (deployed to active venue or held in warehouse stock). */
  async function createHardwareDevice(data: Partial<HardwareDevice>): Promise<HardwareDevice> {
    const isStock = data.status === 'IN_STOCK' || data.venueId === 'IN_STOCK';
    const nextIndex = hardwareList.value.length + 1;
    const autoSerial = nextStickSerials(hardwareList.value.map((d) => d.serialNumber ?? ''), 1)[0];
    const newDevice: HardwareDevice = {
      id: data.id || `dev-${randomUuid()}`,
      venueId: isStock ? 'IN_STOCK' : data.venueId || activeVenueId.value,
      name: data.name || (isStock ? `onn. 4K Stock Unit #${nextIndex}` : 'New TV Stick'),
      deviceType: data.deviceType || 'ONN_GOOGLE_TV',
      assignedScreen: data.assignedScreen || (isStock ? 'Warehouse / Trunk Stock' : 'Bar Overhead Screen'),
      status: isStock ? 'IN_STOCK' : data.status || 'DEPLOYED',
      preconfigured: data.preconfigured ?? !isStock,
      unitCost: data.unitCost ?? 20,
      serialNumber: data.serialNumber || autoSerial,
      stickKey: data.stickKey || randomUrlSafe(stickKeyBytes),
      suspended: false,
      autoRenew: false,
      leaseExpiresAt: null,
      macAddress: data.macAddress || '',
      ipAddress: data.ipAddress || '',
      pairingPin: data.pairingPin || generatePairingPin(),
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

  /** Deploys an unassigned media stick from warehouse stock into a specific venue. */
  async function deployStickToVenue(
    deviceId: string,
    targetVenueId?: string,
    assignedScreen?: string
  ): Promise<void> {
    const destinationVenueId = targetVenueId || activeVenueId.value;
    await updateHardwareDevice(deviceId, {
      venueId: destinationVenueId,
      status: 'DEPLOYED',
      preconfigured: true,
      assignedScreen: assignedScreen?.trim() || 'Main Bar Overhead TV',
      deployedAt: Date.now(),
      lastSeenAt: Date.now(),
    });
  }

  /** Recalls a deployed media stick from a venue and returns it to warehouse stock. */
  async function returnStickToStock(deviceId: string): Promise<void> {
    await updateHardwareDevice(deviceId, {
      venueId: 'IN_STOCK',
      status: 'IN_STOCK',
      assignedScreen: 'Warehouse / Trunk Stock',
    });
  }

  /** Updates an existing hardware streaming device. */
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

  /** Removes a hardware device from the fleet. */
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

  /** Mints a batch of factory-sealed sticks in one click. */
  async function batchMintSticks(
    count: number,
    options: Partial<Pick<HardwareDevice, 'deviceType' | 'unitCost' | 'kioskBrowser'>> = {}
  ): Promise<HardwareDevice[]> {
    const safeCount = Math.min(Math.max(Math.floor(count) || 0, 0), maxBatchMint);
    const serials = nextStickSerials(hardwareList.value.map((d) => d.serialNumber ?? ''), safeCount);

    const minted: HardwareDevice[] = [];
    for (const serial of serials) {
      minted.push(
        await createHardwareDevice({
          status: 'IN_STOCK',
          venueId: 'IN_STOCK',
          name: `onn. 4K ${serial}`,
          serialNumber: serial,
          assignedScreen: 'Warehouse Shelf (Factory Sealed)',
          preconfigured: false,
          deviceType: options.deviceType,
          unitCost: options.unitCost,
          kioskBrowser: options.kioskBrowser,
        })
      );
    }
    return minted;
  }

  /** Looks up a device by its stick ID (`TR-STICK-005`). */
  function findHardwareByStickId(stickId: string): HardwareDevice | undefined {
    return hardwareList.value.find((d) => d.serialNumber === stickId);
  }

  /** Guarantees a device has a stick key, minting one for legacy records. */
  async function ensureStickKey(deviceId: string): Promise<string | null> {
    const device = hardwareList.value.find((d) => d.id === deviceId);
    if (!device) return null;
    if (device.stickKey) return device.stickKey;
    const stickKey = randomUrlSafe(stickKeyBytes);
    await updateHardwareDevice(deviceId, { stickKey });
    return stickKey;
  }

  /** Flips the remote kill switch on a stick locally. */
  async function setStickSuspended(deviceId: string, suspended: boolean): Promise<void> {
    await updateHardwareDevice(deviceId, { suspended });
  }

  /** Turns lease auto-renewal on or off locally. */
  async function setStickAutoRenew(deviceId: string, autoRenew: boolean): Promise<void> {
    await updateHardwareDevice(deviceId, { autoRenew });
  }

  /** Builds the remote-control record the relay should hold for a stick. */
  function buildStickControl(deviceId: string): StickControl | null {
    const device = hardwareList.value.find((d) => d.id === deviceId);
    if (!device) return null;
    const venue = venues.value.find((v) => v.id === device.venueId);
    const isDeployed = device.status === 'DEPLOYED' && !!venue;
    return {
      suspended: !!device.suspended,
      autoRenew: !!device.autoRenew,
      leaseExpiresAt: device.leaseExpiresAt ?? null,
      assignment:
        isDeployed && venue
          ? {
              venueSlug: venue.slug,
              venueName: venue.name,
              screenName: device.assignedScreen,
              defaultFeed: device.defaultFeed,
              overscanMode: device.overscanMode,
            }
          : null,
      updatedAt: Date.now(),
    };
  }

  /** Deploys a stock stick to a venue and arms its license lease. */
  async function assignStickToVenue(
    deviceId: string,
    venueId: string,
    options: { screenName: string; defaultFeed: StickFeed; overscanMode: StickOverscan }
  ): Promise<boolean> {
    const venue = venues.value.find((v) => v.id === venueId);
    if (!venue || !hardwareList.value.some((d) => d.id === deviceId)) return false;

    await deployStickToVenue(deviceId, venueId, options.screenName);
    const isLifetime = venue.subscriptionStatus === 'LIFETIME';
    const canAutoRenew = !isLifetime && venue.subscriptionStatus !== 'PAST_DUE';
    await updateHardwareDevice(deviceId, {
      defaultFeed: options.defaultFeed,
      overscanMode: options.overscanMode,
      suspended: false,
      autoRenew: canAutoRenew,
      leaseExpiresAt: isLifetime ? null : renewLease(Date.now()),
    });
    return true;
  }

  /** Applies a stick's self-reported heartbeat to its inventory record. */
  async function applyStickReport(deviceId: string, report: StickReport): Promise<void> {
    const device = hardwareList.value.find((d) => d.id === deviceId);
    if (!device) return;
    const wasSealedStock = device.status === 'IN_STOCK' && !device.preconfigured;
    await updateHardwareDevice(deviceId, {
      lastSeenAt: report.lastSeenAt,
      reportedResolution: report.resolution,
      reportedAppVersion: report.appVersion,
      reportedBootCount: report.bootCount,
      ...(wasSealedStock
        ? { preconfigured: true, assignedScreen: 'Trunk Kit / Ready to Deploy' }
        : {}),
    });
  }

  /** Remembers a claim request from a scanned QR. */
  function requestStickClaim(stickId: string): void {
    pendingClaimStickId.value = stickId;
  }

  /** Dismisses the pending claim request. */
  function clearStickClaim(): void {
    pendingClaimStickId.value = null;
  }

  return {
    createHardwareDevice,
    deployStickToVenue,
    returnStickToStock,
    updateHardwareDevice,
    deleteHardwareDevice,
    batchMintSticks,
    findHardwareByStickId,
    ensureStickKey,
    setStickSuspended,
    setStickAutoRenew,
    buildStickControl,
    assignStickToVenue,
    applyStickReport,
    requestStickClaim,
    clearStickClaim,
  };
}
