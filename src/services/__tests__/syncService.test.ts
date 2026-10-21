/**
 * @file syncService.test.ts
 * @description Unit tests for real-time cross-tab and cross-device sync service.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { handleIncomingMessage, type SyncPayload } from '../syncService';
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
});
