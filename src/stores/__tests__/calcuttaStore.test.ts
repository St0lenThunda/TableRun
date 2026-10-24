/**
 * @file calcuttaStore.test.ts
 * @description Unit tests for Calcutta auction store, roster synchronization,
 * live bidding, buy-back records, and persistence.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useCalcuttaStore } from '../calcuttaStore';
import { useBracketStore } from '../bracketStore';

describe('useCalcuttaStore', () => {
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

  it('synchronizes lots from active tournament players', () => {
    const bracketStore = useBracketStore();
    const calcuttaStore = useCalcuttaStore();

    bracketStore.players = [
      { id: 'p1', name: 'Joshua Filler', fargoRate: 835, seed: 1 },
      { id: 'p2', name: 'Shane Van Boening', fargoRate: 812, seed: 2 },
    ];

    calcuttaStore.syncFromRoster();

    expect(calcuttaStore.lots.length).toBe(2);
    expect(calcuttaStore.lots[0].playerName).toBe('Joshua Filler');
    expect(calcuttaStore.lots[0].status).toBe('UPCOMING');
    expect(calcuttaStore.activeLot?.playerName).toBe('Joshua Filler');
  });

  it('records winning bid and advances to next lot', () => {
    const bracketStore = useBracketStore();
    const calcuttaStore = useCalcuttaStore();

    bracketStore.players = [
      { id: 'p1', name: 'Joshua Filler', fargoRate: 835, seed: 1 },
      { id: 'p2', name: 'Shane Van Boening', fargoRate: 812, seed: 2 },
    ];

    calcuttaStore.syncFromRoster();

    // Sell Joshua Filler for $250 to Dave, player took 50%
    calcuttaStore.recordWinningBid(250, 'Dave', true);

    expect(calcuttaStore.lots[0].status).toBe('SOLD');
    expect(calcuttaStore.lots[0].highestBid).toBe(250);
    expect(calcuttaStore.lots[0].highestBidderName).toBe('Dave');
    expect(calcuttaStore.lots[0].playerEquity).toBe(0.5);

    // Should have advanced to Shane Van Boening
    expect(calcuttaStore.activeLotIndex).toBe(1);
    expect(calcuttaStore.activeLot?.playerName).toBe('Shane Van Boening');
  });

  it('marks lot as PASSED when passed', () => {
    const bracketStore = useBracketStore();
    const calcuttaStore = useCalcuttaStore();

    bracketStore.players = [
      { id: 'p1', name: 'Joshua Filler' },
      { id: 'p2', name: 'Shane Van Boening' },
    ];

    calcuttaStore.syncFromRoster();
    calcuttaStore.passActiveLot();

    expect(calcuttaStore.lots[0].status).toBe('PASSED');
    expect(calcuttaStore.activeLotIndex).toBe(1);
  });

  it('toggles disbursement of prize tiers', () => {
    const calcuttaStore = useCalcuttaStore();
    expect(calcuttaStore.disbursedTierPlaces).toEqual([]);

    calcuttaStore.toggleDisbursed(1);
    expect(calcuttaStore.disbursedTierPlaces).toContain(1);

    calcuttaStore.toggleDisbursed(1);
    expect(calcuttaStore.disbursedTierPlaces).not.toContain(1);
  });
});
