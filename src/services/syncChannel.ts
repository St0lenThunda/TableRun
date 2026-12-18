/**
 * @file syncChannel.ts
 * @description Device-side identity & credentials for secure cross-device sync.
 *
 * This is a deliberate "leaf" module: it imports NO stores, so both `bracketStore`
 * and `syncService` can depend on it without creating a circular import.
 *
 * Concepts:
 * - **Channel ID (public)**: a random ID that identifies one director's broadcast feed.
 *   It is embedded in the viewer QR link (`?channel=...`). Knowing it lets you READ only.
 * - **Channel secret (private)**: proves the right to WRITE to that channel. It never
 *   leaves the director's device except as an `Authorization` header over HTTPS, or when
 *   handed to a second device that proved it knows the tournament PIN.
 */

import type { Tournament } from '../types/bracket';
import { generateRandomChannelSlug } from '../utils/channelSlug';

/** localStorage key holding this device's own channel ID. */
const OWN_CHANNEL_KEY = 'tablerun_channel_id';
/** localStorage key holding this device's selected #league room channel ID. */
const LEAGUE_CHANNEL_KEY = 'tablerun_league_channel_id';
/** localStorage key prefix for per-channel write secrets. */
const SECRET_KEY_PREFIX = 'tablerun_channel_secret_';
/** URL query parameter carrying a channel ID in shared viewer links. */
export const CHANNEL_QUERY_PARAM = 'channel';
/** Shared default sync channel for physical multi-device #league match nights. */
export const CHAMPS_LEAGUE_DEFAULT_CHANNEL = 'champs-billiards-8ball';
/** Shared write secret allowing both co-captains on a #league table to publish. */
export const CHAMPS_LEAGUE_SHARED_SECRET = 'champs-league-room-write-secret-2026';

let leagueModeChannelActive = false;

/**
 * Marks whether the active UI session is operating inside the League Night Suite (`#league`),
 * ensuring multiple mobile phones converge onto the shared venue league channel.
 */
export function setLeagueModeChannelActive(active: boolean): void {
  leagueModeChannelActive = active;
}

/**
 * 16 random bytes = 128 bits for fallback/secrets.
 * 32 random bytes = 256 bits for the secret (industry standard for bearer tokens).
 */
const CHANNEL_SECRET_BYTES = 32;

/** Must match `CHANNEL_ID_PATTERN` in `server/syncCore.ts`. */
const CHANNEL_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Generates a URL-safe random string using the browser's cryptographic RNG.
 * `Math.random()` is NOT suitable for secrets because its output can be predicted.
 *
 * @param byteLength - Number of random bytes
 * @returns base64url string (A–Z, a–z, 0–9, -, _)
 */
