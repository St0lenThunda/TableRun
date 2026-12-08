/**
 * @file stickCore.ts
 * @description Platform-agnostic relay logic for self-aware media sticks.
 *
 * Mirrors the pattern in `syncCore.ts`: pure functions that take a {@link SyncStorage}
 * and return a {@link CoreResponse}, so the Netlify Function, the Vite dev relay and the
 * unit tests all run identical rules.
 *
 * Endpoints (wired in `netlify/functions/sync.ts` and `vite.config.ts`):
 * - POST /api/sync/stick-checkin  stick heartbeat -> returns its remote control record
 * - GET  /api/sync/stick-status   owner fleet poll  -> reports + control for many sticks
 * - POST /api/sync/stick-control  owner write       -> suspend / lease / venue assignment
 *
 * Trust model (trust-on-first-use, same spirit as channel secrets):
 * the first party to register a stick fixes `keyHash = SHA-256(stickKey)`. After that, both
 * check-ins and control writes must prove they know the key (check-ins send the hash,
 * control writes send the key as a Bearer token). The key itself is never stored.
 */

import {
  sha256Hex,
  timingSafeEqual,
  type CoreResponse,
  type SyncStorage,
} from './syncCore.ts';
import { STICK_ID_PATTERN, renewLease } from '../src/engine/license/licenseGuard.ts';
import type {
  StickAssignment,
  StickControl,
  StickReport,
  StickStatusEntry,
} from '../src/types/stick.ts';

/** Maximum sticks one status request may ask about (keeps the response small). */
export const MAX_STATUS_IDS = 50;

/** Storage record for one stick. */
interface StickRecord {
  /** SHA-256 hex of the stick key (TOFU-registered). */
  keyHash: string;
  /** First-boot device fingerprint bound to this stick (single-use anti-clone guard). */
  provisionedFp?: string | null;
  /** Epoch ms when a conflicting device fingerprint attempted to check in. */
  cloneDetectedAt?: number | null;
  /** Latest heartbeat, or null before the first check-in. */
  report: StickReport | null;
  /** Owner instructions. */
  control: StickControl;
}

/** Storage key for a stick record. */
const stickKey = (id: string): string => `stick/${id}`;

/** Default control for a stick nobody has configured yet (unassigned, lifetime, active). */
function defaultControl(): StickControl {
  return { suspended: false, autoRenew: false, leaseExpiresAt: null, assignment: null, updatedAt: 0 };
}

/** Allowed feed / overscan values, mirrored from `src/types/stick.ts`. */
const FEEDS = ['TOURNAMENT', 'LEAGUE', 'AUTO'];
const OVERSCANS = ['AUTO', 'NONE', 'MINIMAL', 'SAFE'];

/** Trims and length-caps a user string so one record can never balloon. */
function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * Validates an assignment from an untrusted body.
 *
 * @param raw - Parsed JSON value
 * @returns A sanitised assignment, null for explicit clearing, or undefined when invalid
 */
function parseAssignment(raw: unknown): StickAssignment | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== 'object') return undefined;
  const a = raw as Record<string, unknown>;
  const venueSlug = cleanText(a.venueSlug, 64);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(venueSlug)) return undefined;
  if (!FEEDS.includes(a.defaultFeed as string) || !OVERSCANS.includes(a.overscanMode as string)) {
    return undefined;
  }
  return {
    venueSlug,
    venueName: cleanText(a.venueName, 80) || venueSlug,
    screenName: cleanText(a.screenName, 80) || 'Overhead TV',
    defaultFeed: a.defaultFeed as StickAssignment['defaultFeed'],
    overscanMode: a.overscanMode as StickAssignment['overscanMode'],
  };
}

/**
 * POST /api/sync/stick-checkin - a stick reports in and learns its instructions.
 *
 * Body: `{ stickId, keyHash, resolution, appVersion, bootCount, venueSlug }`.
 * When the record has `autoRenew` on and the stick is not suspended, the lease is silently
 * pushed forward - this is the "dead-man's switch" being reset by good standing.
 *
 * @param storage - Backend storage adapter
 * @param params.rawBody - JSON request body
 */
