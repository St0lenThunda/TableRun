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

const OWNER_TOKEN_SESSION_KEY = 'tablerun_owner_token';

/** Reads the runtime owner registration token from sessionStorage (never bundled in VITE_*). */
export function getOwnerRelayToken(): string {
  try {
    return typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(OWNER_TOKEN_SESSION_KEY) ?? ''
      : '';
  } catch {
    return '';
  }
}

/** Saves or clears the runtime owner registration token in sessionStorage. */
export function setOwnerRelayToken(token: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const trimmed = token.trim();
    if (trimmed) sessionStorage.setItem(OWNER_TOKEN_SESSION_KEY, trimmed);
    else sessionStorage.removeItem(OWNER_TOKEN_SESSION_KEY);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

/** Health fields a stick supplies itself; the relay stamps `lastSeenAt`. */
export type StickCheckinReport = Omit<StickReport, 'lastSeenAt'> & {
  /** Per-device fingerprint used for single-use provisioning & clone detection. */
  deviceFp?: string;
};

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
    if (res.status === 403) {
      const errData = (await res.json().catch(() => ({}))) as { control?: StickControl };
      return errData.control ?? null;
    }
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
export async function fetchStickStatuses(
  sticks: Array<{ stickId: string; stickKey: string }>
): Promise<StickStatusEntry[]> {
  if (sticks.length === 0) return [];
  try {
    const items = await Promise.all(
      sticks.map(async (s) => ({
        stickId: s.stickId,
        keyHash: await hashStickKey(s.stickKey),
      })),
    );
    const res = await fetch('/api/sync/stick-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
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
  control: StickControl,
  options?: { resetProvision?: boolean }
): Promise<boolean> {
  try {
    const ownerToken = getOwnerRelayToken();
    const res = await fetch('/api/sync/stick-control', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stickKey}`,
      },
      body: JSON.stringify({
        stickId,
        ...(ownerToken ? { ownerToken } : {}),
        control: {
          suspended: control.suspended,
          autoRenew: control.autoRenew,
          leaseExpiresAt: control.leaseExpiresAt,
          assignment: control.assignment,
          ...(options?.resetProvision ? { resetProvision: true } : {}),
        },
      }),
    });
    return res.ok;
  } catch (err) {
    logger.warn('[StickService] Control push failed (offline?)', err);
    return false;
  }
}

/**
 * Unprovisioned TV requests a 6-digit code so an owner can enroll it without paper labels.
 */
export async function requestStickEnrollCode(): Promise<{ code: string; expiresAt: number } | null> {
  try {
    const res = await fetch('/api/sync/pair-request', { method: 'POST' });
    if (!res.ok) return null;
    const data = (await res.json()) as { code?: string; expiresAt?: number };
    return data.code ? { code: data.code, expiresAt: data.expiresAt ?? Date.now() + 600_000 } : null;
  } catch {
    return null;
  }
}

/**
 * Unprovisioned TV polls for owner enrollment credentials matching its 6-digit code.
 */
export async function pollStickEnrollCode(code: string): Promise<{
  status: 'PENDING' | 'PAIRED' | 'EXPIRED';
  stickProvision?: { stickId: string; stickKey: string };
}> {
  try {
    const res = await fetch(`/api/sync/pair-status?code=${encodeURIComponent(code)}`);
    if (!res.ok) return { status: 'PENDING' };
    return (await res.json()) as {
      status: 'PENDING' | 'PAIRED' | 'EXPIRED';
      stickProvision?: { stickId: string; stickKey: string };
    };
  } catch {
    return { status: 'PENDING' };
  }
}

/**
 * Owner beams a stick's inventory credentials to an unprovisioned TV via its 6-digit code.
 */
export async function claimStickEnrollCode(
  code: string,
  stickId: string,
  stickKey: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanCode = code.trim().replace(/[-\s]/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Enter the 6-digit code shown on the TV screen.' };
  }
  try {
    const ownerToken = getOwnerRelayToken();
    const res = await fetch('/api/sync/pair-claim', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stickKey}`,
      },
      body: JSON.stringify({
        code: cleanCode,
        ...(ownerToken ? { ownerToken } : {}),
        stickProvision: { stickId, stickKey },
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not link TV code.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error reaching sync relay.' };
  }
}