export function randomUrlSafe(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  // base64 → base64url: swap the two URL-unsafe characters and drop '=' padding
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates a random 4-digit PIN (0000–9999) with a crypto RNG.
 * Replaces the old hard-coded '8888' default that anyone could guess.
 */
export function generateCreatorPin(): string {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return String(buf[0] % 10000).padStart(4, '0');
}

/**
 * Generates a random 6-digit pairing PIN (100000–999999) with a crypto RNG.
 */
export function generatePairingPin(): string {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

/** Safe localStorage accessor (undefined in SSR/test environments without DOM). */
function storage(): Storage | null {
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

/** Cue-sports slug pattern: 3 lowercase words separated by hyphens followed by a 2-4 digit number (e.g. 'chalk-break-run-42') */
export const CUE_SLUG_PATTERN = /^[a-z]+-[a-z]+-[a-z]+-\d{2,4}$/;

/**
 * Returns this device's own channel ID, creating and persisting one on first use.
 * Generates a random, memorable cue-sports slug (e.g. 'chalk-break-run-42')
 * that is easy to type on TV on-screen keyboards and remember across a bar room.
 * Upgrades legacy non-slug random strings while preserving any existing valid hyphenated slug.
 */
export function getOwnChannelId(): string {
  const ls = storage();
  const existing = ls?.getItem(OWN_CHANNEL_KEY);
  if (existing) {
    // Keep existing if it matches the cue slug pattern or is a valid hyphenated channel identifier
    if (CUE_SLUG_PATTERN.test(existing) || (CHANNEL_ID_PATTERN.test(existing) && existing.includes('-'))) {
      return existing;
    }
  }
  const fresh = generateRandomChannelSlug();
  ls?.setItem(OWN_CHANNEL_KEY, fresh);
  return fresh;
}

/**
 * Regenerates this device's own channel ID with a new random cue-sports slug.
 * Clears any follower ?channel= from URL query string so the new slug takes effect.
 * Notifies all in-window listeners via a custom 'tablerun:channel-changed' event.
 */
export function regenerateOwnChannelId(): string {
  const fresh = generateRandomChannelSlug();
  storage()?.setItem(OWN_CHANNEL_KEY, fresh);

  // Clear any existing ?channel= URL search param so the director uses the fresh slug
  if (typeof window !== 'undefined' && window.location.search) {
    const url = new URL(window.location.href);
    if (url.searchParams.has(CHANNEL_QUERY_PARAM)) {
      url.searchParams.delete(CHANNEL_QUERY_PARAM);
      window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
    }
  }

  // Dispatch custom event so in-window composables (e.g. useQrTargetUrl) react immediately
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('tablerun:channel-changed', { detail: { channelId: fresh } }));
  }

  return fresh;
}

/**
 * Sets a specific channel ID on this device (used during TV pairing or vanity setup).
 *
 * @param channelId - Target channel ID matching CHANNEL_ID_PATTERN
 */
export function setOwnChannelId(channelId: string): boolean {
  if (!CHANNEL_ID_PATTERN.test(channelId)) return false;
  storage()?.setItem(OWN_CHANNEL_KEY, channelId);

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('tablerun:channel-changed', { detail: { channelId } }));
  }

  return true;
}

/**
 * Returns the active #league room channel ID saved on this device,
 * defaulting to `CHAMPS_LEAGUE_DEFAULT_CHANNEL` when none is selected.
 */
export function getLeagueChannelId(): string {
  const saved = storage()?.getItem(LEAGUE_CHANNEL_KEY);
  if (saved && CHANNEL_ID_PATTERN.test(saved)) return saved;
  return CHAMPS_LEAGUE_DEFAULT_CHANNEL;
}

/**
 * Sets the active #league room channel ID for multi-venue or simultaneous-event isolation.
 * Persists to localStorage, syncs `?channel=` in the URL when in browser, and notifies listeners.
 *
 * @param rawChannelId - Target channel slug (`8..64` chars of `[A-Za-z0-9_-]`)
 */
export function setLeagueChannelId(rawChannelId: string): { ok: boolean; channelId: string; error?: string } {
  const normalized = rawChannelId.trim().toLowerCase().replace(/\s+/g, '-');
  if (!CHANNEL_ID_PATTERN.test(normalized)) {
    return {
      ok: false,
      channelId: getLeagueChannelId(),
      error: 'Channel slug must be 8 to 64 characters (letters, numbers, hyphens, or underscores).',
    };
  }
  storage()?.setItem(LEAGUE_CHANNEL_KEY, normalized);

  if (typeof window !== 'undefined' && window.location) {
    const url = new URL(window.location.href);
    if (normalized === CHAMPS_LEAGUE_DEFAULT_CHANNEL) {
      url.searchParams.delete(CHANNEL_QUERY_PARAM);
    } else {
      url.searchParams.set(CHANNEL_QUERY_PARAM, normalized);
    }
    window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
    if (typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tablerun:channel-changed', { detail: { channelId: normalized } }));
    }
  }

  return { ok: true, channelId: normalized };
}

/**
 * Returns the channel this device should follow:
 * a `?channel=` from a scanned QR link wins; in #league mode defaults to the shared
 * league room channel so co-captains on separate phones meet automatically; otherwise
 * falls back to the device's own channel.
 */
export function getActiveChannelId(): string {
  if (typeof window !== 'undefined') {
    const fromUrl = new URLSearchParams(window.location.search).get(CHANNEL_QUERY_PARAM);
    if (fromUrl && CHANNEL_ID_PATTERN.test(fromUrl)) return fromUrl;
    if (leagueModeChannelActive || window.location.hash.startsWith('#league')) {
      return getLeagueChannelId();
    }
  } else if (leagueModeChannelActive) {
    return getLeagueChannelId();
  }
  return getOwnChannelId();
}

