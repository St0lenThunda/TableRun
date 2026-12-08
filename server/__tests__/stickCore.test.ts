/**
 * @file stickCore.test.ts
 * @description Unit tests for the stick relay: check-in registration, trust-on-first-use,
 * owner control writes, lease auto-renewal and status polling.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createMemoryStorage, sha256Hex, type SyncStorage } from '../syncCore';
import { handleStickCheckin, handleStickControl, handleStickStatus } from '../stickCore';
import { LEASE_DURATION_MS } from '../../src/engine/license/licenseGuard';

const STICK = 'TR-STICK-005';
const KEY = 'stick_secret_key_abcdefghijklmnop';
const ASSIGNMENT = {
  venueSlug: 'champs-billiards',
  venueName: "Champ's Billiards",
  screenName: 'North Overhead TV',
  defaultFeed: 'LEAGUE',
  overscanMode: 'SAFE',
};

/** Builds a check-in body with a valid key hash. */
async function checkinBody(overrides: Record<string, unknown> = {}): Promise<string> {
  return JSON.stringify({
    stickId: STICK,
    keyHash: await sha256Hex(KEY),
    resolution: '1920x1080',
    appVersion: '0.12.0',
    bootCount: 3,
    venueSlug: null,
    ...overrides,
  });
}

const OWNER_SECRET = 'server_owner_secret_1234';

/** Pre-registers a stick as the owner via handleStickControl. */
async function registerStick(storage: SyncStorage, stickId = STICK, key = KEY): Promise<void> {
  const res = await handleStickControl(storage, {
    bearer: key,
    ownerSecret: OWNER_SECRET,
    rawBody: JSON.stringify({ stickId, ownerToken: OWNER_SECRET, control: {} }),
  });
  expect(res.status).toBe(200);
}

