/**
 * @file useChampsRoundLineups.test.ts
 * @description Unit tests for useChampsRoundLineups composable (propose, dual-captain approve, reject).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsRoundLineups } from '../useChampsRoundLineups';
import { useChampsLeagueStore } from '../../stores/champsLeagueStore';

describe('useChampsRoundLineups', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('proposes, approves via dual captains, and rejects round lineup changes', () => {
    const store = useChampsLeagueStore();
    store.loadDemoSheet();

    const rl = useChampsRoundLineups();
    expect(rl.isRoundProposalPending.value).toBe(false);
    expect(rl.approveRoundChange('home')).toBe(false);

    const r2Matchups = store.activeSheet.rounds[1].matchups;
    rl.proposeRoundChange(2, [r2Matchups[2], r2Matchups[1], r2Matchups[0]], 'Home Captain', 'Early departure');
    expect(rl.isRoundProposalPending.value).toBe(true);

    // Home approves -> still pending Away
    expect(rl.approveRoundChange('home', 'Home Cap', 'sig-h')).toBe(false);
    // Away approves -> applied!
    expect(rl.approveRoundChange('away', 'Away Cap', 'sig-a')).toBe(true);
    expect(rl.isRoundProposalPending.value).toBe(false);

    // Propose and reject
    rl.proposeRoundChange(3, store.activeSheet.rounds[2].matchups, 'Away Captain');
    expect(rl.isRoundProposalPending.value).toBe(true);
    rl.rejectRoundChange();
    expect(rl.isRoundProposalPending.value).toBe(false);
  });
});
