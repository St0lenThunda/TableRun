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
  handlePairRequest,
  handlePairStatus,
  handlePairClaim,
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

  describe('TV Screen Rendezvous Pairing', () => {
    it('generates a 6-digit numeric pairing code with expiration', async () => {
      const res = await handlePairRequest(storage);
      expect(res.status).toBe(200);
      const body = res.body as { code: string; expiresAt: number };
      expect(body.code).toMatch(/^\d{6}$/);
      expect(body.expiresAt).toBeGreaterThan(Date.now());
    });

    it('returns PENDING status when code is requested but not yet paired', async () => {
      const reqRes = await handlePairRequest(storage);
      const code = (reqRes.body as { code: string }).code;

      const statusRes = await handlePairStatus(storage, { code });
      expect(statusRes.status).toBe(200);
      expect((statusRes.body as any).status).toBe('PENDING');
      expect((statusRes.body as any).channel).toBeNull();
    });

    it('allows director phone to claim a 6-digit code and pair the TV to a channel', async () => {
      const reqRes = await handlePairRequest(storage);
      const code = (reqRes.body as { code: string }).code;

      // Director submits pairing claim
      const claimRes = await handlePairClaim(storage, {
        rawBody: JSON.stringify({ code, channel: 'chalk-break-run-42' }),
      });
      expect(claimRes.status).toBe(200);
      expect((claimRes.body as any).ok).toBe(true);
      expect((claimRes.body as any).channel).toBe('chalk-break-run-42');

      // TV checks status again and receives PAIRED state + channel
      const statusRes = await handlePairStatus(storage, { code });
      expect(statusRes.status).toBe(200);
      expect((statusRes.body as any).status).toBe('PAIRED');
      expect((statusRes.body as any).channel).toBe('chalk-break-run-42');
    });

    it('returns 400 when claiming with invalid code or invalid channel pattern', async () => {
      const res1 = await handlePairClaim(storage, {
        rawBody: JSON.stringify({ code: 'abc', channel: 'valid-channel-name' }),
      });
      expect(res1.status).toBe(400);

      const res2 = await handlePairClaim(storage, {
        rawBody: JSON.stringify({ code: '123456', channel: 'bad/channel!' }),
      });
      expect(res2.status).toBe(400);
    });

    it('returns 404 when claiming a non-existent code', async () => {
      const res = await handlePairClaim(storage, {
        rawBody: JSON.stringify({ code: '999999', channel: 'my-channel-slug' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('League Night Co-Captain Multi-Phone Merge (Moto 26 + Samsung S25)', () => {
    it('allows two different phones with separate secrets to co-publish and merge Home/Away captains & lineups on champs-billiards-8ball', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const motoSecret = 'moto26_device_secret_token_32chars';
      const s25Secret = 'samsung_s25_secret_token_32chars';

      // Moto 26 (Home Captain) claims Paul and edits Home Lineup
      const motoRes = await handlePublish(storage, {
        bearer: motoSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-11-16T20:00:00.000Z',
          data: {
            tournament: null,
            matches: [],
            players: [],
            tables: [],
            champsSheet: {
              id: 'sheet-W11-T1',
              fixtureId: 'W11-T1',
              homeCaptain: { team: 'home', name: 'Paul', isConnected: true },
              awayCaptain: null,
              homeTeam: { name: 'Newby', players: [{ name: 'Dan' }, { name: 'Paul' }, { name: 'Mike S.' }] },
              awayTeam: { name: 'Alpha Cues', players: [{ name: 'Louis' }, { name: 'Kyle' }, { name: 'Tony' }] },
              homeSideUpdatedAt: 1000,
              updatedAt: 1000,
              revision: 2,
            },
          },
        }),
      });
      expect(motoRes.status).toBe(200);

      // Samsung S25 (Away Captain) claims Tony and swaps Away Lineup without yet seeing Home Captain
      const s25Res = await handlePublish(storage, {
        bearer: s25Secret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-11-16T20:00:05.000Z',
          data: {
            tournament: null,
            matches: [],
            players: [],
            tables: [],
            champsSheet: {
              id: 'sheet-W11-T1',
              fixtureId: 'W11-T1',
              homeCaptain: null,
              awayCaptain: { team: 'away', name: 'Tony', isConnected: true },
              homeTeam: { name: 'Newby', players: [{ name: 'Paul' }, { name: 'Mike S.' }, { name: 'Dan' }] },
              awayTeam: { name: 'Alpha Cues', players: [{ name: 'Tony' }, { name: 'Logan' }, { name: 'Kyle' }] },
              awaySideUpdatedAt: 2000,
              updatedAt: 2000,
              revision: 1,
            },
          },
        }),
      });
      expect(s25Res.status).toBe(200);

      // Server snapshot preserves BOTH captains and BOTH phones' customized lineups!
      const stateRes = await handleGetState(storage, { channel: leagueChannel, since: null });
      const mergedSheet = (stateRes.body as any).snapshot.data.champsSheet;
      expect(mergedSheet.homeCaptain?.name).toBe('Paul');
      expect(mergedSheet.awayCaptain?.name).toBe('Tony');
      expect(mergedSheet.homeTeam.players.map((p: any) => p.name)).toEqual(['Dan', 'Paul', 'Mike S.']);
      expect(mergedSheet.awayTeam.players.map((p: any) => p.name)).toEqual(['Tony', 'Logan', 'Kyle']);
    });
  });

  describe('Label-Free 6-Digit Stick Enrollment', () => {
    it('delivers stickProvision credentials once via pair-claim and burns the session on read', async () => {
      const reqRes = await handlePairRequest(storage);
      expect(reqRes.status).toBe(200);
      const code = (reqRes.body as { code: string }).code;

      const claimRes = await handlePairClaim(storage, {
        rawBody: JSON.stringify({
          code,
          stickProvision: { stickId: 'TR-STICK-007', stickKey: 'secret-key-007' },
        }),
      });
      expect(claimRes.status).toBe(200);

      const firstPoll = await handlePairStatus(storage, { code });
      expect(firstPoll.status).toBe(200);
      expect((firstPoll.body as any).status).toBe('PAIRED');
      expect((firstPoll.body as any).stickProvision).toEqual({
        stickId: 'TR-STICK-007',
        stickKey: 'secret-key-007',
      });

      // Burn-after-read: second poll returns EXPIRED so the key cannot be scraped again
      const secondPoll = await handlePairStatus(storage, { code });
      expect((secondPoll.body as any).status).toBe('EXPIRED');
      expect((secondPoll.body as any).stickProvision).toBeUndefined();
    });
  });
});
