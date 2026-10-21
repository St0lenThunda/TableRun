/**
 * @file syncCore.test.ts
 * @description Unit tests for the platform-agnostic sync core.
 * Verifies channel isolation, write authorization, credential stripping,
 * server-side PIN claims, and brute-force lockout protections.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createMemoryStorage,
  handleClaim,
  handleGetState,
  handlePublish,
  timingSafeEqual,
  sha256Hex,
  parseBearer,
  MAX_FAILED_CLAIMS,
  CLAIM_LOCKOUT_MS,
  type SyncStorage,
} from '../syncCore';

describe('Sync Core Security & Isolation', () => {
  let storage: SyncStorage;
  const channelA = 'venue_channel_alpha_1';
  const channelB = 'venue_channel_bravo_2';
  const secretA = 'write_secret_token_alpha_32chars_long';
  const secretB = 'write_secret_token_bravo_32chars_long';

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  describe('Utility Functions', () => {
    it('timingSafeEqual correctly compares equal and non-equal strings', () => {
      expect(timingSafeEqual('secret123', 'secret123')).toBe(true);
      expect(timingSafeEqual('secret123', 'secret124')).toBe(false);
      expect(timingSafeEqual('short', 'longer_string')).toBe(false);
    });

    it('sha256Hex produces consistent lowercase hex digests', async () => {
      const hash1 = await sha256Hex('test_input');
      const hash2 = await sha256Hex('test_input');
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    });

    it('parseBearer extracts token from authorization header', () => {
      expect(parseBearer('Bearer my-token-123')).toBe('my-token-123');
      expect(parseBearer('bearer my-token-123')).toBe('my-token-123');
      expect(parseBearer('Basic dXNlcjpwYXNz')).toBeNull();
      expect(parseBearer(null)).toBeNull();
    });
  });

  describe('Channel Isolation & Write Authentication (S1)', () => {
    it('isolates state snapshots per channel', async () => {
      // Channel A publishes tournament A
      const resA = await handlePublish(storage, {
        bearer: secretA,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          timestamp: '2026-10-21T10:00:00Z',
          data: { tournament: { id: 'tourney-A', name: 'Alpha Cup' } },
        }),
      });
      expect(resA.status).toBe(200);

      // Channel B publishes tournament B
      const resB = await handlePublish(storage, {
        bearer: secretB,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelB,
          timestamp: '2026-10-21T10:05:00Z',
          data: { tournament: { id: 'tourney-B', name: 'Bravo Cup' } },
        }),
      });
      expect(resB.status).toBe(200);

      // Reading Channel A returns Alpha Cup, not Bravo Cup
      const readA = await handleGetState(storage, { channel: channelA, since: null });
      expect((readA.body as any).snapshot.data.tournament.name).toBe('Alpha Cup');

      // Reading Channel B returns Bravo Cup
      const readB = await handleGetState(storage, { channel: channelB, since: null });
      expect((readB.body as any).snapshot.data.tournament.name).toBe('Bravo Cup');
    });

    it('enforces write secret authentication on subsequent publishes', async () => {
      // First publish registers secretA
      await handlePublish(storage, {
        bearer: secretA,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          timestamp: '2026-10-21T10:00:00Z',
          data: {},
        }),
      });

      // Second publish with WRONG secret is rejected with 403
      const unauthorizedRes = await handlePublish(storage, {
        bearer: 'attacker_wrong_secret_token_here',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          timestamp: '2026-10-21T10:01:00Z',
          data: { hijacked: true },
        }),
      });
      expect(unauthorizedRes.status).toBe(403);
      expect((unauthorizedRes.body as any).error).toBe('Not authorized to publish to this channel');

      // Second publish with CORRECT secret succeeds
      const authorizedRes = await handlePublish(storage, {
        bearer: secretA,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          timestamp: '2026-10-21T10:02:00Z',
          data: { updated: true },
        }),
      });
      expect(authorizedRes.status).toBe(200);
    });

    it('rejects unauthenticated publish attempts missing write bearer', async () => {
      const res = await handlePublish(storage, {
        bearer: null,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          timestamp: '2026-10-21T10:00:00Z',
          data: {},
        }),
      });
      expect(res.status).toBe(401);
    });
  });

  describe('Credential Stripping & Security Protection (S2)', () => {
    it('severs creator credentials from public snapshot while saving private auth record', async () => {
      await handlePublish(storage, {
        bearer: secretA,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          tournamentId: 't-123',
          timestamp: '2026-10-21T10:00:00Z',
          data: { tournament: { id: 't-123', name: 'Open' } },
          auth: {
            creatorPin: '4321',
            creatorToken: 'creator-secret-token-xyz',
          },
        }),
      });

      // Public GET state should NOT contain the auth object
      const publicState = await handleGetState(storage, { channel: channelA, since: null });
      const snapshot = (publicState.body as any).snapshot;
      expect(snapshot.auth).toBeUndefined();
      expect(snapshot.creatorPin).toBeUndefined();
      expect(snapshot.creatorToken).toBeUndefined();
    });
  });

  describe('Server-Side PIN Claims & Brute-Force Lockout', () => {
    beforeEach(async () => {
      // Set up a channel with a known tournament and PIN '9876'
      await handlePublish(storage, {
        bearer: secretA,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: channelA,
          tournamentId: 'tourney-lockout-test',
          timestamp: '2026-10-21T10:00:00Z',
          data: { tournament: { id: 'tourney-lockout-test', name: 'Lockout Test' } },
          auth: {
            creatorPin: '9876',
            creatorToken: 'creator-token-for-secondary-device',
          },
        }),
      });
    });

    it('successfully claims creator token and channel secret with correct PIN', async () => {
      const claimRes = await handleClaim(storage, {
        rawBody: JSON.stringify({
          channel: channelA,
          pin: '9876',
        }),
      });

      expect(claimRes.status).toBe(200);
      const body = claimRes.body as any;
      expect(body.ok).toBe(true);
      expect(body.creatorToken).toBe('creator-token-for-secondary-device');
      expect(body.channelSecret).toBe(secretA);
      expect(body.tournamentId).toBe('tourney-lockout-test');
    });

    it('rejects incorrect PIN with 403', async () => {
      const claimRes = await handleClaim(storage, {
        rawBody: JSON.stringify({
          channel: channelA,
          pin: '0000',
        }),
      });

      expect(claimRes.status).toBe(403);
      expect((claimRes.body as any).error).toBe('Incorrect PIN');
    });

    it('triggers a 429 lockout after 5 consecutive incorrect attempts', async () => {
      const fixedNow = 1_700_000_000_000;

      // Make MAX_FAILED_CLAIMS wrong guesses
      for (let i = 0; i < MAX_FAILED_CLAIMS; i++) {
        const attempt = await handleClaim(storage, {
          rawBody: JSON.stringify({ channel: channelA, pin: `000${i}` }),
          now: fixedNow,
        });
        expect(attempt.status).toBe(403);
      }

      // Next attempt (even with CORRECT PIN) is blocked with 429
      const lockedAttempt = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: channelA, pin: '9876' }),
        now: fixedNow + 1000,
      });

      expect(lockedAttempt.status).toBe(429);
      expect((lockedAttempt.body as any).error).toContain('Too many attempts');
      expect((lockedAttempt.body as any).retryAfterSec).toBeGreaterThan(0);

      // Once the lockout duration expires, correct PIN succeeds again
      const afterLockout = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: channelA, pin: '9876' }),
        now: fixedNow + CLAIM_LOCKOUT_MS + 1000,
      });

      expect(afterLockout.status).toBe(200);
      expect((afterLockout.body as any).ok).toBe(true);
    });
  });
});