/**
 * Returns the stored write secret for a channel, or null if this device may only read it.
 * For #league channels returns the shared league secret so co-captains on the same venue
 * channel can write; for the device's OWN channel a secret is created on demand.
 *
 * @param channelId - Channel to look up
 */
export function getChannelSecret(channelId: string): string | null {
  const isLeagueSession =
    leagueModeChannelActive ||
    (typeof window !== 'undefined' && window.location.hash.startsWith('#league'));
  const savedLeagueChannel = storage()?.getItem(LEAGUE_CHANNEL_KEY);
  if (
    channelId === CHAMPS_LEAGUE_DEFAULT_CHANNEL ||
    channelId === savedLeagueChannel ||
    (isLeagueSession && channelId !== getOwnChannelId())
  ) {
    return CHAMPS_LEAGUE_SHARED_SECRET;
  }
  const ls = storage();
  const existing = ls?.getItem(SECRET_KEY_PREFIX + channelId) ?? null;
  if (existing) return existing;
  if (channelId === getOwnChannelId()) {
    const fresh = randomUrlSafe(CHANNEL_SECRET_BYTES);
    ls?.setItem(SECRET_KEY_PREFIX + channelId, fresh);
    return fresh;
  }
  return null;
}

/**
 * Persists a write secret received from a successful PIN claim.
 */
export function setChannelSecret(channelId: string, secret: string): void {
  storage()?.setItem(SECRET_KEY_PREFIX + channelId, secret);
}

/**
 * Builds the public viewer URL for the current channel.
 *
 * @param base - Origin + path, e.g. `https://tablerun.app/`
 * @param hash - View hash without '#', e.g. 'player' or 'display'
 * @param channelId - Optional explicit channel ID or slug (defaults to getOwnChannelId() from localStorage)
 */
export function buildChannelShareUrl(base: string, hash: string, channelId?: string): string {
  const url = new URL(base);
  const targetChannel = channelId || getOwnChannelId();
  url.searchParams.set(CHANNEL_QUERY_PARAM, targetChannel);
  url.hash = hash;
  return url.toString();
}

/**
 * Removes secrets from a tournament before it leaves this device.
 * Adds `creatorLocked: true` so receivers know the tournament IS protected
 * (otherwise "no token" would look like an unprotected legacy tournament).
 *
 * @param tournament - Full local tournament (may contain creatorPin / creatorToken)
 * @returns A copy safe to broadcast to any viewer
 */
export function toPublicTournament(tournament: Tournament | null): Tournament | null {
  if (!tournament) return null;
  // Destructuring with rest drops the two secret fields from the copy.
  const { creatorPin: _pin, creatorToken: _token, ...publicFields } = tournament;
  return { ...publicFields, creatorLocked: true };
}

/** Successful PIN claim result. */
export interface ClaimResult {
  ok: true;
  tournamentId: string | null;
  creatorToken: string;
  channelSecret: string;
}

/** Failed PIN claim result with a user-facing reason. */
export interface ClaimFailure {
  ok: false;
  reason: 'INCORRECT_PIN' | 'LOCKED' | 'NOT_FOUND' | 'NETWORK';
  retryAfterSec?: number;
}

/**
 * Asks the sync server to verify a PIN for the active channel. On success the
 * channel write secret is stored locally so this device can publish edits.
 *
 * @param pin - 4-digit PIN typed by the user
 */
export async function claimChannelWithPin(pin: string): Promise<ClaimResult | ClaimFailure> {
  if (typeof fetch === 'undefined') return { ok: false, reason: 'NETWORK' };
  const channel = getActiveChannelId();
  try {
    const res = await fetch('/api/sync/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, pin: pin.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.creatorToken && body.channelSecret) {
      setChannelSecret(channel, body.channelSecret);
      return {
        ok: true,
        tournamentId: body.tournamentId ?? null,
        creatorToken: body.creatorToken,
        channelSecret: body.channelSecret,
      };
    }
    if (res.status === 429) return { ok: false, reason: 'LOCKED', retryAfterSec: body.retryAfterSec };
    if (res.status === 404) return { ok: false, reason: 'NOT_FOUND' };
    return { ok: false, reason: 'INCORRECT_PIN' };
  } catch {
    return { ok: false, reason: 'NETWORK' };
  }
}
