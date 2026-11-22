/**
 * @file licenseGuard.test.ts
 * @description Unit tests for the offline stick license engine: code derivation,
 * lease evaluation, lock/unlock transitions and serial minting.
 */

import { describe, it, expect } from 'vitest';
import {
  LEASE_DURATION_MS,
  billingPeriod,
  previousBillingPeriod,
  deriveStickCode,
  computeOwnerCodes,
  verifyStickCode,
  evaluateLicense,
  applyCodePurpose,
  applyRemoteControl,
  mergeLease,
  renewLease,
  nextStickSerials,
  formatStickCode,
  normalizeCode,
  buildStickProvisionUrl,
  buildStickClaimUrl,
  parseStickProvisionParams,
  sha256BytesFallback,
  hmacSha256Fallback,
  parseClaimParam,
  hashStickKey,
  getStickPresence,
  isChampsSanctuaryVenue,
  evaluateVenueLeagueEntitlement,
} from '../licenseGuard';

const KEY = 'unit-test-stick-key-0123456789';
const NOW = Date.UTC(2026, 9, 30, 12, 0, 0); // 30 Oct 2026 (UTC)

describe('billing periods', () => {
  it('formats the UTC month', () => {
    expect(billingPeriod(NOW)).toBe('2026-10');
  });

  it('rolls January back into December of the previous year', () => {
    expect(previousBillingPeriod(Date.UTC(2027, 0, 15))).toBe('2026-12');
  });
});

describe('code derivation', () => {
  it('is deterministic, 6 digits and purpose-specific', async () => {
    const a = await deriveStickCode(KEY, 'KILL', '2026-10');
    const b = await deriveStickCode(KEY, 'KILL', '2026-10');
    const unlock = await deriveStickCode(KEY, 'UNLOCK', '2026-10');
    expect(a).toBe(b);
    expect(a).toMatch(/^\d{6}$/);
    expect(a).not.toBe(unlock);
  });

  it('changes with the stick key and the period', async () => {
    const base = await deriveStickCode(KEY, 'RENEW', '2026-10');
    expect(await deriveStickCode(`${KEY}-other`, 'RENEW', '2026-10')).not.toBe(base);
    expect(await deriveStickCode(KEY, 'RENEW', '2026-11')).not.toBe(base);
  });

  it('formats and normalises codes', () => {
    expect(formatStickCode('123456')).toBe('123-456');
    expect(normalizeCode('123 - 456')).toBe('123456');
  });
});

describe('verifyStickCode', () => {
  it('recognises each owner code by purpose', async () => {
    const codes = await computeOwnerCodes(KEY, NOW);
    expect(await verifyStickCode(KEY, codes.KILL, NOW)).toBe('KILL');
    expect(await verifyStickCode(KEY, formatStickCode(codes.UNLOCK), NOW)).toBe('UNLOCK');
    expect(await verifyStickCode(KEY, codes.RENEW, NOW)).toBe('RENEW');
  });

  it('accepts last month\'s code right after the month boundary', async () => {
    const lastMonth = await computeOwnerCodes(KEY, Date.UTC(2026, 8, 30));
    const firstOfNext = Date.UTC(2026, 9, 1, 0, 5);
    expect(await verifyStickCode(KEY, lastMonth.UNLOCK, firstOfNext)).toBe('UNLOCK');
  });

  it('rejects wrong-length, wrong-key and stale (2+ months) codes', async () => {
    const codes = await computeOwnerCodes(KEY, NOW);
    expect(await verifyStickCode(KEY, '12345', NOW)).toBeNull();
    expect(await verifyStickCode('another-key-another-key-1', codes.KILL, NOW)).toBeNull();
    const twoMonthsLater = Date.UTC(2026, 11, 20);
    expect(await verifyStickCode(KEY, codes.UNLOCK, twoMonthsLater)).toBeNull();
  });
});

