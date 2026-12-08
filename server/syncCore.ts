/**
 * @file syncCore.ts
 * @description Platform-agnostic sync relay logic shared by every backend adapter
 * (Netlify Function, Vite dev middleware, and any future host like Cloudflare or Node).
 *
 * Why a "core" file?
 * The rules for who may read or write tournament state must be IDENTICAL in local
 * development and production. If each platform re-implemented them, a security fix
 * applied to one would silently be missing from the other. Adapters only translate
 * HTTP in/out; every decision lives here.
 *
 * Security model (see ADR-005):
 * 1. **Channels** — each director device owns a random public `channelId`. All state is
 *    stored per-channel, so two venues on one deployment can never collide.
 * 2. **Trust-on-first-use write key** — the first publisher to a channel registers a
 *    secret. Every later write must present the same secret as a Bearer token.
 * 3. **Private auth record** — the tournament PIN (hashed) and creator token are stored
 *    in a separate key that is NEVER returned by the public read endpoint.
 * 4. **PIN claim with lockout** — another device can trade the correct PIN for the
 *    write credentials. After {@link MAX_FAILED_CLAIMS} wrong guesses the channel locks
 *    for {@link CLAIM_LOCKOUT_MS}, which makes brute-forcing a 4-digit PIN impractical.
 */

/**
 * Minimal key/value storage contract. Netlify Blobs, an in-memory Map, Redis, or
 * Cloudflare KV can all satisfy this with a few lines of glue.
 */
export interface SyncStorage {
  /** Returns the parsed JSON value for a key, or null when missing. */
  get(key: string): Promise<unknown | null>;
  /** Stores a JSON-serializable value. */
  set(key: string, value: unknown): Promise<void>;
  /** Removes a key (no-op if missing). */
  delete(key: string): Promise<void>;
  /** Atomically reads, transforms, and writes a key (used for lockout counters). */
  update?<T>(key: string, updater: (current: T | null) => T): Promise<T>;
}

/**
 * Transport-neutral response. Adapters convert this into their native response type.
 * `broadcast` is set when a publish succeeded so push-capable adapters (SSE) can fan it out.
 */
export interface CoreResponse {
  status: number;
  body: Record<string, unknown>;
  broadcast?: Record<string, unknown>;
}

/** Private credentials record. Lives under `ch/<id>/auth` and is never served publicly. */
interface ChannelAuth {
  /** Raw write secret (kept raw because a successful PIN claim must hand it out). */
  channelSecret: string;
  /** Tournament the PIN/token below belong to. */
  tournamentId: string | null;
  /** SHA-256 of `channelId:pin`. Salting with the channel stops cross-channel rainbow tables. */
  pinHash: string | null;
  /** Tournament creator token, returned to a device that proves it knows the PIN. */
  creatorToken: string | null;
  /** Consecutive wrong PIN guesses. */
  failedClaims: number;
  /** Epoch ms until which claims are refused (0 = not locked). */
  lockedUntil: number;
}

/** Publish body sent by the director client. */
interface PublishBody {
  type?: string;
  timestamp?: string;
  channel?: string;
  tournamentId?: string;
  data?: unknown;
  /** Private credentials. Stripped before storage/broadcast. */
  auth?: { creatorPin?: string; creatorToken?: string };
}

/**
 * Wrong PIN guesses allowed before lockout. 5 guesses out of 10,000 possible
 * 4-digit PINs gives an attacker a 0.05% chance per lockout window.
 */
export const MAX_FAILED_CLAIMS = 5;

/** Lockout duration after too many wrong guesses: 15 minutes. */
export const CLAIM_LOCKOUT_MS = 15 * 60 * 1000;

/** Maximum failed pair-claim attempts per client before rate-limit lockout. */
export const MAX_PAIR_FAILS = 10;

/** Global backstop threshold across all clients before temporary lockout. */
export const MAX_GLOBAL_PAIR_FAILS = 100;

