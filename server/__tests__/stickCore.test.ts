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

describe('Stick relay core', () => {
  let storage: SyncStorage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  describe('check-in', () => {
    it('registers a new stick with an unassigned default control', async () => {
      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect(res.status).toBe(200);
      const control = res.body.control as Record<string, unknown>;
      expect(control.suspended).toBe(false);
      expect(control.assignment).toBeNull();

      const status = await handleStickStatus(storage, { ids: STICK });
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
      await handleStickCheckin(storage, { rawBody: await checkinBody() });
      const imposter = await checkinBody({ keyHash: await sha256Hex('different_key_different_key_1') });
      expect((await handleStickCheckin(storage, { rawBody: imposter })).status).toBe(403);
    });
  });

  describe('owner control', () => {
    it('requires a bearer key and the matching key hash', async () => {
      const body = JSON.stringify({ stickId: STICK, control: { suspended: true } });
      expect((await handleStickControl(storage, { bearer: null, rawBody: body })).status).toBe(401);

      await handleStickCheckin(storage, { rawBody: await checkinBody() });
      const wrong = await handleStickControl(storage, { bearer: 'wrong_key_wrong_key_wrong_key', rawBody: body });
      expect(wrong.status).toBe(403);
    });

    it('suspends and reinstates, and the stick sees it on next check-in', async () => {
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
        rawBody: JSON.stringify({ stickId: STICK, control: { assignment: ASSIGNMENT } }),
      });
      expect(write.status).toBe(200);

      const res = await handleStickCheckin(storage, { rawBody: await checkinBody() });
      expect(res.status).toBe(200);
      const assignment = (res.body.control as { assignment: { venueSlug: string } }).assignment;
      expect(assignment.venueSlug).toBe('champs-billiards');
    });

    it('validates and can clear assignments', async () => {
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
    it('ignores invalid and unknown IDs and returns known ones', async () => {
      await handleStickCheckin(storage, { rawBody: await checkinBody() });
      const res = await handleStickStatus(storage, { ids: `${STICK},../bad,TR-STICK-999` });
      expect((res.body.sticks as unknown[]).length).toBe(1);
      expect((await handleStickStatus(storage, { ids: null })).body.sticks).toEqual([]);
    });
  });

  describe('single-use provisioning & clone detection', () => {
    it('binds first deviceFp and auto-suspends with 403 CLONE_DETECTED on conflicting deviceFp', async () => {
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

