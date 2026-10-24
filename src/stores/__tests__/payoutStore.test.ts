/**
 * @file payoutStore.test.ts
 * @description Unit tests for payout store state management, live summaries,
 * disbursement toggling, and chop agreements.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { usePayoutStore } from '../payoutStore';
import { useBracketStore } from '../bracketStore';

describe('usePayoutStore', () => {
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

    Object.defineProperty(globalThis, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  it('initializes with default settings and closed modal', () => {
    const payoutStore = usePayoutStore();
    expect(payoutStore.isModalOpen).toBe(false);
    expect(payoutStore.config.entryFee).toBe(20);
    expect(payoutStore.config.scheduleType).toBe('AUTO');
    expect(payoutStore.chopAgreement).toBeNull();
  });

  it('updates configuration and recomputes summary dynamically', () => {
    const bracketStore = useBracketStore();
    const payoutStore = usePayoutStore();

    // Populate mock players
    bracketStore.players = [
      { id: 'p1', name: 'Player 1' },
      { id: 'p2', name: 'Player 2' },
      { id: 'p3', name: 'Player 3' },
      { id: 'p4', name: 'Player 4' },
    ];

    payoutStore.updateConfig({
      entryFee: 50,
      addedMoney: 200,
      venueGreenFeePerPlayer: 10,
    });

    // 4 players * $50 = $200 gross
    // Added = $200
    // Green fee = 4 * $10 = $40
    // Net = 200 + 200 - 40 = $360
    expect(payoutStore.summary.playerCount).toBe(4);
    expect(payoutStore.summary.grossEntryPot).toBe(200);
    expect(payoutStore.summary.addedMoney).toBe(200);
    expect(payoutStore.summary.totalDeductions).toBe(40);
    expect(payoutStore.summary.netPrizePurse).toBe(360);
  });

  it('toggles disbursement of prize tiers', () => {
    const payoutStore = usePayoutStore();
    expect(payoutStore.disbursedTierPlaces).toEqual([]);

    payoutStore.toggleDisbursed(1);
    expect(payoutStore.disbursedTierPlaces).toContain(1);

    payoutStore.toggleDisbursed(1);
    expect(payoutStore.disbursedTierPlaces).not.toContain(1);
  });

  it('executes and clears chop agreements', () => {
    const bracketStore = useBracketStore();
    const payoutStore = usePayoutStore();

    bracketStore.players = [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ];

    payoutStore.updateConfig({
      entryFee: 50,
      addedMoney: 0,
      venueGreenFeePerPlayer: 0,
    });

    payoutStore.executeChop('EQUAL');
    expect(payoutStore.chopAgreement).not.toBeNull();
    expect(payoutStore.chopAgreement?.isActive).toBe(true);
    expect(payoutStore.chopAgreement?.remainingPot).toBe(100);

    payoutStore.clearChop();
    expect(payoutStore.chopAgreement).toBeNull();
  });

  it('controls modal visibility and tabs', () => {
    const payoutStore = usePayoutStore();
    expect(payoutStore.isModalOpen).toBe(false);

    payoutStore.openModal('SETUP');
    expect(payoutStore.isModalOpen).toBe(true);
    expect(payoutStore.activeTab).toBe('SETUP');

    payoutStore.closeModal();
    expect(payoutStore.isModalOpen).toBe(false);
  });
});
