/**
 * @file bracketStoreExtra.test.ts
 * @description Extra branch & action coverage for bracketStore.ts (claims, reset, shuffle, slot swaps, subs).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../bracketStore';
import { db } from '../../db';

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

describe('bracketStore extra coverage', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    setActivePinia(createPinia());
    await db.tournaments.clear();
    await db.matches.clear();
    await db.players.clear();
  });

  it('handles shuffle, slot swap, assignMatchSlot, substitutePlayer, updatePlayerDetails, and modals', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '8-BALL', 5);

    // Shuffle draw
    await store.shuffleTournamentDraw();
    expect(store.notificationMessage).toContain('randomized');

    // Modals
    store.openPreFlightReview();
    expect(store.isPreFlightReviewOpen).toBe(true);
    store.closePreFlightReview();
    expect(store.isPreFlightReviewOpen).toBe(false);

    store.openRosterModal();
    expect(store.isRosterModalOpen).toBe(true);
    store.closeRosterModal();
    expect(store.isRosterModalOpen).toBe(false);

    // Slot swap failure when no pending swap
    expect((await store.executeSlotSwap('m1', 1)).success).toBe(false);

    // Valid slot swap between R1-M1 slot 1 and R1-M2 slot 1
    const r1m1 = store.matches.find((m) => m.code === 'R1-M1')!;
    const r1m2 = store.matches.find((m) => m.code === 'R1-M2')!;
    store.initiateSlotSwap(r1m1.id, 1, r1m1.player1.player?.name || 'P1');
    const swapRes = await store.executeSlotSwap(r1m2.id, 1);
    expect(swapRes.success).toBe(true);

    // Cancel slot swap
    store.initiateSlotSwap(r1m1.id, 1, 'Test');
    store.cancelSlotSwap();
    expect(store.pendingSlotSwap).toBeNull();

    // Direct assignMatchSlot
    const p1 = store.players[0];
    const assignRes = await store.assignMatchSlot(r1m1.id, 1, p1.id, false);
    expect(assignRes.success).toBe(true);

    // Substitute player
    const subRes = await store.substitutePlayer(p1.id, { name: 'WalkIn Pro', fargoRate: 620 });
    expect(subRes.success).toBe(true);
    expect(store.players.some((p) => p.name === 'WalkIn Pro')).toBe(true);

    // Update player details
    const walkIn = store.players.find((p) => p.name === 'WalkIn Pro')!;
    const updRes = await store.updatePlayerDetails(walkIn.id, { name: 'WalkIn Updated', nickname: 'The Shark' });
    expect(updRes.success).toBe(true);
    expect(store.players.find((p) => p.id === walkIn.id)?.name).toBe('WalkIn Updated');
  });

  it('handles claimCreatorWithPin (server claim) and resetTournament guards', async () => {
    const store = useBracketStore();
    await store.initDemoTournament('SINGLE_ELIMINATION', 4, '8-BALL', 5);

    // Simulate viewer device where local creator token was cleared
    const remoteTourney = { ...store.activeTournament!, creatorPin: undefined, creatorToken: undefined, creatorLocked: true };
    const remoteMatches = [...store.matches];
    const remotePlayers = [...store.players];
    storageMap.clear();
    setActivePinia(createPinia());
    const viewerStore = useBracketStore();
    viewerStore.applyRemoteSnapshot({
      tournament: remoteTourney,
      matches: remoteMatches,
      players: remotePlayers,
    });
    // Reset blocked when not creator
    expect(await viewerStore.resetTournament('9999')).toBe(false);

    // Server claim succeeds
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        tournamentId: viewerStore.activeTournament!.id,
        creatorToken: 'claimed-tok-123',
        channelSecret: 'sec-1234567890123456',
      }),
    }));
    const claim = await viewerStore.claimCreatorWithPin('8888');
    expect(claim.ok).toBe(true);

    // Now reset succeeds
    expect(await viewerStore.resetTournament()).toBe(true);
    expect(viewerStore.activeTournament).toBeNull();
  });
});
