/**
 * @file pairCore.ts
 * @description Platform-agnostic TV screen rendezvous pairing and stick enrollment logic.
 */

import {
  authKey,
  isValidChannel,
  sha256Hex,
  timingSafeEqual,
  type ChannelAuth,
  type CoreResponse,
  type SyncStorage,
} from './syncCore.ts';

/** Maximum failed pair-claim attempts per client before rate-limit lockout. */
export const MAX_PAIR_FAILS = 10;

/** Global backstop threshold across all clients before temporary lockout. */
export const MAX_GLOBAL_PAIR_FAILS = 100;

/** Rate-limit window for pair-claim and pair-status after too many failures (5 minutes). */
export const PAIR_LOCKOUT_MS = 5 * 60 * 1000;

/** Maximum failed/expired pair-status lookups per client before temporary lockout. */
export const MAX_PAIR_STATUS_MISSES = 15;

/** Duration a TV pairing code remains valid: 10 minutes. */
export const PAIR_CODE_EXPIRES_MS = 10 * 60 * 1000;

const PAIR_INDEX_KEY = 'pair-index';
const pairKey = (code: string): string => `pair/${code}`;
const pairRateKey = (clientKey: string): string => `pair-rl/${clientKey}`;

interface PairIndexEntry {
  code: string;
  expiresAt: number;
}

interface PairRateRecord {
  failedAttempts: number;
  lockedUntil: number;
}

/** Payload stored for an active TV screen pairing session. */
export interface PairSession {
  code: string;
  channel: string | null;
  feed?: 'TOURNAMENT' | 'LEAGUE';
  stickProvision?: { stickId: string; stickKey: string };
  status: 'PENDING' | 'PAIRED' | 'EXPIRED';
  createdAt: string;
  expiresAt: number;
}

async function cleanupExpiredPairSessions(storage: SyncStorage, now: number): Promise<PairIndexEntry[]> {
  const index = (await storage.get(PAIR_INDEX_KEY)) as PairIndexEntry[] | null;
  if (!Array.isArray(index) || index.length === 0) return [];
  const active: PairIndexEntry[] = [];
  for (const entry of index) {
    if (now > entry.expiresAt) {
      await storage.delete(pairKey(entry.code));
    } else {
      active.push(entry);
    }
  }
  if (active.length !== index.length) {
    await storage.set(PAIR_INDEX_KEY, active);
  }
  return active;
}

