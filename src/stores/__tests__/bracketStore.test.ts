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

  it('persists trackFinancials and entryFee on custom tournament creation', async () => {
    const store = useBracketStore();
    await store.createNewTournament({
      name: 'Cash Open $25',
      format: 'DOUBLE_ELIMINATION',
      discipline: '9-BALL',
      defaultRaceTo: 4,
      handicapType: 'NONE',
      trackFinancials: true,
      entryFee: 25,
      customPlayers: [
        { id: 'p1', name: 'Player One', hasPaid: true, feePaid: 25 },
        { id: 'p2', name: 'Player Two', hasPaid: false, feePaid: 0 },
        { id: 'p3', name: 'Player Three', hasPaid: true, feePaid: 25 },
        { id: 'p4', name: 'Player Four', hasPaid: true, feePaid: 25 },
      ],
    });

    expect(store.activeTournament).not.toBeNull();
    expect(store.activeTournament?.trackFinancials).toBe(true);
    expect(store.activeTournament?.entryFee).toBe(25);
    expect(store.players[0].hasPaid).toBe(true);
    expect(store.players[0].feePaid).toBe(25);
    expect(store.players[1].hasPaid).toBe(false);
    expect(store.players[2].hasPaid).toBe(true);
  });

  it('binds tournament to custom venue channelSlug when provided in createNewTournament', async () => {
    const store = useBracketStore();
    await store.createNewTournament({
      name: 'Champs Weekly 8-Ball',
      format: 'DOUBLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 3,
      channelSlug: 'champs-billiards-8ball',
      customPlayers: [
        { id: 'p1', name: 'Player 1' },
        { id: 'p2', name: 'Player 2' },
        { id: 'p3', name: 'Player 3' },
        { id: 'p4', name: 'Player 4' },
      ],
    });

    expect(localStorage.getItem('tablerun_channel_id')).toBe('champs-billiards-8ball');
  });

  it('regenerates random cue slug when channelSlug is not provided', async () => {
    const store = useBracketStore();
    await store.createNewTournament({
      name: 'Unspecified Slug Tourney',
      format: 'SINGLE_ELIMINATION',
      discipline: '8-BALL',
      defaultRaceTo: 3,
      customPlayers: [
        { id: 'p1', name: 'Player 1' },
        { id: 'p2', name: 'Player 2' },
      ],
    });

    const slug = localStorage.getItem('tablerun_channel_id');
    expect(slug).toBeDefined();
    expect(slug).not.toBe('champs-billiards-8ball');
    // Must match cue sports pattern
    expect(slug).toMatch(/^[a-z]+-[a-z]+-[a-z]+-\d{2,4}$/);
  });

  it('auto-dismisses notificationMessage after timeout and supports clearNotification', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const store = useBracketStore();

    expect(store.notificationMessage).toBeNull();

    // Direct assignment triggers auto-dismiss watcher
    store.notificationMessage = 'Auto-Assigned: Match 1 -> Table 1';
    expect(store.notificationMessage).toBe('Auto-Assigned: Match 1 -> Table 1');

    // Advancing timers past 4000ms clears the notification
    vi.advanceTimersByTime(4100);
    expect(store.notificationMessage).toBeNull();

    // showNotification method with custom duration
    store.showNotification('Short Toast', 2000);
    expect(store.notificationMessage).toBe('Short Toast');

    vi.advanceTimersByTime(2100);
    expect(store.notificationMessage).toBeNull();

    // clearNotification dismisses immediately
    store.showNotification('Dismissable Toast', 5000);
    expect(store.notificationMessage).toBe('Dismissable Toast');
    store.clearNotification();
    expect(store.notificationMessage).toBeNull();

    vi.useRealTimers();
  });

  it('manages slot swapping workflow and persists changes', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4);

    const m1 = store.matches.find((m) => m.round === 1 && m.matchNumber === 1)!;
    const m2 = store.matches.find((m) => m.round === 1 && m.matchNumber === 2)!;
    const m1p1Name = m1.player1.player!.name;
    const m2p2Name = m2.player2.player!.name;

    // 1. Initiate swap
    store.initiateSlotSwap(m1.id, 1, m1p1Name);
    expect(store.pendingSlotSwap).toEqual({
      matchId: m1.id,
      slot: 1,
      playerName: m1p1Name,
    });

    // 2. Cancel swap
    store.cancelSlotSwap();
    expect(store.pendingSlotSwap).toBeNull();

    // 3. Initiate and execute swap
    store.initiateSlotSwap(m1.id, 1, m1p1Name);
    const swapRes = await store.executeSlotSwap(m2.id, 2);
    expect(swapRes.success).toBe(true);
    expect(store.pendingSlotSwap).toBeNull();

    // Verify participants swapped
    expect(m1.player1.player?.name).toBe(m2p2Name);
    expect(m2.player2.player?.name).toBe(m1p1Name);
  });

  it('substitutes unplayed player and updates details in store', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4);

    const targetPlayer = store.players[0];
    const subRes = await store.substitutePlayer(targetPlayer.id, {
      name: 'Walk-In Pro',
      nickname: 'Lightning',
      fargoRate: 700,
    });

    expect(subRes.success).toBe(true);
    expect(store.players[0].name).toBe('Walk-In Pro');
    expect(store.players[0].nickname).toBe('Lightning');
    expect(store.players[0].fargoRate).toBe(700);

    // Update player details
    const updateRes = await store.updatePlayerDetails(store.players[0].id, {
      name: 'Walk-In Champion',
      fargoRate: 710,
    });
    expect(updateRes.success).toBe(true);
    expect(store.players[0].name).toBe('Walk-In Champion');
    expect(store.players[0].fargoRate).toBe(710);
  });

  it('manages pre-flight draw review sheet visibility', () => {
    const store = useBracketStore();
    expect(store.isPreFlightReviewOpen).toBe(false);

    store.openPreFlightReview();
    expect(store.isPreFlightReviewOpen).toBe(true);

    store.closePreFlightReview();
    expect(store.isPreFlightReviewOpen).toBe(false);
  });
});