describe('lease evaluation', () => {
  it('treats a null lease as lifetime (always ACTIVE)', () => {
    const result = evaluateLicense({ lockedReason: null, leaseExpiresAt: null }, NOW);
    expect(result.status).toBe('ACTIVE');
    expect(result.daysRemaining).toBeNull();
  });

  it('is ACTIVE with a fresh lease and EXPIRING inside the warning window', () => {
    const fresh = evaluateLicense({ lockedReason: null, leaseExpiresAt: renewLease(NOW) }, NOW);
    expect(fresh.status).toBe('ACTIVE');
    expect(fresh.daysRemaining).toBe(35);

    const soon = evaluateLicense({ lockedReason: null, leaseExpiresAt: NOW + 3.5 * 86_400_000 }, NOW);
    expect(soon.status).toBe('EXPIRING');
    expect(soon.daysRemaining).toBe(3);
  });

  it('locks once the lease has elapsed', () => {
    const result = evaluateLicense({ lockedReason: null, leaseExpiresAt: NOW - 1 }, NOW);
    expect(result.status).toBe('LOCKED');
    expect(result.reason).toBe('LEASE_EXPIRED');
  });

  it('lets a hard lock win over a healthy lease', () => {
    const result = evaluateLicense({ lockedReason: 'REMOTE_SUSPEND', leaseExpiresAt: NOW + LEASE_DURATION_MS }, NOW);
    expect(result.status).toBe('LOCKED');
    expect(result.reason).toBe('REMOTE_SUSPEND');
  });
});

describe('state transitions', () => {
  const base = { lockedReason: null, leaseExpiresAt: NOW + 1000 } as const;

  it('KILL locks, UNLOCK clears but keeps the lease, RENEW clears and extends', () => {
    const killed = applyCodePurpose({ ...base }, 'KILL', NOW);
    expect(killed.lockedReason).toBe('KILL_CODE');

    const unlocked = applyCodePurpose(killed, 'UNLOCK', NOW);
    expect(unlocked.lockedReason).toBeNull();
    expect(unlocked.leaseExpiresAt).toBe(base.leaseExpiresAt);

    const renewed = applyCodePurpose(killed, 'RENEW', NOW);
    expect(renewed).toEqual({ lockedReason: null, leaseExpiresAt: NOW + LEASE_DURATION_MS });
  });

  it('remote control sets and clears only REMOTE locks', () => {
    const suspended = applyRemoteControl({ ...base }, { suspended: true, leaseExpiresAt: base.leaseExpiresAt + 5 });
    expect(suspended.lockedReason).toBe('REMOTE_SUSPEND');
    expect(suspended.leaseExpiresAt).toBe(base.leaseExpiresAt + 5);

    const reinstated = applyRemoteControl(suspended, { suspended: false, leaseExpiresAt: null });
    expect(reinstated.lockedReason).toBeNull();

    // A kill-code lock survives a "not suspended" relay answer.
    const killLock = applyRemoteControl({ lockedReason: 'KILL_CODE', leaseExpiresAt: null }, {
      suspended: false,
      leaseExpiresAt: null,
    });
    expect(killLock.lockedReason).toBe('KILL_CODE');
  });

  it('mergeLease keeps a later offline renewal but adopts lifetime and first leases', () => {
    expect(mergeLease(1000, 500)).toBe(1000); // offline renewal beats stale relay date
    expect(mergeLease(500, 1000)).toBe(1000); // relay auto-renewal extends
    expect(mergeLease(500, null)).toBeNull(); // relay says lifetime
    expect(mergeLease(null, 800)).toBe(800); // first lease arrives
  });
});

