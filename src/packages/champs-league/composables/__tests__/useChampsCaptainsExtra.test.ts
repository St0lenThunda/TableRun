/**
 * @file useChampsCaptainsExtra.test.ts
 * @description Unit tests for useChampsCaptains composable (claim, proposeGuardChange, approveGuardChange, rejectGuardChange).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsCaptains } from '../useChampsCaptains';
import { useChampsLeagueStore } from '../../stores/champsLeagueStore';

describe('useChampsCaptains', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('claims captains and handles Changing of the Guard propose/approve/reject lifecycle', () => {
    const store = useChampsLeagueStore();
    store.loadDemoSheet();

    const cap = useChampsCaptains();
    cap.claim('home', 'Home Cap');
    cap.claim('away', 'Away Cap');
    expect(cap.areCaptainsConnected.value).toBe(true);
    expect(cap.homeCaptain.value?.name).toBe('Home Cap');
    expect(cap.awayCaptain.value?.name).toBe('Away Cap');

    expect(cap.approveGuardChange('home')).toBe(false);

    cap.proposeGuardChange('home', 'New Home Cap', 'Early shift');
    expect(cap.isGuardPending.value).toBe(true);

    expect(cap.approveGuardChange('home', 'Home Cap', 'sig-h')).toBe(false);
    expect(cap.approveGuardChange('away', 'Away Cap', 'sig-a')).toBe(true);
    expect(cap.isGuardPending.value).toBe(false);
    expect(cap.homeCaptain.value?.name).toBe('New Home Cap');
    expect(cap.guardAuditLog.value.length).toBeGreaterThan(0);

    cap.proposeGuardChange('away', 'Sub Away Cap');
    expect(cap.isGuardPending.value).toBe(true);
    cap.rejectGuardChange();
    expect(cap.isGuardPending.value).toBe(false);
  });
});
