/**
 * @file stickService.test.ts
 * @description Unit tests for stickService.ts relay client and sessionStorage token helpers.
 *
 * Mocked Dependencies: global fetch, sessionStorage.
 * Verified Invariants:
 * - Token persistence/clearing in sessionStorage.
 * - Offline-first non-throwing fallback on HTTP errors and network failures.
 * - Stick check-in (including 403 revoked control return), status polling, control push, and 6-digit enroll flow.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getOwnerRelayToken,
  setOwnerRelayToken,
  postStickCheckin,
  fetchStickStatuses,
  pushStickControl,
  requestStickEnrollCode,
  pollStickEnrollCode,
  claimStickEnrollCode,
} from '../stickService';
import type { StickControl, StickIdentity } from '../../types/stick';

const sessionMap = new Map<string, string>();
const mockSessionStorage = {
  getItem: (k: string) => sessionMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    sessionMap.set(k, v);
  },
  removeItem: (k: string) => {
    sessionMap.delete(k);
  },
};

describe('stickService', () => {
  const identity: StickIdentity = {
    stickId: 'TR-STICK-001',
    stickKey: 'secret-key-123456',
    firstSeenAt: 1700000000000,
    bootCount: 1,
  };
  const control: StickControl = {
    suspended: false,
    autoRenew: true,
    leaseExpiresAt: Date.now() + 86_400_000,
    assignment: { venueSlug: 'champs', venueName: "Champ's", screenName: 'Main TV', defaultFeed: 'AUTO', overscanMode: 'AUTO' },
    updatedAt: Date.now(),
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    sessionMap.clear();
    vi.stubGlobal('sessionStorage', mockSessionStorage);
  });

  it('reads, sets, and clears the owner relay token in sessionStorage', () => {
    expect(getOwnerRelayToken()).toBe('');
    setOwnerRelayToken('  owner-secret-999  ');
    expect(getOwnerRelayToken()).toBe('owner-secret-999');
    setOwnerRelayToken('   ');
    expect(getOwnerRelayToken()).toBe('');
  });

  it('handles postStickCheckin for 200, 403 with control, non-ok, and offline', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ control }),
    });
    const okRes = await postStickCheckin(identity, { appVersion: '0.28.0', bootCount: 1, resolution: '1920x1080', venueSlug: 'champs' });
    expect(okRes).toEqual(control);

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ control: { ...control, suspended: true } }),
    });
    const suspendedRes = await postStickCheckin(identity, { appVersion: '0.28.0', bootCount: 2, resolution: '1920x1080', venueSlug: 'champs' });
    expect(suspendedRes?.suspended).toBe(true);

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    expect(await postStickCheckin(identity, { appVersion: '0.28.0', bootCount: 3, resolution: '1920x1080', venueSlug: 'champs' })).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect(await postStickCheckin(identity, { appVersion: '0.28.0', bootCount: 4, resolution: '1920x1080', venueSlug: 'champs' })).toBeNull();
  });

  it('handles fetchStickStatuses for empty list, 200, non-ok, and offline', async () => {
    expect(await fetchStickStatuses([])).toEqual([]);

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ sticks: [{ stickId: 'TR-STICK-001', online: true }] }),
    });
    const list = await fetchStickStatuses([identity]);
    expect(list).toHaveLength(1);

    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await fetchStickStatuses([identity])).toEqual([]);

    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect(await fetchStickStatuses([identity])).toEqual([]);
  });

  it('handles pushStickControl with ownerToken and resetProvision', async () => {
    setOwnerRelayToken('owner-tok');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce({ ok: true });
    expect(await pushStickControl('TR-STICK-001', 'secret', control, { resetProvision: true })).toBe(true);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.ownerToken).toBe('owner-tok');
    expect(body.control.resetProvision).toBe(true);

    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect(await pushStickControl('TR-STICK-001', 'secret', control)).toBe(false);
  });

  it('handles requestStickEnrollCode, pollStickEnrollCode, and claimStickEnrollCode', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    // requestStickEnrollCode
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ code: '123456' }) });
    const req = await requestStickEnrollCode();
    expect(req?.code).toBe('123456');

    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await requestStickEnrollCode()).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect(await requestStickEnrollCode()).toBeNull();

    // pollStickEnrollCode
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'PAIRED', stickProvision: identity }),
    });
    expect((await pollStickEnrollCode('123456')).status).toBe('PAIRED');

    fetchMock.mockResolvedValueOnce({ ok: false });
    expect((await pollStickEnrollCode('123456')).status).toBe('PENDING');
    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect((await pollStickEnrollCode('123456')).status).toBe('PENDING');

    // claimStickEnrollCode
    expect((await claimStickEnrollCode('12', 'TR-STICK-001', 'k')).ok).toBe(false);

    setOwnerRelayToken('owner-tok');
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });
    expect((await claimStickEnrollCode('123-456', 'TR-STICK-001', 'k')).ok).toBe(true);

    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Expired' }) });
    expect(await claimStickEnrollCode('123456', 'TR-STICK-001', 'k')).toEqual({ ok: false, error: 'Expired' });

    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect((await claimStickEnrollCode('123456', 'TR-STICK-001', 'k')).ok).toBe(false);
  });
});