/** Rate-limit window for pair-claim after too many failures (5 minutes). */
export const PAIR_LOCKOUT_MS = 5 * 60 * 1000;

const PAIR_INDEX_KEY = 'pair-index';
const pairRateKey = (clientKey: string): string => `pair-rl/${clientKey}`;

interface PairIndexEntry {
  code: string;
  expiresAt: number;
}

interface PairRateRecord {
  failedAttempts: number;
  lockedUntil: number;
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

/**
 * Largest accepted publish body. A 128-player double-elimination snapshot is ~150 KB,
 * so 1 MB leaves ample headroom while blocking storage-abuse uploads.
 */
export const MAX_PAYLOAD_BYTES = 1_000_000;

/**
 * Channel IDs are random, URL-safe strings. Restricting the alphabet prevents
 * path-traversal style keys like `../other`.
 */
const CHANNEL_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Storage key for the public snapshot of a channel. */
const snapshotKey = (channel: string): string => `ch/${channel}/snapshot`;
/** Storage key for the private credentials of a channel. */
const authKey = (channel: string): string => `ch/${channel}/auth`;

/**
 * Validates a channel identifier.
 *
 * @param channel - Raw value from the query string or body
 * @returns true when the ID is safe to use as part of a storage key
 */
export function isValidChannel(channel: unknown): channel is string {
  return typeof channel === 'string' && CHANNEL_ID_PATTERN.test(channel);
}

/**
 * Hashes a string with SHA-256 using the Web Crypto API (available in Node 18+,
 * Netlify, Deno, Cloudflare and browsers — so no platform-specific import).
 *
 * @param input - Text to hash
 * @returns Lowercase hex digest
 */
export const PIN_PBKDF2_ITERATIONS = 100_000;

/**
 * Hashes a tournament PIN with PBKDF2-HMAC-SHA256 and a random 16-byte salt.
 * Stored as `pbkdf2$<saltHex>$<hashHex>`.
 */
export async function hashPinPbkdf2(channel: string, pin: string, saltHex?: string): Promise<string> {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g)!.map((h) => parseInt(h, 16)))
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex =
    saltHex ??
    Array.from(saltBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${channel}:${pin}`),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PIN_PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  const hashHex = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `pbkdf2$${usedSaltHex}$${hashHex}`;
}

async function computePinGuessHash(channel: string, pin: string, storedHash: string): Promise<string> {
  if (storedHash.startsWith('pbkdf2$')) {
    const parts = storedHash.split('$');
    if (parts.length === 3 && /^[0-9a-f]{32}$/.test(parts[1])) {
      return hashPinPbkdf2(channel, pin, parts[1]);
    }
  }
  return sha256Hex(`${channel}:${pin}`);
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  // Convert each byte to a 2-character hex string (e.g. 10 -> "0a")
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Compares two strings in constant time.
 * A normal `===` returns as soon as one character differs, so an attacker measuring
 * response times could guess a secret one character at a time. Here we always walk
 * the full length and accumulate differences with XOR.
 *
 * @returns true only when both strings are identical
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Extracts the token from an `Authorization: Bearer <token>` header value.
 *
 * @param header - Raw header value (may be null)
 * @returns The token, or null when absent/malformed
 */
export function parseBearer(header: string | null | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/**
 * GET state — public, read-only. Supports delta polling via `since`.
 *
 * @param storage - Backend storage adapter
 * @param params.channel - Channel to read
 * @param params.since - Last snapshot timestamp the client already has
 */
export async function handleGetState(
  storage: SyncStorage,
  params: { channel: string | null; since: string | null }
): Promise<CoreResponse> {
  if (!isValidChannel(params.channel)) {
    return { status: 400, body: { error: 'Missing or invalid channel' } };
  }

  const snapshot = (await storage.get(snapshotKey(params.channel))) as { timestamp?: string } | null;
  if (!snapshot) {
    return { status: 200, body: { ok: true, modified: false, snapshot: null } };
  }

  // ISO-8601 strings sort lexicographically in time order, so `<=` is a valid comparison.
  if (params.since && snapshot.timestamp && snapshot.timestamp <= params.since) {
    return { status: 200, body: { ok: true, modified: false } };
  }

  return { status: 200, body: { ok: true, modified: true, snapshot } };
}

/** Public league scoresheet shape needed for conflict-free co-captain merging on relay. */
interface ServerLeagueSheet {
  id?: string;
  fixtureId?: string;
  homeCaptain?: unknown;
  awayCaptain?: unknown;
  homeTeam?: unknown;
  awayTeam?: unknown;
  homeCaptainSignature?: string | null;
  awayCaptainSignature?: string | null;
  homeSideUpdatedAt?: number;
  awaySideUpdatedAt?: number;
  updatedAt?: number | string;
  revision?: number;
  [key: string]: unknown;
}

function sheetTimestampMs(sheet: ServerLeagueSheet): number {
  if (typeof sheet.updatedAt === 'number' && Number.isFinite(sheet.updatedAt)) return sheet.updatedAt;
  if (typeof sheet.updatedAt === 'string') {
    const parsed = Date.parse(sheet.updatedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function mergeServerLeagueSheet(prevSheet: ServerLeagueSheet, incSheet: ServerLeagueSheet): ServerLeagueSheet {
  const prevHomeTs = prevSheet.homeSideUpdatedAt || (prevSheet.homeCaptain ? 1 : 0);
  const incHomeTs = incSheet.homeSideUpdatedAt || (incSheet.homeCaptain ? 1 : 0);
  const prevAwayTs = prevSheet.awaySideUpdatedAt || (prevSheet.awayCaptain ? 1 : 0);
  const incAwayTs = incSheet.awaySideUpdatedAt || (incSheet.awayCaptain ? 1 : 0);

  const prevTime = sheetTimestampMs(prevSheet);
  const incTime = sheetTimestampMs(incSheet);
  const useIncBase = incTime > prevTime || (incTime === prevTime && (incSheet.revision || 0) >= (prevSheet.revision || 0));
  const base: ServerLeagueSheet = useIncBase ? { ...incSheet } : { ...prevSheet };

  const usePrevHome = prevHomeTs > incHomeTs;
  base.homeCaptain = usePrevHome ? prevSheet.homeCaptain ?? null : incSheet.homeCaptain ?? null;
  base.homeTeam = usePrevHome ? prevSheet.homeTeam ?? base.homeTeam : incSheet.homeTeam ?? base.homeTeam;
  base.homeCaptainSignature = usePrevHome
    ? prevSheet.homeCaptainSignature ?? null
    : incSheet.homeCaptainSignature ?? null;
  const maxHomeTs = Math.max(prevSheet.homeSideUpdatedAt || 0, incSheet.homeSideUpdatedAt || 0);
  if (maxHomeTs > 0) base.homeSideUpdatedAt = maxHomeTs;

  const usePrevAway = prevAwayTs > incAwayTs;
  base.awayCaptain = usePrevAway ? prevSheet.awayCaptain ?? null : incSheet.awayCaptain ?? null;
  base.awayTeam = usePrevAway ? prevSheet.awayTeam ?? base.awayTeam : incSheet.awayTeam ?? base.awayTeam;
  base.awayCaptainSignature = usePrevAway
    ? prevSheet.awayCaptainSignature ?? null
    : incSheet.awayCaptainSignature ?? null;
  const maxAwayTs = Math.max(prevSheet.awaySideUpdatedAt || 0, incSheet.awaySideUpdatedAt || 0);
  if (maxAwayTs > 0) base.awaySideUpdatedAt = maxAwayTs;

  base.revision = Math.max(prevSheet.revision || 0, incSheet.revision || 0) + 1;
  base.updatedAt = Math.max(prevTime, incTime, Date.now());
  return base;
}

function collectServerSheetMap(data: Record<string, unknown> | null): Map<string, ServerLeagueSheet> {
  const map = new Map<string, ServerLeagueSheet>();
  if (!data) return map;
  const list = Array.isArray(data.liveChampsSheets) ? (data.liveChampsSheets as ServerLeagueSheet[]) : [];
  for (const s of list) {
    if (s && typeof s === 'object') {
      const k = s.fixtureId || s.id;
      if (k) map.set(k, s);
    }
  }
  const primary = data.champsSheet as ServerLeagueSheet | undefined;
  if (primary && typeof primary === 'object') {
    const k = primary.fixtureId || primary.id;
    if (k) map.set(k, primary);
  }
  return map;
}

function mergeLeagueSnapshotOnServer(
  prevSnapshot: { timestamp?: string; data?: unknown } | null,
  publicPayload: { timestamp?: string; data?: unknown },
): void {
  const prevData =
    prevSnapshot?.data && typeof prevSnapshot.data === 'object' ? (prevSnapshot.data as Record<string, unknown>) : null;
  const incData =
    publicPayload.data && typeof publicPayload.data === 'object' ? (publicPayload.data as Record<string, unknown>) : null;
  if (!prevData || !incData) return;

  const prevMap = collectServerSheetMap(prevData);
  const incMap = collectServerSheetMap(incData);
  if (prevMap.size === 0 || incMap.size === 0) return;

  const mergedMap = new Map(prevMap);
  for (const [k, incSheet] of incMap) {
    const prevSheet = prevMap.get(k);
    mergedMap.set(k, prevSheet ? mergeServerLeagueSheet(prevSheet, incSheet) : incSheet);
  }

  const primary = incData.champsSheet as ServerLeagueSheet | undefined;
  const primaryKey = primary?.fixtureId || primary?.id;
  if (primaryKey && mergedMap.has(primaryKey)) {
    incData.champsSheet = mergedMap.get(primaryKey);
  }
  incData.liveChampsSheets = Array.from(mergedMap.values());

  if (prevSnapshot?.timestamp && (!publicPayload.timestamp || publicPayload.timestamp <= prevSnapshot.timestamp)) {
    const prevMs = Date.parse(prevSnapshot.timestamp);
    publicPayload.timestamp = new Date((Number.isNaN(prevMs) ? Date.now() : prevMs) + 1).toISOString();
  }
}

/**
 * POST publish — authenticated write of a STATE_UPDATE or RESET_TOURNAMENT.
 *
 * @param storage - Backend storage adapter
 * @param params.bearer - Write secret from the Authorization header
 * @param params.rawBody - Unparsed request body (size-checked before parsing)
 */
export async function handlePublish(
  storage: SyncStorage,
  params: { bearer: string | null; rawBody: string }
): Promise<CoreResponse> {
  if (params.rawBody.length > MAX_PAYLOAD_BYTES) {
    return { status: 413, body: { error: 'Payload too large' } };
  }

  let payload: PublishBody;
  try {
    payload = JSON.parse(params.rawBody) as PublishBody;
  } catch {
    return { status: 400, body: { error: 'Invalid JSON payload' } };
  }

  if (!isValidChannel(payload.channel)) {
    return { status: 400, body: { error: 'Missing or invalid channel' } };
  }
  if (payload.type !== 'STATE_UPDATE' && payload.type !== 'RESET_TOURNAMENT') {
    return { status: 400, body: { error: 'Unsupported message type' } };
  }
  if (!params.bearer || params.bearer.length < 16) {
    return { status: 401, body: { error: 'Missing write credentials' } };
  }

  const channel = payload.channel;
  const dataObj =
    payload.data && typeof payload.data === 'object' ? (payload.data as Record<string, unknown>) : null;
  const isLeagueChannel = channel === 'champs-billiards-8ball';
  const isLeaguePayload = Boolean(
    isLeagueChannel &&
      payload.type === 'STATE_UPDATE' &&
      dataObj &&
      (dataObj.champsSheet || dataObj.liveChampsSheets),
  );

  // Pull private credentials out BEFORE anything is stored publicly or broadcast.
  const { auth: privateAuth, ...publicPayload } = payload;
  const newPinHash =
    privateAuth?.creatorPin && payload.tournamentId
      ? await hashPinPbkdf2(channel, privateAuth.creatorPin)
      : null;

  let authError: CoreResponse | null = null;
  let wasExistingAuth = false;

  const applyPublishAuth = (current: ChannelAuth | null): ChannelAuth | null => {
    if (!current) {
      wasExistingAuth = false;
      const fresh: ChannelAuth = {
        channelSecret: params.bearer!,
        tournamentId: null,
        pinHash: null,
        creatorToken: null,
        failedClaims: 0,
        lockedUntil: 0,
      };
      if (payload.type !== 'RESET_TOURNAMENT' && privateAuth && payload.tournamentId) {
        fresh.tournamentId = payload.tournamentId;
        if (newPinHash) fresh.pinHash = newPinHash;
        if (privateAuth.creatorToken) fresh.creatorToken = privateAuth.creatorToken;
      }
      return fresh;
    }

    wasExistingAuth = true;
    const hasValidSecret = timingSafeEqual(current.channelSecret, params.bearer!);
    if (!isLeaguePayload && !hasValidSecret) {
      authError = { status: 403, body: { error: 'Not authorized to publish to this channel' } };
      return current;
    }

    const next: ChannelAuth = { ...current };
    if (payload.type === 'RESET_TOURNAMENT') {
      next.tournamentId = null;
      next.pinHash = null;
      next.creatorToken = null;
    } else if (hasValidSecret && privateAuth && payload.tournamentId) {
      next.tournamentId = payload.tournamentId;
      if (newPinHash) next.pinHash = newPinHash;
      if (privateAuth.creatorToken) next.creatorToken = privateAuth.creatorToken;
    }
    return next;
  };

  if (storage.update) {
    await storage.update<ChannelAuth | null>(authKey(channel), applyPublishAuth);
  } else {
    const current = (await storage.get(authKey(channel))) as ChannelAuth | null;
    const next = applyPublishAuth(current);
    if (!authError && next) {
      await storage.set(authKey(channel), next);
    }
  }

  if (authError) {
    return authError;
  }

  if (wasExistingAuth && payload.type !== 'RESET_TOURNAMENT' && isLeaguePayload) {
    const prevSnapshot = (await storage.get(snapshotKey(channel))) as { timestamp?: string; data?: unknown } | null;
    mergeLeagueSnapshotOnServer(prevSnapshot, publicPayload);
  }

  // RESET is stored too (not deleted) so delta pollers notice it and clear their screens.
  await storage.set(snapshotKey(channel), publicPayload);

  return { status: 200, body: { ok: true }, broadcast: publicPayload };
}

/**
 * POST claim — trade the tournament PIN for write credentials on a second device
 * (e.g. the director's phone). Rate-limited with a lockout.
 *
 * @param storage - Backend storage adapter
 * @param params.rawBody - JSON `{ channel, pin }`
 * @param params.now - Current epoch ms (injectable for tests)
 */
export async function handleClaim(
  storage: SyncStorage,
  params: { rawBody: string; now?: number }
): Promise<CoreResponse> {
  const now = params.now ?? Date.now();

  let body: { channel?: string; pin?: string };
  try {
    body = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON payload' } };
  }

  if (!isValidChannel(body.channel) || typeof body.pin !== 'string' || !body.pin.trim()) {
    return { status: 400, body: { error: 'Channel and PIN are required' } };
  }

  const channel = body.channel;
  const existingForSalt = (await storage.get(authKey(channel))) as ChannelAuth | null;
  if (!existingForSalt || !existingForSalt.pinHash || !existingForSalt.creatorToken) {
    return { status: 404, body: { error: 'No claimable tournament on this channel' } };
  }
  if (existingForSalt.lockedUntil > now) {
    const retryAfterSec = Math.ceil((existingForSalt.lockedUntil - now) / 1000);
    return { status: 429, body: { error: 'Too many attempts. Try again later.', retryAfterSec } };
  }

  const guessHash = await computePinGuessHash(channel, body.pin.trim(), existingForSalt.pinHash);

  let outcome: CoreResponse = { status: 404, body: { error: 'No claimable tournament on this channel' } };

  const applyClaim = (current: ChannelAuth | null): ChannelAuth | null => {
    if (!current || !current.pinHash || !current.creatorToken) {
      outcome = { status: 404, body: { error: 'No claimable tournament on this channel' } };
      return current;
    }
    if (current.lockedUntil > now) {
      const retryAfterSec = Math.ceil((current.lockedUntil - now) / 1000);
      outcome = { status: 429, body: { error: 'Too many attempts. Try again later.', retryAfterSec } };
      return current;
    }

    const next: ChannelAuth = { ...current };
    if (!timingSafeEqual(guessHash, next.pinHash!)) {
      next.failedClaims += 1;
      if (next.failedClaims >= MAX_FAILED_CLAIMS) {
        next.lockedUntil = now + CLAIM_LOCKOUT_MS;
        next.failedClaims = 0;
      }
      outcome = { status: 403, body: { error: 'Incorrect PIN' } };
      return next;
    }

    // Success: reset the counter and hand out the credentials.
    next.failedClaims = 0;
    next.lockedUntil = 0;
    outcome = {
      status: 200,
      body: {
        ok: true,
        tournamentId: next.tournamentId,
        creatorToken: next.creatorToken,
        channelSecret: next.channelSecret,
      },
    };
    return next;
  };

  if (storage.update) {
    await storage.update<ChannelAuth | null>(authKey(channel), applyClaim);
  } else {
    const current = (await storage.get(authKey(channel))) as ChannelAuth | null;
    const next = applyClaim(current);
    if (next) {
      await storage.set(authKey(channel), next);
    }
  }

  return outcome;
}

/** Storage key for TV screen pairing rendezvous records. */
const pairKey = (code: string): string => `pair/${code}`;

/** Duration a TV pairing code remains valid: 10 minutes. */
export const PAIR_CODE_EXPIRES_MS = 10 * 60 * 1000;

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

/**
 * Generates a random 6-digit numeric pairing code (100000–999999) using Web Crypto.
 */
function generatePairCode(): string {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

/**
 * POST /api/sync/pair-request — TV Display requests a 6-digit pairing code.
 *
 * @param storage - Backend storage adapter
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
 *
 * @param storage - Backend storage adapter
 * @param params.code - 6-digit pairing code
 */
export const MAX_PAIR_STATUS_MISSES = 15;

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
 *
 * @param storage - Backend storage adapter
 * @param params.rawBody - JSON string with { code, channel, feed? }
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

/**
 * Creates a simple in-memory {@link SyncStorage}. Used by the Vite dev server,
 * unit tests, and as the Netlify fallback when Blobs is not configured.
 */
export function createMemoryStorage(): SyncStorage {
  const map = new Map<string, unknown>();
  const locks = new Map<string, Promise<unknown>>();
  return {
    async get(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    async set(key, value) {
      map.set(key, value);
    },
    async delete(key) {
      map.delete(key);
    },
    async update<T>(key: string, updater: (current: T | null) => T): Promise<T> {
      const prev = locks.get(key) ?? Promise.resolve();
      const run = prev.then(() => {
        const current = (map.has(key) ? map.get(key)! : null) as T | null;
        const next = updater(current);
        if (next !== null && next !== undefined) {
          map.set(key, next);
        }
        return next;
      });
      locks.set(key, run.catch(() => {}));
      return run;
    },
  };
}
