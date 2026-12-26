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
export interface ChannelAuth {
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
  /** Whether this channel is an active league room supporting co-captain snapshot merging. */
  isLeagueRoom?: boolean;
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

/**
 * Largest accepted publish body. A 128-player double-elimination snapshot is ~150 KB,
 * so 1 MB leaves ample headroom while blocking storage-abuse uploads.
 */
export const MAX_PAYLOAD_BYTES = 1_000_000;

/**
 * Largest accepted public league-channel publish body (256 KB) to block storage abuse
 * on the shared #league room.
 */
export const MAX_LEAGUE_PAYLOAD_BYTES = 256_000;

/** Maximum league publishes per client per 60-second window. */
export const MAX_LEAGUE_PUBLISH_PER_MIN = 30;
const LEAGUE_RATE_WINDOW_MS = 60_000;

/**
 * Channel IDs are random, URL-safe strings. Restricting the alphabet prevents
 * path-traversal style keys like `../other`.
 */
const CHANNEL_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Storage key for the public snapshot of a channel. */
const snapshotKey = (channel: string): string => `ch/${channel}/snapshot`;
/** Storage key for the private credentials of a channel. */
export const authKey = (channel: string): string => `ch/${channel}/auth`;
/** Storage key for the league audit & revision ring buffer. */
export const historyKey = (channel: string): string => `ch/${channel}/history`;

/** Maximum number of league revision snapshots retained per channel. */
export const MAX_LEAGUE_HISTORY = 20;

/** Audit log entry recorded for every league snapshot publish. */
export interface LeagueAuditEntry {
  revisionId: string;
  timestamp: string;
  clientHash: string;
  fixtureIds: string[];
  snapshot: Record<string, unknown>;
}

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

function isValidLeagueSheetShape(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const sheet = raw as Record<string, unknown>;
  const hasId =
    (typeof sheet.id === 'string' && sheet.id.length > 0 && sheet.id.length <= 64) ||
    (typeof sheet.fixtureId === 'string' && sheet.fixtureId.length > 0 && sheet.fixtureId.length <= 64);
  if (!hasId) return false;
  if (sheet.rounds !== undefined && (!Array.isArray(sheet.rounds) || sheet.rounds.length > 12)) return false;
  return true;
}

function isValidLeagueDataShape(dataObj: Record<string, unknown>): boolean {
  if (dataObj.champsSheet !== undefined && !isValidLeagueSheetShape(dataObj.champsSheet)) {
    return false;
  }
  if (dataObj.liveChampsSheets !== undefined) {
    if (!Array.isArray(dataObj.liveChampsSheets) || dataObj.liveChampsSheets.length > 16) return false;
    for (const s of dataObj.liveChampsSheets) {
      if (!isValidLeagueSheetShape(s)) return false;
    }
  }
  return true;
}

async function sha256ShortHex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest.slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function extractLeagueFixtureIds(snapshot: Record<string, unknown>): string[] {
  const data =
    snapshot.data && typeof snapshot.data === 'object' ? (snapshot.data as Record<string, unknown>) : null;
  if (!data) return [];
  const ids = new Set<string>();
  const primary = data.champsSheet as ServerLeagueSheet | undefined;
  if (primary?.fixtureId || primary?.id) ids.add(String(primary.fixtureId || primary.id));
  if (Array.isArray(data.liveChampsSheets)) {
    for (const raw of data.liveChampsSheets) {
      const s = raw as ServerLeagueSheet;
      if (s?.fixtureId || s?.id) ids.add(String(s.fixtureId || s.id));
    }
  }
  return Array.from(ids);
}

/**
 * POST publish — authenticated write of a STATE_UPDATE or RESET_TOURNAMENT.
 *
 * @param storage - Backend storage adapter
 * @param params.bearer - Write secret from the Authorization header
 * @param params.rawBody - Unparsed request body (size-checked before parsing)
 * @param params.clientKey - Optional caller IP/key for league publish rate limiting
 * @param params.requireClientKey - When true, fails closed (403) if clientKey is absent on league publishes
 * @param params.now - Current epoch ms (injectable for tests)
 */
export async function handlePublish(
  storage: SyncStorage,
  params: {
    bearer: string | null;
    rawBody: string;
    clientKey?: string;
    requireClientKey?: boolean;
    now?: number;
  }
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
  const hasLeagueSheetData = Boolean(
    payload.type === 'STATE_UPDATE' &&
      dataObj &&
      (dataObj.champsSheet || dataObj.liveChampsSheets),
  );
  const requestsLeagueRoom = Boolean(
    dataObj && (typeof dataObj.leagueKitId === 'string' || dataObj.isLeagueRoom === true),
  );

  let isLeagueChannel = channel === 'champs-billiards-8ball';
  if (!isLeagueChannel && hasLeagueSheetData) {
    const existingAuth = (await storage.get(authKey(channel))) as ChannelAuth | null;
    if (!existingAuth) {
      isLeagueChannel = requestsLeagueRoom;
    } else if (existingAuth.isLeagueRoom) {
      isLeagueChannel = true;
    } else if (timingSafeEqual(existingAuth.channelSecret, params.bearer!) && requestsLeagueRoom) {
      isLeagueChannel = true;
    }
  }
  const isLeaguePayload = Boolean(isLeagueChannel && hasLeagueSheetData);

  if (isLeaguePayload) {
    if (params.requireClientKey && !params.clientKey?.trim()) {
      return { status: 403, body: { error: 'Trusted client IP required' } };
    }
    if (params.rawBody.length > MAX_LEAGUE_PAYLOAD_BYTES) {
      return { status: 413, body: { error: 'League payload too large' } };
    }
    if (!dataObj || !isValidLeagueDataShape(dataObj)) {
      return { status: 400, body: { error: 'Invalid league sheet payload shape' } };
    }
    const now = params.now ?? Date.now();
    const rlSubject = params.clientKey?.trim() || params.bearer!.slice(0, 16);
    const rlKey = `league-rl/${rlSubject}`;
    let rateLimited = false;
    const bumpRate = (current: { count: number; windowStart: number } | null) => {
      if (!current || now - current.windowStart >= LEAGUE_RATE_WINDOW_MS) {
        return { count: 1, windowStart: now };
      }
      if (current.count >= MAX_LEAGUE_PUBLISH_PER_MIN) {
        rateLimited = true;
        return current;
      }
      return { count: current.count + 1, windowStart: current.windowStart };
    };
    if (storage.update) {
      await storage.update<{ count: number; windowStart: number }>(rlKey, bumpRate);
    } else {
      const cur = (await storage.get(rlKey)) as { count: number; windowStart: number } | null;
      const next = bumpRate(cur);
      if (!rateLimited) await storage.set(rlKey, next);
    }
    if (rateLimited) {
      return { status: 429, body: { error: 'Too many league updates. Please slow down.' } };
    }
  }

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
        ...(isLeaguePayload ? { isLeagueRoom: true } : {}),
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
    if (isLeaguePayload && hasValidSecret) {
      next.isLeagueRoom = true;
    }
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

  let finalSnapshot: Record<string, unknown> = publicPayload;
  if (wasExistingAuth && payload.type !== 'RESET_TOURNAMENT' && isLeaguePayload) {
    const applyLeagueMerge = (prevSnapshot: { timestamp?: string; data?: unknown } | null) => {
      const mergedPayload: { timestamp?: string; data?: unknown } = {
        ...publicPayload,
        data: publicPayload.data ? JSON.parse(JSON.stringify(publicPayload.data)) : publicPayload.data,
      };
      mergeLeagueSnapshotOnServer(prevSnapshot, mergedPayload);
      return mergedPayload;
    };
    if (storage.update) {
      finalSnapshot = (await storage.update<{ timestamp?: string; data?: unknown } | null>(
        snapshotKey(channel),
        applyLeagueMerge,
      )) as Record<string, unknown>;
    } else {
      const prevSnapshot = (await storage.get(snapshotKey(channel))) as { timestamp?: string; data?: unknown } | null;
      finalSnapshot = applyLeagueMerge(prevSnapshot) as Record<string, unknown>;
      await storage.set(snapshotKey(channel), finalSnapshot);
    }
  } else {
    // RESET is stored too (not deleted) so delta pollers notice it and clear their screens.
    await storage.set(snapshotKey(channel), publicPayload);
  }

  if (isLeaguePayload && payload.type !== 'RESET_TOURNAMENT') {
    const nowMs = params.now ?? Date.now();
    const clientHash = await sha256ShortHex(params.clientKey?.trim() || params.bearer!.slice(0, 16));
    const entry: LeagueAuditEntry = {
      revisionId: `rev-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: String(finalSnapshot.timestamp || new Date(nowMs).toISOString()),
      clientHash,
      fixtureIds: extractLeagueFixtureIds(finalSnapshot),
      snapshot: finalSnapshot,
    };
    const appendHistory = (cur: LeagueAuditEntry[] | null): LeagueAuditEntry[] => {
      const list = Array.isArray(cur) ? cur : [];
      return [entry, ...list].slice(0, MAX_LEAGUE_HISTORY);
    };
    if (storage.update) {
      await storage.update<LeagueAuditEntry[] | null>(historyKey(channel), appendHistory);
    } else {
      const cur = (await storage.get(historyKey(channel))) as LeagueAuditEntry[] | null;
      await storage.set(historyKey(channel), appendHistory(cur));
    }
  }

  return { status: 200, body: { ok: true }, broadcast: finalSnapshot };
}

/**
 * GET history — returns recent league revision audit entries (metadata without full snapshots).
 */
export async function handleGetLeagueHistory(
  storage: SyncStorage,
  params: { channel: string | null }
): Promise<CoreResponse> {
  if (!isValidChannel(params.channel)) {
    return { status: 400, body: { error: 'Missing or invalid channel' } };
  }
  const entries = ((await storage.get(historyKey(params.channel))) as LeagueAuditEntry[] | null) ?? [];
  return {
    status: 200,
    body: {
      ok: true,
      channel: params.channel,
      entries: entries.map((e) => ({
        revisionId: e.revisionId,
        timestamp: e.timestamp,
        clientHash: e.clientHash,
        fixtureIds: e.fixtureIds,
      })),
    },
  };
}

/**
 * POST rollback — restores a prior league revision snapshot (requires channel owner secret).
 */
export async function handleRollbackLeagueHistory(
  storage: SyncStorage,
  params: { bearer: string | null; rawBody: string }
): Promise<CoreResponse> {
  if (!params.bearer || params.bearer.length < 16) {
    return { status: 401, body: { error: 'Missing write credentials' } };
  }
  let body: { channel?: string; revisionId?: string };
  try {
    body = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON payload' } };
  }
  if (!isValidChannel(body.channel) || typeof body.revisionId !== 'string' || !body.revisionId.trim()) {
    return { status: 400, body: { error: 'Channel and revisionId are required' } };
  }
  const auth = (await storage.get(authKey(body.channel))) as ChannelAuth | null;
  if (!auth || !timingSafeEqual(auth.channelSecret, params.bearer)) {
    return { status: 403, body: { error: 'Only the channel owner may roll back league history' } };
  }
  const entries = ((await storage.get(historyKey(body.channel))) as LeagueAuditEntry[] | null) ?? [];
  const target = entries.find((e) => e.revisionId === body.revisionId!.trim());
  if (!target) {
    return { status: 404, body: { error: 'Revision not found' } };
  }
  const restored = { ...target.snapshot, timestamp: new Date().toISOString() };
  await storage.set(snapshotKey(body.channel), restored);
  return { status: 200, body: { ok: true, restoredRevisionId: target.revisionId }, broadcast: restored };
}

/**
 * GET health — lightweight uptime & storage connectivity probe for Friday-night TV alerts.
 */
export async function handleGetHealth(storage: SyncStorage): Promise<CoreResponse> {
  try {
    await storage.get('health-probe');
    return {
      status: 200,
      body: {
        ok: true,
        status: 'healthy',
        storage: 'ok',
        timestamp: new Date().toISOString(),
      },
    };
  } catch {
    return {
      status: 503,
      body: {
        ok: false,
        status: 'degraded',
        storage: 'unavailable',
        timestamp: new Date().toISOString(),
      },
    };
  }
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

export * from './pairCore.ts';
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