describe('Stick relay core', () => {
  let storage: SyncStorage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  describe('check-in', () => {
    it('rejects unregistered sticks (no anonymous TOFU hijacking)', async () => {
      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect(res.status).toBe(403);
    });

    it('accepts check-in for an owner-registered stick and returns its control', async () => {
      await registerStick(storage);
      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect(res.status).toBe(200);
      const control = res.body.control as Record<string, unknown>;
      expect(control.suspended).toBe(false);
      expect(control.assignment).toBeNull();

      const status = await handleStickStatus(storage, {
        items: [{ stickId: STICK, keyHash: await sha256Hex(KEY) }],
      });
      const sticks = status.body.sticks as { report: { resolution: string; bootCount: number } }[];
      expect(sticks).toHaveLength(1);
      expect(sticks[0].report.resolution).toBe('1920x1080');
      expect(sticks[0].report.bootCount).toBe(3);
    });

    it('rejects malformed IDs, bad hashes and bad JSON', async () => {
      expect((await handleStickCheckin(storage, { rawBody: 'nope' })).status).toBe(400);
      expect((await handleStickCheckin(storage, { rawBody: await checkinBody({ stickId: '../x' }) })).status).toBe(400);
      expect((await handleStickCheckin(storage, { rawBody: await checkinBody({ keyHash: 'abc' }) })).status).toBe(400);
    });

    it('refuses a second device claiming the same ID with a different key', async () => {
      await registerStick(storage);
      await handleStickCheckin(storage, { rawBody: await checkinBody() });
      const imposter = await checkinBody({ keyHash: await sha256Hex('different_key_different_key_1') });
      expect((await handleStickCheckin(storage, { rawBody: imposter })).status).toBe(403);
    });
  });

  describe('owner control', () => {
    it('requires a bearer key and the matching key hash', async () => {
      const body = JSON.stringify({ stickId: STICK, control: { suspended: true } });
      expect((await handleStickControl(storage, { bearer: null, rawBody: body })).status).toBe(401);

      await registerStick(storage);
      const wrong = await handleStickControl(storage, { bearer: 'wrong_key_wrong_key_wrong_key', rawBody: body });
      expect(wrong.status).toBe(403);
    });

    it('fails closed (503) when ownerSecret is unset and enforces ownerToken on new sticks', async () => {
      const noSecret = await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { suspended: false } }),
      });
      expect(noSecret.status).toBe(503);

      const denied = await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { suspended: false } }),
        ownerSecret: OWNER_SECRET,
      });
      expect(denied.status).toBe(403);

      const allowed = await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, ownerToken: OWNER_SECRET, control: { suspended: false } }),
        ownerSecret: OWNER_SECRET,
      });
      expect(allowed.status).toBe(200);
    });

    it('suspends and reinstates, and the stick sees it on next check-in', async () => {
      await registerStick(storage);
      await handleStickCheckin(storage, { rawBody: await checkinBody() });

      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { suspended: true } }),
      });
      let res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect((res.body.control as { suspended: boolean }).suspended).toBe(true);

      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { suspended: false } }),
      });
      res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect((res.body.control as { suspended: boolean }).suspended).toBe(false);
    });

    it('lets the owner pre-register an unseen stick and then accepts its check-in', async () => {
      const write = await handleStickControl(storage, {
        bearer: KEY,
        ownerSecret: OWNER_SECRET,
        rawBody: JSON.stringify({ stickId: STICK, ownerToken: OWNER_SECRET, control: { assignment: ASSIGNMENT } }),
      });
      expect(write.status).toBe(200);

      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect(res.status).toBe(200);
      const assignment = (res.body.control as { assignment: { venueSlug: string } }).assignment;
      expect(assignment.venueSlug).toBe('champs-billiards');
    });

    it('validates and can clear assignments', async () => {
      await registerStick(storage);
      const bad = await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { assignment: { ...ASSIGNMENT, venueSlug: 'x' } } }),
      });
      expect(bad.status).toBe(400);

      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { assignment: ASSIGNMENT } }),
      });
      const cleared = await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { assignment: null } }),
      });
      expect((cleared.body.control as { assignment: unknown }).assignment).toBeNull();
    });
  });

  describe('dead-man lease', () => {
    it('auto-renews the lease on check-in while in good standing', async () => {
      await registerStick(storage);
      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { autoRenew: true, leaseExpiresAt: 1 } }),
      });
      const before = Date.now();
      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      const lease = (res.body.control as { leaseExpiresAt: number }).leaseExpiresAt;
      expect(lease).toBeGreaterThanOrEqual(before + LEASE_DURATION_MS);
    });

    it('does not renew when auto-renew is off or the stick is suspended', async () => {
      await registerStick(storage);
      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { autoRenew: false, leaseExpiresAt: 42 } }),
      });
      let res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect((res.body.control as { leaseExpiresAt: number }).leaseExpiresAt).toBe(42);

      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({ stickId: STICK, control: { autoRenew: true, suspended: true } }),
      });
      res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect((res.body.control as { leaseExpiresAt: number }).leaseExpiresAt).toBe(42);
    });
  });

  describe('status polling', () => {
    it('rejects unauthenticated ids enumeration (401) and returns only keyHash-verified sticks', async () => {
      await registerStick(storage);
      await handleStickCheckin(storage, { rawBody: await checkinBody() });

      const unauth = await handleStickStatus(storage, { ids: `${STICK},TR-STICK-999` });
      expect(unauth.status).toBe(401);

      const res = await handleStickStatus(storage, {
        items: [
          { stickId: STICK, keyHash: await sha256Hex(KEY) },
          { stickId: '../bad', keyHash: await sha256Hex(KEY) },
          { stickId: 'TR-STICK-999', keyHash: await sha256Hex(KEY) },
        ],
      });
      expect(res.status).toBe(200);
      expect((res.body.sticks as unknown[]).length).toBe(1);

      const wrongHash = await handleStickStatus(storage, {
        items: [{ stickId: STICK, keyHash: await sha256Hex('wrong_key_wrong_key_wrong_key') }],
      });
      expect(wrongHash.status).toBe(200);
      expect(wrongHash.body.sticks).toEqual([]);
    });
  });

  describe('single-use provisioning & clone detection', () => {
    it('binds first deviceFp and auto-suspends with 403 CLONE_DETECTED on conflicting deviceFp', async () => {
      await registerStick(storage);
      const hash = await sha256Hex(KEY);
      const first = await handleStickCheckin(storage, {
        rawBody: JSON.stringify({
          stickId: STICK,
          keyHash: hash,
          resolution: '1920x1080',
          appVersion: '0.20.0',
          bootCount: 1,
          venueSlug: null,
          deviceFp: 'fp-stick-unit-1',
        }),
      });
      expect(first.status).toBe(200);

      const cloned = await handleStickCheckin(storage, {
        rawBody: JSON.stringify({
          stickId: STICK,
          keyHash: hash,
          resolution: '1920x1080',
          appVersion: '0.20.0',
          bootCount: 1,
          venueSlug: null,
          deviceFp: 'fp-rogue-browser-2',
        }),
      });
      expect(cloned.status).toBe(403);
      expect(cloned.body.code).toBe('CLONE_DETECTED');
      expect((cloned.body.control as { suspended: boolean }).suspended).toBe(true);

      const omittedFp = await handleStickCheckin(storage, {
        rawBody: JSON.stringify({
          stickId: STICK,
          keyHash: hash,
          resolution: '1920x1080',
          appVersion: '0.20.0',
          bootCount: 1,
          venueSlug: null,
        }),
      });
      expect(omittedFp.status).toBe(403);
      expect(omittedFp.body.code).toBe('FINGERPRINT_REQUIRED');

      // Owner can resetProvision and unsuspend for legitimate re-flash
      await handleStickControl(storage, {
        bearer: KEY,
        rawBody: JSON.stringify({
          stickId: STICK,
          control: { suspended: false, resetProvision: true },
        }),
      });
      const reProvisioned = await handleStickCheckin(storage, {
        rawBody: JSON.stringify({
          stickId: STICK,
          keyHash: hash,
          resolution: '1920x1080',
          appVersion: '0.20.0',
          bootCount: 1,
          venueSlug: null,
          deviceFp: 'fp-stick-unit-repaired',
        }),
      });
      expect(reProvisioned.status).toBe(200);
    });
  });
});

