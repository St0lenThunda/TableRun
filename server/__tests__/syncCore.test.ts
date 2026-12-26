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
  handleGetHealth,
  handlePublish,
  handleGetLeagueHistory,
  handleRollbackLeagueHistory,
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
import { resolveClientIp } from '../../netlify/functions/sync';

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

    it('serializes parallel wrong PIN guesses atomically so lockout cannot be bypassed', async () => {
      const fixedNow = 1_700_000_000_000;
      const parallelGuesses = Array.from({ length: MAX_FAILED_CLAIMS }, (_, i) =>
        handleClaim(storage, {
          rawBody: JSON.stringify({ channel: channelA, pin: `111${i}` }),
          now: fixedNow,
        }),
      );
      const results = await Promise.all(parallelGuesses);
      for (const res of results) {
        expect(res.status).toBe(403);
      }

      const lockedAttempt = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: channelA, pin: '9876' }),
        now: fixedNow + 500,
      });
      expect(lockedAttempt.status).toBe(429);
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

      // Director submits pairing claim with channel bearer secret
      const claimRes = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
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

    it('rejects unauthenticated or wrong-secret pair-claim (401/403)', async () => {
      const reqRes = await handlePairRequest(storage);
      const code = (reqRes.body as { code: string }).code;

      await handlePublish(storage, {
        bearer: 'owner_secret_token_at_least_16_chars',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: 'chalk-break-run-42',
          tournamentId: 't-1',
          timestamp: '2026-11-16T20:00:00.000Z',
          data: {},
        }),
      });

      const noAuth = await handlePairClaim(storage, {
        rawBody: JSON.stringify({ code, channel: 'chalk-break-run-42' }),
      });
      expect(noAuth.status).toBe(401);

      const wrongAuth = await handlePairClaim(storage, {
        bearer: 'wrong_secret_token_at_least_16_chars',
        rawBody: JSON.stringify({ code, channel: 'chalk-break-run-42' }),
      });
      expect(wrongAuth.status).toBe(403);
    });

    it('rate-limits pair-claim after 10 failed attempts (429) and cleans up expired sessions', async () => {
      const t0 = 1_700_000_000_000;
      const oldReq = await handlePairRequest(storage, { now: t0 });
      const oldCode = (oldReq.body as { code: string }).code;

      for (let i = 0; i < 10; i++) {
        const res = await handlePairClaim(storage, {
          bearer: 'channel_secret_token_at_least_16',
          clientKey: '203.0.113.10',
          rawBody: JSON.stringify({ code: '000000', channel: 'my-channel-slug' }),
          now: t0 + 1000 + i,
        });
        expect(res.status).toBe(404);
      }

      const locked = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
        clientKey: '203.0.113.10',
        rawBody: JSON.stringify({ code: '000000', channel: 'my-channel-slug' }),
        now: t0 + 2000,
      });
      expect(locked.status).toBe(429);

      // A different client IP is NOT locked out by the first client's 10 failures
      const otherClient = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
        clientKey: '203.0.113.99',
        rawBody: JSON.stringify({ code: oldCode, channel: 'my-channel-slug' }),
        now: t0 + 2000,
      });
      expect(otherClient.status).toBe(200);

      // Expired session is purged when a new pair-request runs after TTL
      await handlePairRequest(storage, { now: t0 + 11 * 60 * 1000 });
      expect(await storage.get(`pair/${oldCode}`)).toBeNull();
    });

    it('returns 400 when claiming with invalid code or invalid channel pattern', async () => {
      const res1 = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
        rawBody: JSON.stringify({ code: 'abc', channel: 'valid-channel-name' }),
      });
      expect(res1.status).toBe(400);

      const res2 = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
        rawBody: JSON.stringify({ code: '123456', channel: 'bad/channel!' }),
      });
      expect(res2.status).toBe(400);
    });

    it('returns 404 when claiming a non-existent code', async () => {
      const res = await handlePairClaim(storage, {
        bearer: 'channel_secret_token_at_least_16',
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

    it('rejects non-league channel publish even when data.champsSheet is set and tournamentId is omitted (403)', async () => {
      const ownerSecret = 'owner_secret_token_at_least_16_chars';
      const attackerSecret = 'attacker_secret_token_at_least_16_chars';
      const channel = 'venue-private-channel-01';

      const initRes = await handlePublish(storage, {
        bearer: ownerSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel,
          tournamentId: 'tourney-1',
          timestamp: '2026-11-16T20:00:00.000Z',
          data: { tournament: { id: 'tourney-1' } },
        }),
      });
      expect(initRes.status).toBe(200);

      const spoofRes = await handlePublish(storage, {
        bearer: attackerSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel,
          timestamp: '2026-11-16T20:01:00.000Z',
          data: { champsSheet: { id: 'spoof' } },
        }),
      });
      expect(spoofRes.status).toBe(403);
    });

    it('rejects RESET_TOURNAMENT with wrong bearer on league channel and preserves PIN/token (403)', async () => {
      const ownerSecret = 'league_owner_secret_at_least_16_chars';
      const attackerSecret = 'attacker_secret_token_at_least_16_chars';
      const leagueChannel = 'champs-billiards-8ball';

      const initRes = await handlePublish(storage, {
        bearer: ownerSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          tournamentId: 'league-w11',
          timestamp: '2026-11-16T20:00:00.000Z',
          data: { tournament: { id: 'league-w11' } },
          auth: { creatorPin: '4321', creatorToken: 'creator-secret-xyz' },
        }),
      });
      expect(initRes.status).toBe(200);

      const resetRes = await handlePublish(storage, {
        bearer: attackerSecret,
        rawBody: JSON.stringify({
          type: 'RESET_TOURNAMENT',
          channel: leagueChannel,
          timestamp: '2026-11-16T20:01:00.000Z',
          data: { liveChampsSheets: { W11: {} } },
        }),
      });
      expect(resetRes.status).toBe(403);

      const claimRes = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: leagueChannel, pin: '4321' }),
      });
      expect(claimRes.status).toBe(200);
      expect((claimRes.body as any).creatorToken).toBe('creator-secret-xyz');
    });
  });

  describe('Label-Free 6-Digit Stick Enrollment', () => {
    it('delivers stickProvision credentials once via pair-claim and burns the session on read', async () => {
      const reqRes = await handlePairRequest(storage);
      expect(reqRes.status).toBe(200);
      const code = (reqRes.body as { code: string }).code;

      const ownerSecret = 'server_owner_secret_1234';
      const claimRes = await handlePairClaim(storage, {
        bearer: 'secret-key-007',
        ownerSecret,
        rawBody: JSON.stringify({
          code,
          ownerToken: ownerSecret,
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

    it('rejects stickProvision pair-claim without ownerSecret (503) or valid ownerToken (403)', async () => {
      const reqRes = await handlePairRequest(storage);
      const code = (reqRes.body as { code: string }).code;

      const noSecret = await handlePairClaim(storage, {
        bearer: 'secret-key-007',
        rawBody: JSON.stringify({
          code,
          stickProvision: { stickId: 'TR-STICK-007', stickKey: 'secret-key-007' },
        }),
      });
      expect(noSecret.status).toBe(503);

      const wrongToken = await handlePairClaim(storage, {
        bearer: 'secret-key-007',
        ownerSecret: 'server_owner_secret_1234',
        rawBody: JSON.stringify({
          code,
          ownerToken: 'wrong-token',
          stickProvision: { stickId: 'TR-STICK-007', stickKey: 'secret-key-007' },
        }),
      });
      expect(wrongToken.status).toBe(403);
    });

    it('rate-limits pair-status after 15 misses from the same client IP (429)', async () => {
      const t0 = 1_700_000_000_000;
      for (let i = 0; i < 15; i++) {
        const res = await handlePairStatus(storage, {
          code: '000000',
          clientKey: '203.0.113.55',
          now: t0 + i,
        });
        expect(res.status).toBe(200);
        expect((res.body as any).status).toBe('EXPIRED');
      }

      const locked = await handlePairStatus(storage, {
        code: '000000',
        clientKey: '203.0.113.55',
        now: t0 + 100,
      });
      expect(locked.status).toBe(429);
    });
  });

  describe('Additional Auth Hardening (#5)', () => {
    it('prevents unauthenticated league publishes from overwriting pinHash or creatorToken', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const ownerSecret = 'league_owner_secret_at_least_16_chars';
      const coCaptainSecret = 'co_captain_secret_at_least_16_chars';

      await handlePublish(storage, {
        bearer: ownerSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          tournamentId: 'league-w12',
          timestamp: '2026-11-16T20:00:00.000Z',
          data: { champsSheet: { id: 's1' } },
          auth: { creatorPin: '1234', creatorToken: 'real-creator-token' },
        }),
      });

      const coPublish = await handlePublish(storage, {
        bearer: coCaptainSecret,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          tournamentId: 'spoof-tid',
          timestamp: '2026-11-16T20:01:00.000Z',
          data: { champsSheet: { id: 's1' } },
          auth: { creatorPin: '9999', creatorToken: 'spoofed-token' },
        }),
      });
      expect(coPublish.status).toBe(200);

      const originalClaim = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: leagueChannel, pin: '1234' }),
      });
      expect(originalClaim.status).toBe(200);
      expect((originalClaim.body as any).creatorToken).toBe('real-creator-token');

      const storedAuth = (await storage.get(`ch/${leagueChannel}/auth`)) as { pinHash?: string };
      expect(storedAuth.pinHash).toMatch(/^pbkdf2\$[0-9a-f]{32}\$[0-9a-f]{64}$/);

      const spoofClaim = await handleClaim(storage, {
        rawBody: JSON.stringify({ channel: leagueChannel, pin: '9999' }),
      });
      expect(spoofClaim.status).toBe(403);
    });

    it('serializes concurrent first-publisher channel registration atomically', async () => {
      const ch = 'race-channel-test-01';
      const [resA, resB] = await Promise.all([
        handlePublish(storage, {
          bearer: 'first_secret_token_at_least_16',
          rawBody: JSON.stringify({
            type: 'STATE_UPDATE',
            channel: ch,
            tournamentId: 't1',
            timestamp: '2026-11-16T20:00:00.000Z',
            data: {},
          }),
        }),
        handlePublish(storage, {
          bearer: 'second_secret_token_at_least_16',
          rawBody: JSON.stringify({
            type: 'STATE_UPDATE',
            channel: ch,
            tournamentId: 't1',
            timestamp: '2026-11-16T20:00:01.000Z',
            data: {},
          }),
        }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 403]);
    });

    it('merges league snapshots atomically via storage.update and preserves concurrent captain edits', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const updateKeys: string[] = [];
      const origUpdate = storage.update!.bind(storage);
      storage.update = async <T>(key: string, updater: (cur: T | null) => T): Promise<T> => {
        updateKeys.push(key);
        return origUpdate(key, updater);
      };

      await handlePublish(storage, {
        bearer: 'captain_home_secret_16chars',
        clientKey: '203.0.113.1',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-12-25T18:00:00.000Z',
          data: {
            champsSheet: {
              id: 'sheet-W12-T1',
              fixtureId: 'W12-T1',
              homeCaptain: { team: 'home', name: 'Paul', isConnected: true },
              awayCaptain: null,
              homeTeam: { name: 'Newby', players: [{ name: 'Dan' }, { name: 'Paul' }] },
              homeSideUpdatedAt: 1000,
              updatedAt: 1000,
            },
          },
        }),
      });

      await handlePublish(storage, {
        bearer: 'captain_away_secret_16chars',
        clientKey: '203.0.113.2',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-12-25T18:00:01.000Z',
          data: {
            champsSheet: {
              id: 'sheet-W12-T1',
              fixtureId: 'W12-T1',
              homeCaptain: null,
              awayCaptain: { team: 'away', name: 'Tony', isConnected: true },
              awayTeam: { name: 'Alpha Cues', players: [{ name: 'Tony' }, { name: 'Kyle' }] },
              awaySideUpdatedAt: 2000,
              updatedAt: 2000,
            },
          },
        }),
      });

      expect(updateKeys).toContain(`ch/${leagueChannel}/snapshot`);
      const stateRes = await handleGetState(storage, { channel: leagueChannel, since: null });
      const sheet = (stateRes.body as any).snapshot.data.champsSheet;
      expect(sheet.homeCaptain?.name).toBe('Paul');
      expect(sheet.awayCaptain?.name).toBe('Tony');
    });

    it('rejects malformed league sheet payloads (400) and oversized league payloads (413)', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const badShape = await handlePublish(storage, {
        bearer: 'league_test_secret_16chars',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          data: { champsSheet: { rounds: new Array(20).fill({}) } },
        }),
      });
      expect(badShape.status).toBe(400);

      const hugeNotes = 'x'.repeat(260_000);
      const tooBig = await handlePublish(storage, {
        bearer: 'league_test_secret_16chars',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          data: { champsSheet: { id: 'sheet-1', notes: hugeNotes } },
        }),
      });
      expect(tooBig.status).toBe(413);
    });

    it('rate limits excessive league publishes per client within 60 seconds (429)', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const now = 1_766_000_000_000;
      const body = JSON.stringify({
        type: 'STATE_UPDATE',
        channel: leagueChannel,
        data: { champsSheet: { id: 'sheet-rl-1' } },
      });

      for (let i = 0; i < 30; i++) {
        const res = await handlePublish(storage, {
          bearer: 'league_rl_secret_16chars',
          clientKey: '198.51.100.77',
          now,
          rawBody: body,
        });
        expect(res.status).toBe(200);
      }

      const throttled = await handlePublish(storage, {
        bearer: 'league_rl_secret_16chars',
        clientKey: '198.51.100.77',
        now: now + 5_000,
        rawBody: body,
      });
      expect(throttled.status).toBe(429);
    });

    it('rejects spoofed x-forwarded-for and fails closed when no trusted IP is present', async () => {
      const spoofedReq = new Request('https://tablerun.netlify.app/api/sync/publish', {
        headers: { 'x-forwarded-for': '1.2.3.4' },
      });
      expect(resolveClientIp(spoofedReq, {})).toBeNull();

      const nfReq = new Request('https://tablerun.netlify.app/api/sync/publish', {
        headers: { 'x-nf-client-connection-ip': '203.0.113.44', 'x-forwarded-for': '9.9.9.9' },
      });
      expect(resolveClientIp(nfReq, {})).toBe('203.0.113.44');

      const missingIpRes = await handlePublish(storage, {
        bearer: 'league_test_secret_16chars',
        requireClientKey: true,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: 'champs-billiards-8ball',
          data: { champsSheet: { id: 'sheet-ip-1' } },
        }),
      });
      expect(missingIpRes.status).toBe(403);
    });

    it('records league audit history and allows owner-only rollback of vandalized sheets', async () => {
      const leagueChannel = 'champs-billiards-8ball';
      const ownerSecret = 'owner_league_secret_16chars';

      await handlePublish(storage, {
        bearer: ownerSecret,
        clientKey: '203.0.113.10',
        now: 1_766_000_000_000,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-12-25T18:00:00.000Z',
          data: {
            champsSheet: { id: 'sheet-W12-T2', fixtureId: 'W12-T2', notes: 'Clean score' },
          },
        }),
      });

      await handlePublish(storage, {
        bearer: 'vandal_secret_16chars',
        clientKey: '203.0.113.99',
        now: 1_766_000_001_000,
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: leagueChannel,
          timestamp: '2026-12-25T18:01:00.000Z',
          data: {
            champsSheet: { id: 'sheet-W12-T2', fixtureId: 'W12-T2', notes: 'Vandalized' },
          },
        }),
      });

      const histRes = await handleGetLeagueHistory(storage, { channel: leagueChannel });
      expect(histRes.status).toBe(200);
      const entries = (histRes.body as any).entries;
      expect(entries.length).toBeGreaterThanOrEqual(2);

      const cleanRevId = entries[1].revisionId;
      const forbiddenRollback = await handleRollbackLeagueHistory(storage, {
        bearer: 'vandal_secret_16chars',
        rawBody: JSON.stringify({ channel: leagueChannel, revisionId: cleanRevId }),
      });
      expect(forbiddenRollback.status).toBe(403);

      const okRollback = await handleRollbackLeagueHistory(storage, {
        bearer: ownerSecret,
        rawBody: JSON.stringify({ channel: leagueChannel, revisionId: cleanRevId }),
      });
      expect(okRollback.status).toBe(200);

      const stateRes = await handleGetState(storage, { channel: leagueChannel, since: null });
      expect((stateRes.body as any).snapshot.data.champsSheet.notes).toBe('Clean score');
    });

    it('returns 200 healthy from handleGetHealth when storage succeeds and 503 when unavailable', async () => {
      const okRes = await handleGetHealth(storage);
      expect(okRes.status).toBe(200);
      expect(okRes.body.status).toBe('healthy');

      const brokenStorage: SyncStorage = {
        get: async () => {
          throw new Error('Blob offline');
        },
        set: async () => {},
        delete: async () => {},
      };
      const failRes = await handleGetHealth(brokenStorage);
      expect(failRes.status).toBe(503);
      expect(failRes.body.status).toBe('degraded');
    });

    it('supports co-captain merging on any custom league room initialized with leagueKitId, while blocking tournament hijack', async () => {
      const customLeagueRoom = 'bca-thursday-downtown';
      const captainASecret = 'captain-a-secret-16chars';
      const captainBSecret = 'captain-b-secret-16chars';

      // Captain A initializes custom league room
      const initRes = await handlePublish(storage, {
        bearer: captainASecret,
        clientKey: '203.0.113.10',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: customLeagueRoom,
          timestamp: '2026-12-01T19:00:00.000Z',
          data: {
            leagueKitId: 'bca-8ball-standard',
            isLeagueRoom: true,
            liveChampsSheets: [
              { id: 'W1-T1', fixtureId: 'W1-T1', updatedAt: '2026-12-01T19:00:00.000Z', homeTeam: { name: 'Sharks' } },
            ],
          },
        }),
      });
      expect(initRes.status).toBe(200);

      // Co-Captain B publishes another table sheet to the same custom league room
      const coCaptainRes = await handlePublish(storage, {
        bearer: captainBSecret,
        clientKey: '203.0.113.11',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: customLeagueRoom,
          timestamp: '2026-12-01T19:01:00.000Z',
          data: {
            liveChampsSheets: [
              { id: 'W1-T2', fixtureId: 'W1-T2', updatedAt: '2026-12-01T19:01:00.000Z', homeTeam: { name: 'Breakers' } },
            ],
          },
        }),
      });
      expect(coCaptainRes.status).toBe(200);

      const stateRes = await handleGetState(storage, { channel: customLeagueRoom, since: null });
      const liveSheets = (stateRes.body as any).snapshot.data.liveChampsSheets as Array<{ fixtureId: string }>;
      expect(liveSheets.map((s) => s.fixtureId).sort()).toEqual(['W1-T1', 'W1-T2']);

      // Tournament room cannot be hijacked by sending champsSheet without secret
      const tourneyChannel = 'friday-open-8ball';
      await handlePublish(storage, {
        bearer: 'tourney-owner-secret-16',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: tourneyChannel,
          tournamentId: 't-1',
          data: { tournament: { id: 't-1', name: 'Friday Open' } },
        }),
      });
      const hijackRes = await handlePublish(storage, {
        bearer: 'attacker-secret-16chars',
        rawBody: JSON.stringify({
          type: 'STATE_UPDATE',
          channel: tourneyChannel,
          data: { leagueKitId: 'bca-8ball-standard', champsSheet: { id: 'fake', fixtureId: 'W1-T1' } },
        }),
      });
      expect(hijackRes.status).toBe(403);
    });
  });
});
