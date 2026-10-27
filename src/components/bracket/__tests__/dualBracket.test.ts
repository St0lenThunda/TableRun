/**
 * @file dualBracket.test.ts
 * @description Comprehensive unit tests for simultaneous dual-bracket visualization,
 * sub-bracket tab switching ('WINNERS' | 'BOTH' | 'LOSERS' | 'FINALS'), and connector type annotations.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useBracketStore } from '../../../stores/bracketStore';
import type { BracketTab } from '../../../types/bracket';

describe('Simultaneous Dual Bracket & Tab Controller', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('initializes with WINNERS as the default active bracket tab', () => {
    const store = useBracketStore();
    expect(store.activeBracketTab).toBe('WINNERS');
  });

  it('supports transitioning to BOTH simultaneous viewing mode', () => {
    const store = useBracketStore();
    store.activeBracketTab = 'BOTH';
    expect(store.activeBracketTab).toBe('BOTH');
  });

  it('supports cycling through all valid BracketTab values', () => {
    const store = useBracketStore();
    const tabs: BracketTab[] = ['WINNERS', 'BOTH', 'LOSERS', 'FINALS'];

    tabs.forEach((tab) => {
      store.activeBracketTab = tab;
      expect(store.activeBracketTab).toBe(tab);
    });
  });

  it('generates double elimination rounds that can be displayed simultaneously', async () => {
    const store = useBracketStore();
    // Initialize standard 4-player double elimination
    await store.initDemoTournament('DOUBLE_ELIMINATION', 4, '8-BALL', 5);

    expect(store.activeTournament?.format).toBe('DOUBLE_ELIMINATION');
    expect(store.winnersRounds.length).toBeGreaterThan(0);
    expect(store.losersRounds.length).toBeGreaterThan(0);

    // Both tabs can access their respective rounds in parallel
    const totalSimultaneousRounds = store.winnersRounds.length + store.losersRounds.length;
    expect(totalSimultaneousRounds).toBeGreaterThanOrEqual(4);

    // Verify all winners matches are tagged as WINNERS
    store.winnersRounds.forEach((round) => {
      expect(round.bracketType).toBe('WINNERS');
      round.matches.forEach((m) => {
        expect(m.bracketType).toBe('WINNERS');
      });
    });

    // Verify all losers matches are tagged as LOSERS
    store.losersRounds.forEach((round) => {
      expect(round.bracketType).toBe('LOSERS');
      round.matches.forEach((m) => {
        expect(m.bracketType).toBe('LOSERS');
      });
    });
  });
});
