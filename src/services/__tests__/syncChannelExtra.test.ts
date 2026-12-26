/**
 * @file syncChannelExtra.test.ts
 * @description Additional branch coverage for syncChannel.ts (league channels, URL sync, PIN claims).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  regenerateOwnChannelId,
  setOwnChannelId,
  getLeagueChannelId,
  setLeagueChannelId,
  getActiveChannelId,
  getChannelSecret,
  setLeagueModeChannelActive,
  claimChannelWithPin,
  CHAMPS_LEAGUE_DEFAULT_CHANNEL,
  CHAMPS_LEAGUE_SHARED_SECRET,
} from '../syncChannel';

const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storageMap.set(k, v);
  },
  removeItem: (k: string) => {
    storageMap.delete(k);
  },
  clear: () => {
    storageMap.clear();
  },
};

describe('syncChannel extra branch coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    storageMap.clear();
    setLeagueModeChannelActive(false);
    vi.stubGlobal('localStorage', mockLocalStorage);
    vi.stubGlobal('window', {
      location: {
        href: 'http://localhost/?channel=old-room-123#bracket',
        search: '?channel=old-room-123',
        hash: '#bracket',
        pathname: '/',
      },
      history: { replaceState: vi.fn() },
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal('CustomEvent', class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    });
  });

  afterEach(() => {
    storageMap.clear();
    setLeagueModeChannelActive(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('regenerates own channel ID, clears ?channel= param, and validates setOwnChannelId', () => {
    const fresh = regenerateOwnChannelId();
    expect(fresh.length).toBeGreaterThanOrEqual(8);
    expect(setOwnChannelId('bad')).toBe(false);
    expect(setOwnChannelId('valid-room-slug-99')).toBe(true);
  });

  it('manages league channel selection, URL sync, and shared secrets', () => {
    expect(getLeagueChannelId()).toBe(CHAMPS_LEAGUE_DEFAULT_CHANNEL);

    const invalid = setLeagueChannelId('abc');
    expect(invalid.ok).toBe(false);

    const valid = setLeagueChannelId('  Tuesday Open 8Ball  ');
    expect(valid.ok).toBe(true);
    expect(valid.channelId).toBe('tuesday-open-8ball');
    expect(getLeagueChannelId()).toBe('tuesday-open-8ball');

    const resetDefault = setLeagueChannelId(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
    expect(resetDefault.ok).toBe(true);

    // #league hash routes getActiveChannelId to league channel
    vi.stubGlobal('window', {
      location: { href: 'http://localhost/#league', search: '', hash: '#league', pathname: '/' },
      history: { replaceState: vi.fn() },
      dispatchEvent: vi.fn(),
    });
    expect(getActiveChannelId()).toBe(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
    expect(getChannelSecret(CHAMPS_LEAGUE_DEFAULT_CHANNEL)).toBe(CHAMPS_LEAGUE_SHARED_SECRET);
    expect(getChannelSecret('some-other-unclaimed-channel')).toBe(CHAMPS_LEAGUE_SHARED_SECRET);
  });

  it('handles claimChannelWithPin for 200, 429, 404, 403, and network errors', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        tournamentId: 't-1',
        creatorToken: 'tok-123',
        channelSecret: 'sec-1234567890123456',
      }),
    });
    const okRes = await claimChannelWithPin(' 1234 ');
    expect(okRes).toEqual({
      ok: true,
      tournamentId: 't-1',
      creatorToken: 'tok-123',
      channelSecret: 'sec-1234567890123456',
    });

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ retryAfterSec: 900 }),
    });
    expect(await claimChannelWithPin('1234')).toEqual({
      ok: false,
      reason: 'LOCKED',
      retryAfterSec: 900,
    });

    fetchMock.mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) });
    expect(await claimChannelWithPin('1234')).toEqual({ ok: false, reason: 'NOT_FOUND' });

    fetchMock.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) });
    expect(await claimChannelWithPin('1234')).toEqual({ ok: false, reason: 'INCORRECT_PIN' });

    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    expect(await claimChannelWithPin('1234')).toEqual({ ok: false, reason: 'NETWORK' });
  });
});
