/**
 * @file bracketStore.test.ts
 * @description Unit tests for tournament bracket store, creator tokens, permissions, and reset access controls.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../bracketStore';

describe('Bracket Store — Creator Security & Permissions', () => {
  const storageMap = new Map<string, string>();
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    setActivePinia(createPinia());
    storageMap.clear();

    const mockLocalStorage = {
      getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
      setItem: vi.fn((key: string, val: string) => {
        storageMap.set(key, String(val));
      }),
      removeItem: vi.fn((key: string) => {
        storageMap.delete(key);
      }),
      clear: vi.fn(() => storageMap.clear()),
      length: 0,
      key: vi.fn(() => null),
    };

    // Mocking localStorage in Node test environment
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
    vi.restoreAllMocks();
  });

  it('assigns creatorToken and creatorPin upon tournament creation', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);

    expect(store.activeTournament).not.toBeNull();
    expect(store.activeTournament?.creatorToken).toBeDefined();
    expect(store.activeTournament?.creatorPin).toBe('8888');

    // LocalStorage should store the creator token for this tournament ID
    const storedToken = localStorage.getItem(`tablerun_creator_${store.activeTournament?.id}`);
    expect(storedToken).toBe(store.activeTournament?.creatorToken);

    // This device should be recognized as the verified creator
    expect(store.isCurrentDeviceCreator).toBe(true);
    expect(store.canEditMatches).toBe(true);
  });

  it('rejects tournament reset from a non-creator device without PIN', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const tourneyId = store.activeTournament?.id;

    // Simulate opening this tournament from a spectator/player mobile device
    // by removing the creatorToken from localStorage and device memory
    localStorage.removeItem(`tablerun_creator_${tourneyId}`);
    store.deviceCreatorToken = null;

    expect(store.isCurrentDeviceCreator).toBe(false);
    expect(store.canEditMatches).toBe(false);

    // Non-creator reset attempt without PIN must fail
    const resetResult = await store.resetTournament();
    expect(resetResult).toBe(false);

    // Tournament must remain untouched
    expect(store.activeTournament).not.toBeNull();
    expect(store.matches.length).toBeGreaterThan(0);
    expect(store.notificationMessage).toContain('Reset blocked: Only the creator');
  });

  it('rejects claiming creator role with incorrect PIN', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const tourneyId = store.activeTournament?.id;

    // Simulate spectator device
    localStorage.removeItem(`tablerun_creator_${tourneyId}`);
    store.deviceCreatorToken = null;
    expect(store.isCurrentDeviceCreator).toBe(false);

    const claimResult = await store.claimCreatorWithPin('1234');
    expect(claimResult.ok).toBe(false);
    expect(store.isCurrentDeviceCreator).toBe(false);
  });

  it('allows claiming creator role with valid Creator PIN', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const tourneyId = store.activeTournament?.id;

    // Simulate spectator device
    localStorage.removeItem(`tablerun_creator_${tourneyId}`);
    store.deviceCreatorToken = null;
    expect(store.isCurrentDeviceCreator).toBe(false);

    // Claim with correct default PIN '8888'
    const claimResult = await store.claimCreatorWithPin('8888');
    expect(claimResult.ok).toBe(true);
    expect(store.isCurrentDeviceCreator).toBe(true);
    expect(store.canEditMatches).toBe(true);
    expect(localStorage.getItem(`tablerun_creator_${tourneyId}`)).toBe(store.activeTournament?.creatorToken);
  });

  it('allows non-creator device to reset if valid Creator PIN is provided during reset', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);
    const tourneyId = store.activeTournament?.id;

    // Simulate spectator device
    localStorage.removeItem(`tablerun_creator_${tourneyId}`);
    store.deviceCreatorToken = null;
    expect(store.isCurrentDeviceCreator).toBe(false);

    // Reset with PIN '8888'
    const resetResult = await store.resetTournament('8888');
    expect(resetResult).toBe(true);

    // State should now be cleared
    expect(store.activeTournament).toBeNull();
    expect(store.matches.length).toBe(0);
    expect(store.players.length).toBe(0);
  });

  it('enforces read-only permissions when tournament has creatorLocked true and token is stripped', () => {
    const store = useBracketStore();
    store.activeTournament = {
      id: 'tourney-remote-kiosk',
      name: 'Bar Championship',
      format: 'DOUBLE_ELIMINATION',
      discipline: '8-BALL',
      handicapType: 'NONE',
      defaultRaceTo: 3,
      status: 'IN_PROGRESS',
      createdAt: '2026-10-21T00:00:00Z',
      updatedAt: '2026-10-21T00:00:00Z',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      creatorLocked: true, // Stripped of creatorToken and creatorPin
    };
    store.deviceCreatorToken = null;

    // Must evaluate to false so remote TV screens and spectator portals cannot edit scores
    expect(store.isCurrentDeviceCreator).toBe(false);
    expect(store.canEditMatches).toBe(false);
  });

  it('allows verified creator device to reset without prompting for PIN', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 5);

    expect(store.isCurrentDeviceCreator).toBe(true);

    const resetResult = await store.resetTournament();
    expect(resetResult).toBe(true);
    expect(store.activeTournament).toBeNull();
    expect(store.matches.length).toBe(0);
  });

  it('restores tournament state from storage via loadActiveTournament', async () => {
    const store = useBracketStore();
    const mockTourney = {
      id: 'tourney-db-1',
      name: 'Loaded From DB',
      format: 'SINGLE_ELIMINATION' as const,
      discipline: '9-BALL' as const,
      defaultRaceTo: 5,
      handicapType: 'NONE' as const,
      status: 'IN_PROGRESS' as const,
      createdAt: '2026-10-21T00:00:00Z',
      updatedAt: '2026-10-21T00:00:00Z',
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      creatorToken: 'my-creator-token',
      creatorPin: '8888',
    };

    const mockMatches = [
      {
        id: 'm1',
        tournamentId: 'tourney-db-1',
        bracketType: 'WINNERS' as const,
        round: 1,
        matchNumber: 1,
        code: 'R1-M1',
        label: 'Round 1 Match 1',
        player1: { player: null, score: 2, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: null, score: 1, raceTo: 5, isWinner: false, isBye: false },
        winnerId: null,
        loserId: null,
        status: 'IN_PROGRESS' as const,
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

    const { db } = await import('../../db');
    vi.spyOn(db.tournaments, 'toArray').mockResolvedValueOnce([mockTourney]);
    vi.spyOn(db.matches, 'where').mockImplementation(() => ({
      equals: () => ({
        toArray: vi.fn().mockResolvedValueOnce(mockMatches),
      }),
    } as any));
    vi.spyOn(db.players, 'toArray').mockResolvedValueOnce([]);

    localStorage.setItem('tablerun_creator_tourney-db-1', 'my-creator-token');

    const restored = await store.loadActiveTournament();
    expect(restored).toBe(true);
    expect(store.activeTournament?.id).toBe('tourney-db-1');
    expect(store.activeTournament?.name).toBe('Loaded From DB');
    expect(store.matches.length).toBe(1);
    expect(store.isCurrentDeviceCreator).toBe(true);
  });

  it('defaults tournament to flat races (NONE), 8-BALL, and race to 3', async () => {
    const store = useBracketStore();
    await store.initDemoTournament();

    expect(store.activeTournament).not.toBeNull();
    expect(store.activeTournament?.handicapType).toBe('NONE');
    expect(store.activeTournament?.discipline).toBe('8-BALL');
    expect(store.activeTournament?.defaultRaceTo).toBe(3);
  });
});
