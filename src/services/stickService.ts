/**
 * @file stickService.ts
 * @description Network client for the self-aware stick relay (`server/stickCore.ts`).
 *
 * Every function here is best-effort: the app is offline-first, so a failed request returns
 * `null`/`false` instead of throwing and callers simply try again on the next poll. This
 * module imports NO stores (it is a "leaf"), so both the owner store's composables and the
 * stick runtime can depend on it without creating a circular import.
 */

import { hashStickKey } from '../engine/license/licenseGuard';
import { logger } from '../utils/logger';
import type {
  StickControl,
  StickIdentity,
  StickReport,
  StickStatusEntry,
} from '../types/stick';

/** Health fields a stick supplies itself; the relay stamps `lastSeenAt`. */
export type StickCheckinReport = Omit<StickReport, 'lastSeenAt'>;

/**
 * A stick reports in and receives its remote instructions.
 *
 * @param identity - The stick's persisted identity (only the key's hash leaves the device)
 * @param report - Resolution / version / boot count / venue snapshot
 * @returns The control record, or null when offline or rejected
 */
export async function postStickCheckin(
  identity: StickIdentity,
  report: StickCheckinReport
): Promise<StickControl | null> {
  try {
    const res = await fetch('/api/sync/stick-checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stickId: identity.stickId,
        keyHash: await hashStickKey(identity.stickKey),
        ...report,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { control?: StickControl };
    return data.control ?? null;
  } catch (err) {
    logger.warn('[StickService] Check-in failed (offline?)', err);
    return null;
  }
}

/**
 * Owner device polls the health of many sticks at once.
 *
 * @param stickIds - Stick IDs (serials) to look up
 * @returns Entries for the sticks the relay knows about (empty on failure)
 */
export async function fetchStickStatuses(stickIds: string[]): Promise<StickStatusEntry[]> {
  if (stickIds.length === 0) return [];
  try {
    const res = await fetch(`/api/sync/stick-status?ids=${encodeURIComponent(stickIds.join(','))}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { sticks?: StickStatusEntry[] };
    return data.sticks ?? [];
  } catch (err) {
    logger.warn('[StickService] Status poll failed (offline?)', err);
    return [];
  }
}

/**
 * Owner device writes a stick's remote instructions (suspend / lease / venue assignment).
 * Authenticated by presenting the stick key as a Bearer token; the relay compares hashes.
 *
 * @param stickId - Target stick
 * @param stickKey - The stick's secret (from the owner's Dexie inventory)
 * @param control - Full control record to store
 * @returns true when the relay accepted the write
 */
export async function pushStickControl(
  stickId: string,
  stickKey: string,
  control: StickControl
): Promise<boolean> {
  try {
    const res = await fetch('/api/sync/stick-control', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stickKey}`,
      },
      body: JSON.stringify({
        stickId,
        control: {
          suspended: control.suspended,
          autoRenew: control.autoRenew,
          leaseExpiresAt: control.leaseExpiresAt,
          assignment: control.assignment,
        },
      }),
    });
    return res.ok;
  } catch (err) {
    logger.warn('[StickService] Control push failed (offline?)', err);
    return false;
  }
}

