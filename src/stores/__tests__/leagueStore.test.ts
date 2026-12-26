/**
 * @file leagueStore.test.ts
 * @description Unit tests for the agnostic useLeagueStore coordinator.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useLeagueStore } from '../leagueStore';
import { registerLeagueKit } from '../../leagues';

const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => {
    storageMap.set(key, String(val));
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

describe('useLeagueStore (Agnostic League Coordinator)', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    setActivePinia(createPinia());
  });

  it('defaults to champs-8ball-10pt and switches kits dynamically', () => {
    const store = useLeagueStore();
    expect(store.activeKitId).toBe('champs-8ball-10pt');
    expect(store.activeKit.name).toContain("Champ's");

    const ok = store.setLeagueKit('bca-8ball-standard');
    expect(ok).toBe(true);
    expect(store.activeKitId).toBe('bca-8ball-standard');
    expect(store.activeKit.scoringModel).toBe('10_POINT_MUST');
    expect(store.activeKit.playersPerLineup).toBe(4);
    expect(localStorage.getItem('tablerun_active_league_kit_id')).toBe('bca-8ball-standard');
  });

  it('rejects unknown kit IDs cleanly', () => {
    const store = useLeagueStore();
    expect(store.setLeagueKit('non-existent-kit')).toBe(false);
    expect(store.activeKitId).toBe('champs-8ball-10pt');
  });

  it('applies full GenericLeagueConfig via configureLeague and bridges runtime state', () => {
    registerLeagueKit({
      id: 'apa-test-kit',
      name: 'APA Test 8-Ball',
      shortLabel: 'APA 8-Ball',
      sportId: 'billiards',
      discipline: '8-BALL',
      version: '1.0.0',
      description: 'APA 8-ball 5v5 race-to-points format.',
      roundsPerMatch: 5,
      playersPerLineup: 5,
      scoringModel: 'RACE_POINTS',
      handicapFormula: 'PER_RACK_RACE',
      defaultSeasonWeeks: 16,
      tableRange: { min: 2, max: 10 },
      enforceByeNoTable: true,
      financials: {
        cashOnly: false,
        weeklyTeamFee: 50,
        playerStartFee: 25,
        subFirstPlayFee: 10,
        tableFee: 5,
      },
    });

    const store = useLeagueStore();
    store.configureLeague({
      leagueId: 'thursday-apa-2026',
      kitId: 'apa-test-kit',
      leagueName: 'Thursday Night APA',
      channelId: 'apa-thursday-downtown',
      teamCount: 4,
      tableCount: 6,
      seasonStartDate: '2026-09-10',
    });

    expect(store.activeKitId).toBe('apa-test-kit');
    expect(store.activeLeagueName).toBe('Thursday Night APA');
    expect(store.venueTableCount).toBe(6);

    // Verify persistence across fresh Pinia instance
    setActivePinia(createPinia());
    const reloaded = useLeagueStore();
    expect(reloaded.activeKitId).toBe('apa-test-kit');
    expect(reloaded.activeLeagueName).toBe('Thursday Night APA');

    reloaded.resetLeagueConfig();
    expect(reloaded.activeKitId).toBe('champs-8ball-10pt');
    expect(reloaded.activeLeagueConfig).toBeNull();
  });
});