describe('serial minting & URLs', () => {
  it('continues after the highest existing serial, ignoring gaps and foreign tags', () => {
    expect(nextStickSerials(['TR-STICK-001', 'TR-STICK-007', 'OTHER-12'], 3)).toEqual([
      'TR-STICK-008',
      'TR-STICK-009',
      'TR-STICK-010',
    ]);
    expect(nextStickSerials([], 1)).toEqual(['TR-STICK-001']);
    expect(nextStickSerials([], 0)).toEqual([]);
  });

  it('round-trips provisioning and claim URLs', () => {
    const url = buildStickProvisionUrl('https://tablerun.example', 'TR-STICK-005', 'abcdefghijklmnop12');
    const parsed = parseStickProvisionParams(new URL(url).search);
    expect(parsed).toEqual({ stickId: 'TR-STICK-005', stickKey: 'abcdefghijklmnop12' });
    expect(new URL(url).hash).toBe('#display');

    const claim = buildStickClaimUrl('https://tablerun.example', 'TR-STICK-005');
    expect(parseClaimParam(new URL(claim).search)).toBe('TR-STICK-005');
    expect(new URL(claim).hash).toBe('#owner');
  });

  it('rejects malformed provisioning params', () => {
    expect(parseStickProvisionParams('?stick=../x&k=abcdefghijklmnop12')).toBeNull();
    expect(parseStickProvisionParams('?stick=TR-STICK-005&k=short')).toBeNull();
    expect(parseStickProvisionParams('')).toBeNull();
    expect(parseClaimParam('?claim=a/b')).toBeNull();
  });

  it('hashes keys to 64 hex chars', async () => {
    expect(await hashStickKey(KEY)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('getStickPresence', () => {
  it('classifies heartbeats by age', () => {
    expect(getStickPresence(undefined, NOW)).toBe('NEVER');
    expect(getStickPresence(NOW - 30_000, NOW)).toBe('ONLINE');
    expect(getStickPresence(NOW - 5 * 60_000, NOW)).toBe('RECENT');
    expect(getStickPresence(NOW - 3_600_000, NOW)).toBe('OFFLINE');
  });
});

describe('Venue League Entitlement & Champ\'s North Sanctuary Exemption', () => {
  it('recognizes Champ\'s North sanctuary slugs and venue ID', () => {
    expect(isChampsSanctuaryVenue('champs-billiards')).toBe(true);
    expect(isChampsSanctuaryVenue('CHAMPS-NORTH')).toBe(true);
    expect(isChampsSanctuaryVenue({ id: 'venue-champs-billiards', slug: 'custom' })).toBe(true);
    expect(isChampsSanctuaryVenue('southside-billiards')).toBe(false);
  });

  it('permanently exempts Champ\'s North regardless of leagueEnabled or billing state', () => {
    expect(
      evaluateVenueLeagueEntitlement({
        activeVenue: {
          id: 'venue-champs-billiards',
          slug: 'champs-billiards',
          leagueEnabled: false,
          subscriptionStatus: 'PAST_DUE',
        },
      })
    ).toBe(true);
  });

  it('denies League access to non-paying venues and grants it when leagueEnabled is true and active', () => {
    const tourneyOnlyVenue = {
      id: 'venue-southside',
      slug: 'southside-billiards',
      leagueEnabled: false,
      subscriptionStatus: 'ACTIVE',
    };
    expect(evaluateVenueLeagueEntitlement({ activeVenue: tourneyOnlyVenue })).toBe(false);

    const paidLeagueVenue = {
      ...tourneyOnlyVenue,
      leagueEnabled: true,
    };
    expect(evaluateVenueLeagueEntitlement({ activeVenue: paidLeagueVenue })).toBe(true);

    // Past due suspends league access for non-sanctuary venues
    expect(
      evaluateVenueLeagueEntitlement({
        activeVenue: { ...paidLeagueVenue, subscriptionStatus: 'PAST_DUE' },
      })
    ).toBe(false);
  });

  it('evaluates explicit channelSlug overrides against known venues and Champ\'s North', () => {
    const champs = { id: 'venue-champs-billiards', slug: 'champs-billiards', leagueEnabled: true };
    const southside = { id: 'venue-southside', slug: 'southside-billiards', leagueEnabled: false };

    // Random public tournament channel is denied even if activeVenue in local memory is Champ's
    expect(
      evaluateVenueLeagueEntitlement({
        activeVenue: champs,
        allVenues: [champs, southside],
        channelSlug: 'eight-ball-42',
      })
    ).toBe(false);

    // Champ's North channel slug is always allowed
    expect(
      evaluateVenueLeagueEntitlement({
        activeVenue: southside,
        allVenues: [champs, southside],
        channelSlug: 'champs-billiards',
      })
    ).toBe(true);
  });
});

describe('Pure-JS SHA-256 & HMAC-SHA256 Fallback (Non-HTTPS LAN Origins)', () => {
  it('matches WebCrypto hashStickKey and deriveStickCode byte-for-byte', async () => {
    const key = 'secret-stick-key-002-testing';
    const webHash = await hashStickKey(key);
    const fbHash = Array.from(sha256BytesFallback(new TextEncoder().encode(key)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    expect(fbHash).toBe(webHash);

    const webCode = await deriveStickCode(key, 'RENEW', '2026-11');
    const mac = hmacSha256Fallback(
      new TextEncoder().encode(key),
      new TextEncoder().encode('RENEW|2026-11')
    );
    const fbCode = String(new DataView(mac.buffer, mac.byteOffset, mac.byteLength).getUint32(0) % 1_000_000).padStart(6, '0');
    expect(fbCode).toBe(webCode);
  });
});