/** Generates a 6-digit random numeric pairing code (100000 - 999999) via Web Crypto. */
function generatePairCode(): string {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

/**
 * POST /api/sync/pair-request — TV Display requests a 6-digit pairing code.
 */
export async function handlePairRequest(
  storage: SyncStorage,
  params?: { now?: number }
): Promise<CoreResponse> {
  const now = params?.now ?? Date.now();
  const active = await cleanupExpiredPairSessions(storage, now);
  const code = generatePairCode();
  const expiresAt = now + PAIR_CODE_EXPIRES_MS;
  const session: PairSession = {
    code,
    channel: null,
    status: 'PENDING',
    createdAt: new Date(now).toISOString(),
    expiresAt,
  };

  await storage.set(pairKey(code), session);
  active.push({ code, expiresAt });
  await storage.set(PAIR_INDEX_KEY, active);

  return {
    status: 200,
    body: {
      code,
      expiresAt: session.expiresAt,
    },
  };
}

/**
 * GET /api/sync/pair-status?code=842109 — TV polls to check if director has paired it.
 */
export async function handlePairStatus(
  storage: SyncStorage,
  params: { code: string | null | undefined; clientKey?: string; now?: number }
): Promise<CoreResponse> {
  const now = params.now ?? Date.now();
  const statusRlKey = `pair-status-rl/${params.clientKey?.trim() || 'global'}`;
  const rl = ((await storage.get(statusRlKey)) as PairRateRecord | null) ?? {
    failedAttempts: 0,
    lockedUntil: 0,
  };
  if (rl.lockedUntil > now) {
    const retryAfterSec = Math.ceil((rl.lockedUntil - now) / 1000);
    return { status: 429, body: { error: 'Too many status checks. Try again later.', retryAfterSec } };
  }

  const code = params.code?.trim();
  if (!code || !/^\d{6}$/.test(code)) {
    return { status: 400, body: { error: 'Invalid pairing code format' } };
  }

  const recordMiss = async () => {
    rl.failedAttempts += 1;
    if (rl.failedAttempts >= MAX_PAIR_STATUS_MISSES) {
      rl.lockedUntil = now + PAIR_LOCKOUT_MS;
      rl.failedAttempts = 0;
    }
    await storage.set(statusRlKey, rl);
  };

  const raw = await storage.get(pairKey(code));
  if (!raw) {
    await recordMiss();
    return { status: 200, body: { status: 'EXPIRED' } };
  }

  const session = raw as PairSession;
  if (now > session.expiresAt) {
    await storage.delete(pairKey(code));
    await recordMiss();
    return { status: 200, body: { status: 'EXPIRED' } };
  }

  if (session.stickProvision) {
    await storage.delete(pairKey(code));
  }

  return {
    status: 200,
    body: {
      status: session.status,
      channel: session.channel,
      ...(session.feed ? { feed: session.feed } : {}),
      ...(session.stickProvision ? { stickProvision: session.stickProvision } : {}),
    },
  };
}

/**
 * POST /api/sync/pair-claim — Director phone submits 6-digit TV code to pair the TV.
 */
export async function handlePairClaim(
  storage: SyncStorage,
  params: { rawBody: string; bearer?: string | null; ownerSecret?: string | null; clientKey?: string; now?: number }
): Promise<CoreResponse> {
  const now = params.now ?? Date.now();
  const clientId = params.clientKey?.trim() || 'global';
  const rlKey = pairRateKey(clientId);
  const globalRlKey = pairRateKey('global');
  await cleanupExpiredPairSessions(storage, now);

  const rl = ((await storage.get(rlKey)) as PairRateRecord | null) ?? {
    failedAttempts: 0,
    lockedUntil: 0,
  };
  if (rl.lockedUntil > now) {
    const retryAfterSec = Math.ceil((rl.lockedUntil - now) / 1000);
    return { status: 429, body: { error: 'Too many pairing attempts. Try again later.', retryAfterSec } };
  }
  if (clientId !== 'global') {
    const globalRl = (await storage.get(globalRlKey)) as PairRateRecord | null;
    if (globalRl && globalRl.lockedUntil > now) {
      const retryAfterSec = Math.ceil((globalRl.lockedUntil - now) / 1000);
      return { status: 429, body: { error: 'Too many pairing attempts. Try again later.', retryAfterSec } };
    }
  }

  let parsed: {
    code?: string;
    channel?: string;
    feed?: string;
    ownerToken?: string;
    stickProvision?: { stickId?: string; stickKey?: string };
  };
  try {
    parsed = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON body' } };
  }

  const code = parsed.code?.trim().replace(/[-\s]/g, '');
  const channel = parsed.channel?.trim();
  const rawFeed = parsed.feed?.trim().toUpperCase();
  const feed: 'TOURNAMENT' | 'LEAGUE' | undefined =
    rawFeed === 'LEAGUE' ? 'LEAGUE' : rawFeed === 'TOURNAMENT' ? 'TOURNAMENT' : undefined;

  const sp = parsed.stickProvision;
  const hasStickProvision = Boolean(
    sp &&
      typeof sp.stickId === 'string' &&
      /^TR-STICK-\d{1,5}$/.test(sp.stickId.trim()) &&
      typeof sp.stickKey === 'string' &&
      sp.stickKey.trim().length >= 8
  );

  if (!code || !/^\d{6}$/.test(code)) {
    return { status: 400, body: { error: 'Pairing code must be 6 digits' } };
  }
  if (!hasStickProvision && (!channel || !isValidChannel(channel))) {
    return { status: 400, body: { error: 'Invalid channel ID' } };
  }

  if (!params.bearer || (!hasStickProvision && params.bearer.length < 16)) {
    return { status: 401, body: { error: 'Missing pairing credentials' } };
  }

  if (hasStickProvision && sp) {
    if (!timingSafeEqual(sp.stickKey!.trim(), params.bearer)) {
      return { status: 403, body: { error: 'Not authorized to provision this stick' } };
    }
    const stickRec = (await storage.get(`stick/${sp.stickId!.trim()}`)) as { keyHash?: string } | null;
    if (stickRec?.keyHash) {
      if (!timingSafeEqual(stickRec.keyHash, await sha256Hex(params.bearer))) {
        return { status: 403, body: { error: 'Stick key mismatch' } };
      }
    } else {
      const serverOwnerSecret = params.ownerSecret?.trim() || '';
      if (serverOwnerSecret.length < 16) {
        return { status: 503, body: { error: 'Stick enrollment requires server owner secret or pre-registered stick' } };
      }
      const ownerToken = typeof parsed.ownerToken === 'string' ? parsed.ownerToken : '';
      if (!ownerToken || !timingSafeEqual(serverOwnerSecret, ownerToken)) {
        return { status: 403, body: { error: 'Owner authorization required to enroll an unregistered stick' } };
      }
    }
  } else if (channel) {
    const auth = (await storage.get(authKey(channel))) as ChannelAuth | null;
    if (auth && !timingSafeEqual(auth.channelSecret, params.bearer)) {
      return { status: 403, body: { error: 'Not authorized to pair this channel' } };
    }
  }

  const recordFail = async () => {
    rl.failedAttempts += 1;
    if (rl.failedAttempts >= MAX_PAIR_FAILS) {
      rl.lockedUntil = now + PAIR_LOCKOUT_MS;
      rl.failedAttempts = 0;
    }
    await storage.set(rlKey, rl);
    if (clientId !== 'global') {
      const globalRl = ((await storage.get(globalRlKey)) as PairRateRecord | null) ?? {
        failedAttempts: 0,
        lockedUntil: 0,
      };
      globalRl.failedAttempts += 1;
      if (globalRl.failedAttempts >= MAX_GLOBAL_PAIR_FAILS) {
        globalRl.lockedUntil = now + PAIR_LOCKOUT_MS;
        globalRl.failedAttempts = 0;
      }
      await storage.set(globalRlKey, globalRl);
    }
  };

  const raw = await storage.get(pairKey(code));
  if (!raw) {
    await recordFail();
    return { status: 404, body: { error: 'Pairing code not found or expired' } };
  }

  const session = raw as PairSession;
  if (now > session.expiresAt) {
    await storage.delete(pairKey(code));
    await recordFail();
    return { status: 410, body: { error: 'Pairing code has expired' } };
  }

  if (hasStickProvision && sp) {
    session.stickProvision = {
      stickId: sp.stickId!.trim(),
      stickKey: sp.stickKey!.trim(),
    };
    if (channel && isValidChannel(channel)) session.channel = channel;
  } else if (channel) {
    session.channel = channel;
    if (feed) {
      session.feed = feed;
    }
  }
  session.status = 'PAIRED';
  await storage.set(pairKey(code), session);
  await storage.delete(rlKey);

  return {
    status: 200,
    body: {
      ok: true,
      channel: session.channel,
      ...(session.feed ? { feed: session.feed } : {}),
    },
  };
}
