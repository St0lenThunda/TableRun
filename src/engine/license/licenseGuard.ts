/**
 * @file licenseGuard.ts
 * @description Pure, offline-capable license engine for TableRun media sticks.
 *
 * Why this exists
 * ---------------
 * Venues that stop paying can simply unplug their Wi-Fi to dodge a cloud kill switch.
 * So enforcement has two layers that BOTH work with zero network:
 *
 * 1. **Dead-man's lease** - a stick's local license is valid for {@link LEASE_DURATION_DAYS}
 *    days. Online check-ins renew it while the account is in good standing; if the bar goes
 *    dark and stops paying, the stick locks itself when the lease runs out.
 * 2. **Deterministic codes** - 6-digit KILL / UNLOCK / RENEW codes derived with HMAC-SHA256
 *    from a per-stick secret. The owner reads them in `#owner`; the stick recomputes them
 *    locally. No server round-trip is needed to verify a code typed on a TV remote.
 *
 * Honest limitation: the stick must hold its secret to verify codes, so this is a strong
 * deterrent against casual bar owners, not tamper-proof DRM.
 *
 * This module is intentionally framework-free (no Vue, no Dexie, no DOM) so it runs in the
 * browser, the Netlify function, the Vite dev relay and Vitest identically.
 */

import type { StickControl } from '../../types/stick.ts';

/** Lease length in days. 35 = one billing month (31) plus a 4-day grace window. */
export const LEASE_DURATION_DAYS = 35;

/** Milliseconds in one day (24h * 60m * 60s * 1000ms). */
const MS_PER_DAY = 86_400_000;

/** Lease length in milliseconds. */
export const LEASE_DURATION_MS = LEASE_DURATION_DAYS * MS_PER_DAY;

/** Days before expiry at which the HUD starts warning ("Expires in 4 days"). */
export const LEASE_WARNING_DAYS = 5;

/**
 * Valid stick IDs: letters, digits, `_` and `-`, 4-40 chars. The restricted alphabet keeps
 * the ID safe to use inside storage keys and URLs (no path traversal like `../x`).
 */
export const STICK_ID_PATTERN = /^[A-Za-z0-9_-]{4,40}$/;

/** What a 6-digit code does when typed into a stick. */
export type StickCodePurpose = 'KILL' | 'UNLOCK' | 'RENEW';

/** Why a stick is (or would be) locked. */
export type LockReason = 'KILL_CODE' | 'REMOTE_SUSPEND' | 'LEASE_EXPIRED';

/** Persisted license state held on the stick. */
export interface LicenseState {
  /** Explicit lock cause (kill code or remote suspend), or null when not hard-locked. */
  lockedReason: Exclude<LockReason, 'LEASE_EXPIRED'> | null;
  /** Epoch ms the lease ends; null = lifetime / no expiry. */
  leaseExpiresAt: number | null;
}

/** Result of judging a {@link LicenseState} at a moment in time. */
export interface LicenseEvaluation {
  /** ACTIVE = fine, EXPIRING = within warning window, LOCKED = show suspended screen. */
  status: 'ACTIVE' | 'EXPIRING' | 'LOCKED';
  /** Lock cause when status is LOCKED, otherwise null. */
  reason: LockReason | null;
  /** Whole days left on the lease (null when lifetime). Negative once expired. */
  daysRemaining: number | null;
}

/**
 * Returns the billing period label for a timestamp, e.g. "2026-10".
 * Codes rotate monthly so an old code leaked to a customer stops working eventually.
 * UTC is used so the owner's phone and the stick agree regardless of time zone.
 *
 * @param now - Epoch milliseconds
 * @returns `YYYY-MM` string in UTC
 */