export async function handleStickCheckin(
  storage: SyncStorage,
  params: { rawBody: string }
): Promise<CoreResponse> {
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON body' } };
  }

  const stickId = body.stickId;
  const keyHash = body.keyHash;
  if (typeof stickId !== 'string' || !STICK_ID_PATTERN.test(stickId)) {
    return { status: 400, body: { error: 'Invalid stick ID' } };
  }
  if (typeof keyHash !== 'string' || !/^[0-9a-f]{64}$/.test(keyHash)) {
    return { status: 400, body: { error: 'Invalid key hash' } };
  }

  const existing = (await storage.get(stickKey(stickId))) as StickRecord | null;
  if (!existing) {
    return { status: 403, body: { error: 'Stick not registered' } };
  }
  if (!timingSafeEqual(existing.keyHash, keyHash)) {
    return { status: 403, body: { error: 'Stick key mismatch' } };
  }

  const record: StickRecord = existing;

  // Single-use hardware binding & clone detection
  const deviceFp = typeof body.deviceFp === 'string' ? cleanText(body.deviceFp, 64) : '';
  if (record.provisionedFp && !deviceFp) {
    return {
      status: 403,
      body: {
        error: 'Device fingerprint required for provisioned stick',
        code: 'FINGERPRINT_REQUIRED',
        control: record.control,
      },
    };
  }
  if (deviceFp) {
    if (!record.provisionedFp) {
      record.provisionedFp = deviceFp;
    } else if (record.provisionedFp !== deviceFp) {
      record.control.suspended = true;
      record.control.updatedAt = Date.now();
      record.cloneDetectedAt = Date.now();
      await storage.set(stickKey(stickId), record);
      return {
        status: 403,
        body: {
          error: 'Stick already provisioned on another device',
          code: 'CLONE_DETECTED',
          control: record.control,
        },
      };
    }
  }

  const venueSlug = typeof body.venueSlug === 'string' ? cleanText(body.venueSlug, 64) : '';
  record.report = {
    resolution: cleanText(body.resolution, 20) || 'unknown',
    appVersion: cleanText(body.appVersion, 20) || 'unknown',
    bootCount: Number.isFinite(body.bootCount) ? Math.max(0, Math.floor(body.bootCount as number)) : 0,
    venueSlug: venueSlug || null,
    lastSeenAt: Date.now(),
  };

  if (record.control.autoRenew && !record.control.suspended) {
    record.control.leaseExpiresAt = renewLease(Date.now());
  }

  await storage.set(stickKey(stickId), record);
  return { status: 200, body: { ok: true, control: record.control } };
}

/**
 * GET /api/sync/stick-status?ids=A,B - the owner's fleet poll.
 * Returns only operational data (no secrets), so it needs no auth beyond knowing the IDs.
 *
 * @param storage - Backend storage adapter
 * @param params.ids - Comma-separated stick IDs
 */
export async function handleStickStatus(
  storage: SyncStorage,
  params: {
    ids?: string | null;
    items?: Array<{ stickId?: unknown; keyHash?: unknown }>;
    bearer?: string | null;
    ownerSecret?: string | null;
  }
): Promise<CoreResponse> {
  const hasOwnerAuth = Boolean(
    params.ownerSecret && params.bearer && timingSafeEqual(params.ownerSecret, params.bearer),
  );

  if (Array.isArray(params.items)) {
    const validItems = params.items
      .filter(
        (item): item is { stickId: string; keyHash: string } =>
          typeof item?.stickId === 'string' &&
          STICK_ID_PATTERN.test(item.stickId.trim()) &&
          typeof item?.keyHash === 'string' &&
          /^[0-9a-f]{64}$/.test(item.keyHash),
      )
      .slice(0, MAX_STATUS_IDS);

    if (validItems.length === 0 && !hasOwnerAuth) {
      return { status: 401, body: { error: 'Missing stick status credentials' } };
    }

    const sticks: StickStatusEntry[] = [];
    for (const item of validItems) {
      const id = item.stickId.trim();
      const record = (await storage.get(stickKey(id))) as StickRecord | null;
      if (record && (hasOwnerAuth || timingSafeEqual(record.keyHash, item.keyHash))) {
        sticks.push({ stickId: id, report: record.report, control: record.control });
      }
    }
    return { status: 200, body: { sticks } };
  }

  if (!hasOwnerAuth) {
    return { status: 401, body: { error: 'Stick status requires owner or per-stick key proof' } };
  }

  const ids = (params.ids ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => STICK_ID_PATTERN.test(s))
    .slice(0, MAX_STATUS_IDS);

  const sticks: StickStatusEntry[] = [];
  for (const id of ids) {
    const record = (await storage.get(stickKey(id))) as StickRecord | null;
    if (record) sticks.push({ stickId: id, report: record.report, control: record.control });
  }
  return { status: 200, body: { sticks } };
}

