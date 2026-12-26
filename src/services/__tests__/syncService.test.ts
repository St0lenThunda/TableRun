/**
 * @file syncService.test.ts
 * @description Unit tests for real-time cross-tab and cross-device sync service.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import {
  handleIncomingMessage,
  pollSyncState,
  startPolling,
  stopPolling,
  getLastKnownTimestamp,
  resetSyncServiceForTesting,
  initSyncService,
  broadcastStateUpdate,
  broadcastReset,
  fetchRemoteTournamentState,
  reconnectSyncChannel,
  getSyncTelemetry,
  type SyncPayload,
} from '../syncService';
import { useDisplayStore } from '../../stores/displayStore';
import { createDefaultChampMatchSheet } from '../../packages/champs-league/engine/champsLeagueEngine';
import type { Tournament, Match, Player } from '../../types/bracket';

describe('Real-Time Sync Service', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('applies incoming STATE_UPDATE payload to stores', async () => {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    const mockTournament: Tournament = {
      id: 'tourney-remote-1',
      name: 'Remote Sync Championship',
      format: 'SINGLE_ELIMINATION',
      discipline: '9-BALL',
      defaultRaceTo: 5,
      handicapType: 'NONE',
      status: 'IN_PROGRESS',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      creatorToken: 'creator-remote-token',
      creatorPin: '8888',
    };

    const mockPlayers: Player[] = [
      { id: 'p1', name: 'Player One', seed: 1, fargoRate: 650 },
      { id: 'p2', name: 'Player Two', seed: 2, fargoRate: 600 },
    ];

    const mockMatches: Match[] = [
      {
        id: 'm1',
        tournamentId: 'tourney-remote-1',
        bracketType: 'WINNERS',
        round: 1,
        matchNumber: 1,
        code: 'R1-M1',
        label: 'Round 1 Match 1',
        player1: { player: mockPlayers[0], score: 3, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: mockPlayers[1], score: 2, raceTo: 5, isWinner: false, isBye: false },
        winnerId: null,
        loserId: null,
        status: 'IN_PROGRESS',
        tableId: 'tbl-1',
        tableName: 'Table 1 (Diamond 9ft)',
        startTime: new Date().toISOString(),
        endTime: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserMatchId: null,
        loserMatchSlot: null,
      },
    ];

    const incomingPayload: SyncPayload = {
      type: 'STATE_UPDATE',
      senderId: 'remote-director-client-123',
      timestamp: new Date().toISOString(),
      data: {
        tournament: mockTournament,
        matches: mockMatches,
        players: mockPlayers,
        tables: [
          {
            id: 'tbl-1',
            name: 'Table 1 (Diamond 9ft)',
            tableNumber: 1,
            size: '9ft',
            status: 'IN_MATCH',
            currentMatchId: 'm1',
          },
        ],
      },
    };

    await handleIncomingMessage(incomingPayload);

    // Verify bracketStore updated with remote state
    expect(bracketStore.activeTournament?.id).toBe('tourney-remote-1');
    expect(bracketStore.activeTournament?.name).toBe('Remote Sync Championship');
    expect(bracketStore.matches.length).toBe(1);
    expect(bracketStore.matches[0].player1.score).toBe(3);
    expect(bracketStore.matches[0].player2.score).toBe(2);

    // Verify tableStore updated with remote state
    expect(tableStore.tables.length).toBe(1);
    expect(tableStore.tables[0].status).toBe('IN_MATCH');
    expect(tableStore.tables[0].currentMatchId).toBe('m1');
  });

  it('applies incoming RESET_TOURNAMENT payload and clears state', async () => {
    const bracketStore = useBracketStore();
    bracketStore.activeTournament = {
      id: 'tourney-to-be-reset',
      name: 'To Be Reset',
      format: 'SINGLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 4,
      handicapType: 'NONE',
      status: 'IN_PROGRESS',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
    };
    bracketStore.matches = [
      {
        id: 'm-old',
        tournamentId: 'tourney-to-be-reset',
        bracketType: 'WINNERS',
        round: 1,
        matchNumber: 1,
        code: 'R1-M1',
        label: 'Round 1 Match 1',
        player1: { player: null, score: 0, raceTo: 4, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: 4, isWinner: false, isBye: false },
        winnerId: null,
        loserId: null,
        status: 'READY',
        tableId: null,
        tableName: null,
        startTime: null,
        endTime: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserMatchId: null,
        loserMatchSlot: null,
      },
    ];

    const resetPayload: SyncPayload = {
      type: 'RESET_TOURNAMENT',
      senderId: 'remote-director-client-123',
      timestamp: new Date().toISOString(),
    };

    await handleIncomingMessage(resetPayload);

    expect(bracketStore.activeTournament).toBeNull();
    expect(bracketStore.matches.length).toBe(0);
    expect(bracketStore.players.length).toBe(0);
  });

  describe('Adaptive Delta Polling', () => {
    beforeEach(() => {
      resetSyncServiceForTesting();
    });

    afterEach(() => {
      resetSyncServiceForTesting();
    });

    it('polls /api/sync/state and applies updated snapshot when modified', async () => {
      const bracketStore = useBracketStore();
      const mockTimestamp = '2026-10-21T10:00:00.000Z';

      const mockSnapshot = {
        type: 'STATE_UPDATE',
        senderId: 'director-device-999',
        timestamp: mockTimestamp,
        data: {
          tournament: {
            id: 'tourney-polled-1',
            name: 'Polled Championship',
            format: 'DOUBLE_ELIMINATION',
            discipline: '8-BALL',
            defaultRaceTo: 3,
            handicapType: 'NONE',
            status: 'IN_PROGRESS',
            createdAt: mockTimestamp,
            updatedAt: mockTimestamp,
            championId: null,
            runnerUpId: null,
            thirdPlaceId: null,
          },
          matches: [],
          players: [],
          tables: [],
        },
      };

      // Mock global fetch to return modified snapshot
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          ok: true,
          modified: true,
          snapshot: mockSnapshot,
        }),
      });
      global.fetch = fetchMock;

      const updated = await pollSyncState();

      expect(updated).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/sync\/state\?channel=[^&]+$/),
        expect.any(Object)
      );
      expect(bracketStore.activeTournament?.name).toBe('Polled Championship');
      expect(getLastKnownTimestamp()).toBe(mockTimestamp);
    });

    it('queries with ?since= parameter when a timestamp is already known', async () => {
      const initialTimestamp = '2026-10-21T09:00:00.000Z';
      await handleIncomingMessage({
        type: 'STATE_UPDATE',
        senderId: 'remote-director-333',
        timestamp: initialTimestamp,
        data: {
          tournament: null,
          matches: [],
          players: [],
          tables: [],
        },
      });

      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          ok: true,
          modified: false,
        }),
      });
      global.fetch = fetchMock;

      const updated = await pollSyncState();

      expect(updated).toBe(false);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/sync\/state\?channel=[^&]+&since=/),
        expect.any(Object)
      );
    });

    it('starts and stops interval polling cleanly', async () => {
      vi.useFakeTimers();
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, modified: false }),
      });
      global.fetch = fetchMock;

      startPolling(1000);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(2500);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      stopPolling();
      await vi.advanceTimersByTimeAsync(2000);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      vi.useRealTimers();
    });

    it('initializes BroadcastChannel & EventSource, broadcasts updates/resets, and reconnects channels', async () => {
      resetSyncServiceForTesting();
      const postMessageSpy = vi.fn();
      const closeBcSpy = vi.fn();
      class MockBroadcastChannel {
        onmessage: ((ev: MessageEvent) => void) | null = null;
        postMessage = postMessageSpy;
        close = closeBcSpy;
      }
      const closeSseSpy = vi.fn();
      class MockEventSource {
        static OPEN = 1;
        readyState = 1;
        onmessage: ((ev: MessageEvent) => void) | null = null;
        onerror: (() => void) | null = null;
        close = closeSseSpy;
      }
      vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
      vi.stubGlobal('EventSource', MockEventSource);
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, modified: false }),
      });
      vi.stubGlobal('fetch', fetchMock);

      initSyncService();
      const telemetry = getSyncTelemetry();
      expect(telemetry.isInitialized).toBe(true);
      expect(telemetry.hasSseConnection).toBe(true);

      await broadcastStateUpdate();
      expect(postMessageSpy).toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/sync/publish',
        expect.objectContaining({ method: 'POST' }),
      );

      await broadcastReset();
      expect(postMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'RESET_TOURNAMENT' }),
      );

      const bracketStore = useBracketStore();
      const displayStore = useDisplayStore();
      displayStore.setTvDisplayFeed('AUTO');

      const sheet = createDefaultChampMatchSheet(
        {
          name: 'Home',
          players: [
            { id: 'hp1', name: 'H1', handicap: 7, isSub: false },
            { id: 'hp2', name: 'H2', handicap: 6, isSub: false },
            { id: 'hp3', name: 'H3', handicap: 6, isSub: false },
          ],
        },
        {
          name: 'Away',
          players: [
            { id: 'ap1', name: 'A1', handicap: 7, isSub: false },
            { id: 'ap2', name: 'A2', handicap: 6, isSub: false },
            { id: 'ap3', name: 'A3', handicap: 6, isSub: false },
          ],
        },
      );

      await handleIncomingMessage({
        type: 'STATE_UPDATE',
        senderId: 'other-client',
        timestamp: '2026-12-25T21:00:00.000Z',
        data: {
          tournament: null,
          matches: [],
          players: [],
          tables: [],
          chopAgreement: null,
          champsSheet: sheet,
          liveChampsSheets: [sheet],
        },
      });
      expect(displayStore.tvDisplayFeed).toBe('LEAGUE');

      await handleIncomingMessage({
        type: 'RESET_TOURNAMENT',
        senderId: 'other-client',
        timestamp: '2026-12-25T21:01:00.000Z',
      });
      expect(bracketStore.activeTournament).toBeNull();

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ modified: false }),
      }).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          snapshot: {
            type: 'STATE_UPDATE',
            senderId: 'other-client',
            timestamp: '2026-12-25T21:02:00.000Z',
            data: { tournament: null, matches: [], players: [], tables: [] },
          },
        }),
      });
      expect(await fetchRemoteTournamentState()).toBe(true);

      await reconnectSyncChannel('new-venue-room');
      expect(closeSseSpy).toHaveBeenCalled();
      expect(closeBcSpy).toHaveBeenCalled();
      resetSyncServiceForTesting();
    });
  });
});