export function billingPeriod(now: number): string {
  const d = new Date(now);
  // getUTCMonth() is 0-based (0 = January) so we add 1 for a human month number.
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Returns the billing period immediately before the one containing `now`.
 * Accepting last month's code too avoids a stick rejecting a code the owner texted at 11pm
 * on the 31st that is typed in after midnight.
 *
 * @param now - Epoch milliseconds
 */
export function previousBillingPeriod(now: number): string {
  const d = new Date(now);
  // Date.UTC normalises month -1 into December of the previous year for us.
  return billingPeriod(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** Pure-JS SHA-256 fallback when `crypto.subtle` is unavailable (non-HTTPS LAN dev origins). */
export function sha256BytesFallback(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x1_0000_0000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
  return out;
}

/** Pure-JS HMAC-SHA256 fallback when `crypto.subtle` is unavailable. */
export function hmacSha256Fallback(keyBytes: Uint8Array, msgBytes: Uint8Array): Uint8Array {
  const k = keyBytes.length > 64 ? sha256BytesFallback(keyBytes) : keyBytes;
  const ipad = new Uint8Array(64 + msgBytes.length);
  const opad = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i++) {
    const b = i < k.length ? k[i] : 0;
    ipad[i] = b ^ 0x36;
    opad[i] = b ^ 0x5c;
  }
  ipad.set(msgBytes, 64);
  opad.set(sha256BytesFallback(ipad), 64);
  return sha256BytesFallback(opad);
}

/**
 * Hex-encodes a SHA-256 digest of text. Used to prove key ownership to the relay without
 * ever sending the key itself (the relay only stores the hash).
 *
 * @param input - Text to hash
 * @returns Lowercase hex digest (64 chars)
 */
export async function hashStickKey(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digestBytes = globalThis.crypto?.subtle
    ? new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))
    : sha256BytesFallback(bytes);
  // Each byte becomes 2 hex chars; padStart keeps small bytes like 0x0a as "0a".
  return Array.from(digestBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Derives a 6-digit code for a stick using HMAC-SHA256.
 *
 * HMAC (rather than a bare hash) is the standard way to build a keyed fingerprint: without
 * the secret key nobody can predict a valid code, even knowing the algorithm.
 *
 * @param stickKey - The stick's secret
 * @param purpose - Which action the code authorises
 * @param period - Billing period (`YYYY-MM`) the code is valid for
 * @returns Six numeric characters, zero-padded (e.g. "004217")
 */
export async function deriveStickCode(
  stickKey: string,
  purpose: StickCodePurpose,
  period: string
): Promise<string> {
  const keyBytes = new TextEncoder().encode(stickKey);
  const msgBytes = new TextEncoder().encode(`${purpose}|${period}`);
  let macBytes: Uint8Array;
  if (globalThis.crypto?.subtle) {
    const subtle = globalThis.crypto.subtle;
    const key = await subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    macBytes = new Uint8Array(await subtle.sign('HMAC', key, msgBytes));
  } else {
    macBytes = hmacSha256Fallback(keyBytes, msgBytes);
  }
  // Read the first 4 bytes as an unsigned 32-bit integer, then take it modulo 1,000,000
  // so the result always fits in exactly 6 decimal digits.
  const value = new DataView(macBytes.buffer, macBytes.byteOffset, macBytes.byteLength).getUint32(0) % 1_000_000;
  return String(value).padStart(6, '0');
}

/**
 * Formats a 6-digit code as "123-456" so it is easy to read aloud over the phone.
 *
 * @param code - Six-digit string
 */
export function formatStickCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

/**
 * Strips spaces, dashes and any non-digit so "123 - 456" typed on a remote still verifies.
 *
 * @param input - Raw user input
 * @returns Digits only
 */
export function normalizeCode(input: string): string {
  return input.replace(/\D/g, '');
}

/**
 * Computes the codes the owner should currently hand out for one stick.
 *
 * @param stickKey - The stick's secret
 * @param now - Epoch milliseconds
 * @returns Current-period KILL / UNLOCK / RENEW codes
 */
export async function computeOwnerCodes(
  stickKey: string,
  now: number
): Promise<Record<StickCodePurpose, string>> {
  const period = billingPeriod(now);
  const [KILL, UNLOCK, RENEW] = await Promise.all([
    deriveStickCode(stickKey, 'KILL', period),
    deriveStickCode(stickKey, 'UNLOCK', period),
    deriveStickCode(stickKey, 'RENEW', period),
  ]);
  return { KILL, UNLOCK, RENEW };
}

/**
 * Checks a typed code against every purpose for the current and previous period.
 *
 * @param stickKey - The stick's secret
 * @param entered - Raw text typed by the user (dashes/spaces tolerated)
 * @param now - Epoch milliseconds
 * @returns The purpose the code authorises, or null when it matches nothing
 */
export async function verifyStickCode(
  stickKey: string,
  entered: string,
  now: number
): Promise<StickCodePurpose | null> {
  const clean = normalizeCode(entered);
  if (clean.length !== 6) return null;

  const purposes: StickCodePurpose[] = ['KILL', 'UNLOCK', 'RENEW'];
  for (const period of [billingPeriod(now), previousBillingPeriod(now)]) {
    for (const purpose of purposes) {
      if ((await deriveStickCode(stickKey, purpose, period)) === clean) return purpose;
    }
  }
  return null;
}

/**
 * Pushes a lease expiry one full lease period past `now`.
 *
 * @param now - Epoch milliseconds
 * @returns New lease expiry timestamp
 */
export function renewLease(now: number): number {
  return now + LEASE_DURATION_MS;
}

/**
 * Judges a license state at a point in time.
 * A hard lock (kill code / remote suspend) always wins; otherwise an elapsed lease locks.
 *
 * @param state - Persisted stick license state
 * @param now - Epoch milliseconds
 */
export function evaluateLicense(state: LicenseState, now: number): LicenseEvaluation {
  if (state.lockedReason) {
    return { status: 'LOCKED', reason: state.lockedReason, daysRemaining: null };
  }
  if (state.leaseExpiresAt === null) {
    // Lifetime kits never expire (but can still be killed by code or remote suspend).
    return { status: 'ACTIVE', reason: null, daysRemaining: null };
  }
  const msLeft = state.leaseExpiresAt - now;
  // Math.floor so "4.9 days left" reads as 4: owners should never be told they have more
  // time than they really do.
  const daysRemaining = Math.floor(msLeft / MS_PER_DAY);
  if (msLeft <= 0) return { status: 'LOCKED', reason: 'LEASE_EXPIRED', daysRemaining };
  if (daysRemaining < LEASE_WARNING_DAYS) return { status: 'EXPIRING', reason: null, daysRemaining };
  return { status: 'ACTIVE', reason: null, daysRemaining };
}

/**
 * Applies a verified code to a license state, returning the new state (no mutation).
 * - KILL   -> hard lock
 * - UNLOCK -> clears hard locks (lease untouched)
 * - RENEW  -> clears hard locks AND grants a fresh lease
 *
 * @param state - Current state
 * @param purpose - Verified purpose
 * @param now - Epoch milliseconds
 */
export function applyCodePurpose(
  state: LicenseState,
  purpose: StickCodePurpose,
  now: number
): LicenseState {
  if (purpose === 'KILL') return { ...state, lockedReason: 'KILL_CODE' };
  if (purpose === 'UNLOCK') return { ...state, lockedReason: null };
  return { lockedReason: null, leaseExpiresAt: renewLease(now) };
}

/**
 * Chooses the lease expiry after hearing from the relay.
 *
 * - Relay says "no expiry" (null) -> lifetime kit, adopt it.
 * - Otherwise keep whichever expiry is LATER. This matters when a customer typed an offline
 *   RENEW code (local lease moved forward) and Wi-Fi then returns: the relay's older date
 *   must not silently undo a renewal the owner personally authorised. Owners who want to cut
 *   a stick off use the suspend switch, which is checked first anyway.
 *
 * @param local - Lease currently stored on the stick
 * @param remote - Lease reported by the relay
 */
export function mergeLease(local: number | null, remote: number | null): number | null {
  if (remote === null) return null;
  if (local === null) return remote;
  return Math.max(local, remote);
}

/**
 * Merges the relay's control record into the stick's local state.
 * A remote suspend sets the lock; clearing it only removes a REMOTE lock (never a lock
 * the stick applied itself via a kill code, which needs an UNLOCK code).
 *
 * @param state - Current local state
 * @param control - Latest relay instructions
 */
export function applyRemoteControl(
  state: LicenseState,
  control: Pick<StickControl, 'suspended' | 'leaseExpiresAt'>
): LicenseState {
  let lockedReason = state.lockedReason;
  if (control.suspended) lockedReason = 'REMOTE_SUSPEND';
  else if (lockedReason === 'REMOTE_SUSPEND') lockedReason = null;
  return { lockedReason, leaseExpiresAt: mergeLease(state.leaseExpiresAt, control.leaseExpiresAt) };
}

/** A stick that checked in within this window counts as ONLINE (3 missed 30 s heartbeats). */
export const ONLINE_WINDOW_MS = 90_000;

/** A stick seen within this window (but not ONLINE) is shown as "recently seen". */
export const RECENT_WINDOW_MS = 15 * 60_000;

/** Presence of a stick as the owner should see it. */
export type StickPresence = 'ONLINE' | 'RECENT' | 'OFFLINE' | 'NEVER';

/**
 * Classifies how recently a stick reported in.
 *
 * @param lastReportAt - Epoch ms of the last real heartbeat, or undefined if it never reported
 *   (seed/demo records carry a `lastSeenAt` but no heartbeat, so callers must pass undefined)
 * @param now - Epoch milliseconds
 * @returns ONLINE (< 90 s), RECENT (< 15 min), OFFLINE (older) or NEVER
 */
export function getStickPresence(lastReportAt: number | undefined, now: number): StickPresence {
  if (lastReportAt === undefined) return 'NEVER';
  const age = now - lastReportAt;
  if (age < ONLINE_WINDOW_MS) return 'ONLINE';
  if (age < RECENT_WINDOW_MS) return 'RECENT';
  return 'OFFLINE';
}

/**
 * Picks the next `count` unused serials like "TR-STICK-005".
 * Looks at the highest number already used (not the list length) so deleting a stick never
 * causes a duplicate label.
 *
 * @param existing - Serials already in inventory (any format; non-matching are ignored)
 * @param count - How many new serials to mint
 * @param prefix - Label prefix (defaults to "TR-STICK-")
 * @returns Array of fresh serial strings
 */
export function nextStickSerials(existing: string[], count: number, prefix = 'TR-STICK-'): string[] {
  let highest = 0;
  for (const serial of existing) {
    if (!serial.startsWith(prefix)) continue;
    const n = Number.parseInt(serial.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > highest) highest = n;
  }
  // padStart(3) gives "005" for readable box labels; numbers above 999 simply grow.
  return Array.from({ length: Math.max(0, count) }, (_, i) =>
    `${prefix}${String(highest + i + 1).padStart(3, '0')}`
  );
}

/**
 * Builds the box-label URL a freshly unboxed stick opens once (at home) to learn who it is.
 *
 * @param origin - e.g. "https://tablerun.netlify.app"
 * @param stickId - Serial such as "TR-STICK-005"
 * @param stickKey - The stick's secret
 */
export function buildStickProvisionUrl(origin: string, stickId: string, stickKey: string): string {
  const url = new URL('/', origin);
  url.searchParams.set('stick', stickId);
  url.searchParams.set('k', stickKey);
  url.hash = 'display';
  return url.toString();
}

/**
 * Builds the URL shown as a QR code on an unassigned stick's TV. Scanning it opens
 * `#owner` with the claim sheet for that stick (Option 5: tap-to-claim).
 *
 * @param origin - e.g. "https://tablerun.netlify.app"
 * @param stickId - Serial of the stick being claimed
 */
export function buildStickClaimUrl(origin: string, stickId: string): string {
  const url = new URL('/', origin);
  url.searchParams.set('claim', stickId);
  url.hash = 'owner';
  return url.toString();
}

/**
 * Reads `?stick=...&k=...` provisioning parameters.
 *
 * @param search - A `location.search` style string
 * @returns Parsed pair, or null when absent/invalid
 */
export function parseStickProvisionParams(search: string): { stickId: string; stickKey: string } | null {
  const params = new URLSearchParams(search);
  const stickId = params.get('stick');
  const stickKey = params.get('k');
  if (!stickId || !stickKey) return null;
  if (!STICK_ID_PATTERN.test(stickId) || !/^[A-Za-z0-9_-]{16,64}$/.test(stickKey)) return null;
  return { stickId, stickKey };
}

/**
 * Reads the `?claim=<stickId>` parameter used by the claim QR.
 *
 * @param search - A `location.search` style string
 * @returns The stick ID or null
 */
export function parseClaimParam(search: string): string | null {
  const claim = new URLSearchParams(search).get('claim');
  return claim && STICK_ID_PATTERN.test(claim) ? claim : null;
}

/**
 * Permanent vanity slugs reserved for Champ's Billiards (Champ's North Flagship Sanctuary).
 * Champ's North receives perpetual complimentary access to the League Night Suite.
 */
export const CHAMPS_SANCTUARY_SLUGS = ['champs-billiards', 'champs-north'] as const;

/** Canonical venue ID for Champ's Billiards (Champ's North). */
export const CHAMPS_SANCTUARY_VENUE_ID = 'venue-champs-billiards';

/** Minimal venue shape needed by the pure League entitlement engine. */
export interface LeagueEntitlementVenueInput {
  id?: string;
  slug?: string;
  leagueEnabled?: boolean;
  calcuttaEnabled?: boolean;
  subscriptionStatus?: string;
}

/**
 * Checks whether a venue record or channel slug belongs to the Champ's North
 * Sanctuary Exemption (`champs-billiards` / `champs-north`).
 *
 * @param input - Venue object or slug string
 * @returns True if permanently exempt from League billing gates
 */
export function isChampsSanctuaryVenue(
  input: LeagueEntitlementVenueInput | string | null | undefined
): boolean {
  if (!input) return false;
  if (typeof input === 'string') {
    const clean = input.trim().toLowerCase();
    return (CHAMPS_SANCTUARY_SLUGS as readonly string[]).includes(clean);
  }
  if (input.id === CHAMPS_SANCTUARY_VENUE_ID) return true;
  const slug = input.slug?.trim().toLowerCase() ?? '';
  return (CHAMPS_SANCTUARY_SLUGS as readonly string[]).includes(slug);
}

/**
 * Pure gatekeeper determining whether the current session is entitled to launch
 * the commercial League Night Suite (`#league`).
 *
 * Rules:
 * 1. Operator sessions (`isOwnerAuthenticated === true`) are always entitled.
 * 2. Champ's North (`champs-billiards` / `champs-north`) is permanently exempt and always entitled.
 * 3. Paying venues must have `leagueEnabled === true` AND an active standing
 *    (`ACTIVE`, `TRIAL`, or `LIFETIME`).
 * 4. If an explicit `channelSlug` is present that does not match Champ's North or an
 *    enabled venue, League access is denied (`false`).
 */
export function evaluateVenueLeagueEntitlement(params: {
  activeVenue?: LeagueEntitlementVenueInput | null;
  allVenues?: LeagueEntitlementVenueInput[];
  channelSlug?: string | null;
  isOwnerAuthenticated?: boolean;
}): boolean {
  const { activeVenue, allVenues = [], channelSlug, isOwnerAuthenticated } = params;

  if (isOwnerAuthenticated) return true;

  const validStatuses = new Set(['ACTIVE', 'TRIAL', 'LIFETIME']);

  const isVenueEntitled = (v: LeagueEntitlementVenueInput | null | undefined): boolean => {
    if (!v) return false;
    if (isChampsSanctuaryVenue(v)) return true;
    const status = v.subscriptionStatus || 'ACTIVE';
    return v.leagueEnabled === true && validStatuses.has(status);
  };

  if (channelSlug && channelSlug.trim().length > 0) {
    const cleanSlug = channelSlug.trim().toLowerCase();
    if (isChampsSanctuaryVenue(cleanSlug)) return true;
    const matchedVenue =
      allVenues.find((v) => v.slug?.trim().toLowerCase() === cleanSlug) ||
      (activeVenue?.slug?.trim().toLowerCase() === cleanSlug ? activeVenue : null);
    return isVenueEntitled(matchedVenue);
  }

  return isVenueEntitled(activeVenue);
}

/**
 * Pure gatekeeper determining whether the current session is entitled to use the
 * separately purchased Calcutta Auction addon.
 *
 * Rules:
 * 1. Operator sessions (`isOwnerAuthenticated === true`) are always entitled.
 * 2. Venues must have `calcuttaEnabled === true` AND an active standing
 *    (`ACTIVE`, `TRIAL`, or `LIFETIME`). Never free by default.
 */
export function evaluateVenueCalcuttaEntitlement(params: {
  activeVenue?: LeagueEntitlementVenueInput | null;
  allVenues?: LeagueEntitlementVenueInput[];
  channelSlug?: string | null;
  isOwnerAuthenticated?: boolean;
}): boolean {
  const { activeVenue, allVenues = [], channelSlug, isOwnerAuthenticated } = params;

  if (isOwnerAuthenticated) return true;

  const validStatuses = new Set(['ACTIVE', 'TRIAL', 'LIFETIME']);
  const isVenueEntitled = (v: LeagueEntitlementVenueInput | null | undefined): boolean => {
    if (!v) return false;
    const status = v.subscriptionStatus || 'ACTIVE';
    return v.calcuttaEnabled === true && validStatuses.has(status);
  };

  if (channelSlug && channelSlug.trim().length > 0) {
    const cleanSlug = channelSlug.trim().toLowerCase();
    const matchedVenue =
      allVenues.find((v) => v.slug?.trim().toLowerCase() === cleanSlug) ||
      (activeVenue?.slug?.trim().toLowerCase() === cleanSlug ? activeVenue : null);
    return isVenueEntitled(matchedVenue);
  }

  return isVenueEntitled(activeVenue);
}

