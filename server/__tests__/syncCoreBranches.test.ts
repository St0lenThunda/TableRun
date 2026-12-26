/**
 * @file syncCoreBranches.test.ts
 * @description Branch coverage tests for server/syncCore.ts input validation, non-atomic fallback storage, and error paths.
 */

import { describe, it, expect } from 'vitest';
import {
  handleGetState,
  handlePublish,
  handleClaim,
  handleGetLeagueHistory,
  handleRollbackLeagueHistory,
  type SyncStorage,
} from '../syncCore';

function createBasicStorage(): SyncStorage {
  const map = new Map<string, unknown>();
  return {
    async get(key: string) {
      return map.has(key) ? JSON.parse(JSON.stringify(map.get(key))) : null;
    },
    async set(key: string, value: unknown) {
      map.set(key, JSON.parse(JSON.stringify(value)));
    },
    async delete(key: string) {
      map.delete(key);
    },
  };
}

describe('syncCore.ts extra branch coverage', () => {
  it('validates inputs and error paths for handleGetState, handlePublish, handleClaim, history, and rollback', async () => {
    const storage = createBasicStorage();

    // handleGetState invalid channel
    expect((await handleGetState(storage, { channel: 'bad', since: null })).status).toBe(400);

    // handlePublish validation errors
    expect((await handlePublish(storage, { bearer: 'secret-16-chars-ok', rawBody: '{bad' })).status).toBe(400);
    expect(
      (
        await handlePublish(storage, {
          bearer: 'secret-16-chars-ok',
          rawBody: JSON.stringify({ channel: 'bad', type: 'STATE_UPDATE' }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handlePublish(storage, {
          bearer: 'secret-16-chars-ok',
          rawBody: JSON.stringify({ channel: 'valid-channel-1', type: 'UNKNOWN_TYPE' }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handlePublish(storage, {
          bearer: 'short',
          rawBody: JSON.stringify({ channel: 'valid-channel-1', type: 'STATE_UPDATE' }),
        })
      ).status,
    ).toBe(401);

    // Non-atomic storage (no .update) league publish + rate limit + history + rollback 404
    const leagueRes = await handlePublish(storage, {
      bearer: 'league-secret-16ch',
      clientKey: '203.0.113.77',
      rawBody: JSON.stringify({
        type: 'STATE_UPDATE',
        channel: 'champs-billiards-8ball',
        timestamp: '2026-12-01T20:00:00.000Z',
        data: { champsSheet: { id: 's1', fixtureId: 'W1-T1' } },
      }),
    });
    expect(leagueRes.status).toBe(200);

    // Second league publish merges via non-atomic fallback
    const leagueRes2 = await handlePublish(storage, {
      bearer: 'league-secret-16ch',
      clientKey: '203.0.113.77',
      rawBody: JSON.stringify({
        type: 'STATE_UPDATE',
        channel: 'champs-billiards-8ball',
        timestamp: '2026-12-01T20:01:00.000Z',
        data: { liveChampsSheets: [{ id: 's2', fixtureId: 'W1-T2' }] },
      }),
    });
    expect(leagueRes2.status).toBe(200);

    // handleGetLeagueHistory & handleRollbackLeagueHistory error branches
    expect((await handleGetLeagueHistory(storage, { channel: 'bad' })).status).toBe(400);
    expect((await handleRollbackLeagueHistory(storage, { bearer: 'short', rawBody: '{}' })).status).toBe(401);
    expect((await handleRollbackLeagueHistory(storage, { bearer: 'league-secret-16ch', rawBody: '{bad' })).status).toBe(400);
    expect(
      (
        await handleRollbackLeagueHistory(storage, {
          bearer: 'league-secret-16ch',
          rawBody: JSON.stringify({ channel: 'bad', revisionId: '' }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handleRollbackLeagueHistory(storage, {
          bearer: 'league-secret-16ch',
          rawBody: JSON.stringify({ channel: 'champs-billiards-8ball', revisionId: 'rev-missing' }),
        })
      ).status,
    ).toBe(404);

    // handleClaim error branches
    expect((await handleClaim(storage, { rawBody: '{bad' })).status).toBe(400);
    expect((await handleClaim(storage, { rawBody: JSON.stringify({ channel: 'bad', pin: '' }) })).status).toBe(400);
  });
});