/**
 * POST /api/sync/stick-control - the owner changes a stick's remote instructions.
 *
 * Auth: `Authorization: Bearer <stickKey>`; the relay compares SHA-256(bearer) with the
 * stored hash. If the stick was never registered, the writer registers it (TOFU) so the
 * owner can pre-assign sticks before they ever boot.
 *
 * Body: `{ stickId, control: { suspended?, autoRenew?, leaseExpiresAt?, assignment? } }`.
 *
 * @param storage - Backend storage adapter
 * @param params.bearer - Stick key from the Authorization header
 * @param params.rawBody - JSON request body
 */
export async function handleStickControl(
  storage: SyncStorage,
  params: { bearer: string | null; rawBody: string; ownerSecret?: string | null }
): Promise<CoreResponse> {
  if (!params.bearer || params.bearer.length < 16) {
    return { status: 401, body: { error: 'Missing or short stick key' } };
  }

  let body: { stickId?: unknown; ownerToken?: unknown; control?: Record<string, unknown> };
  try {
    body = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON body' } };
  }

  const stickId = body.stickId;
  if (typeof stickId !== 'string' || !STICK_ID_PATTERN.test(stickId)) {
    return { status: 400, body: { error: 'Invalid stick ID' } };
  }
  const patch = body.control;
  if (!patch || typeof patch !== 'object') {
    return { status: 400, body: { error: 'Missing control payload' } };
  }

  const bearerHash = await sha256Hex(params.bearer);
  const existing = (await storage.get(stickKey(stickId))) as StickRecord | null;
  if (!existing) {
    const serverOwnerSecret = params.ownerSecret?.trim() || '';
    if (serverOwnerSecret.length < 16) {
      return {
        status: 503,
        body: { error: 'Stick registration is disabled (server owner secret not configured)' },
      };
    }
    const ownerToken = typeof body.ownerToken === 'string' ? body.ownerToken : '';
    if (!ownerToken || !timingSafeEqual(serverOwnerSecret, ownerToken)) {
      return { status: 403, body: { error: 'Owner authorization required to register a new stick' } };
    }
  }
  if (existing && !timingSafeEqual(existing.keyHash, bearerHash)) {
    return { status: 403, body: { error: 'Stick key mismatch' } };
  }

  const record: StickRecord = existing ?? {
    keyHash: bearerHash,
    report: null,
    control: defaultControl(),
  };

  if (typeof patch.suspended === 'boolean') record.control.suspended = patch.suspended;
  if (typeof patch.autoRenew === 'boolean') record.control.autoRenew = patch.autoRenew;
  if (patch.resetProvision === true) {
    record.provisionedFp = null;
    record.cloneDetectedAt = null;
  }
  if (patch.leaseExpiresAt === null) record.control.leaseExpiresAt = null;
  else if (typeof patch.leaseExpiresAt === 'number' && Number.isFinite(patch.leaseExpiresAt)) {
    record.control.leaseExpiresAt = patch.leaseExpiresAt;
  }
  if ('assignment' in patch) {
    const assignment = parseAssignment(patch.assignment);
    if (assignment === undefined) {
      return { status: 400, body: { error: 'Invalid assignment' } };
    }
    record.control.assignment = assignment;
  }
  record.control.updatedAt = Date.now();

  await storage.set(stickKey(stickId), record);
  return { status: 200, body: { ok: true, control: record.control } };
}

