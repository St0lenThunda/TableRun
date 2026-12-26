/**
 * @file calcuttaAddonGate.test.ts
 * @description Unit tests for the separately purchased Calcutta Auction addon gate and Demo Mode.
 *
 * Verified Invariants:
 * - Calcutta is never free by default (even for Champ's North) unless `calcuttaEnabled === true` and status is active.
 * - Owner-authenticated sessions are always entitled.
 * - Demo mode seeds sample auction lots for interactive preview without overwriting persisted storage.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { evaluateVenueCalcuttaEntitlement } from '../../engine/license/licenseGuard';
import { useOwnerStore } from '../ownerStore';
import { useCalcuttaStore } from '../calcuttaStore';

describe('Calcutta Auction Addon Gate & Demo Mode', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setActivePinia(createPinia());
  });

  it('denies free access by default and grants access only when calcuttaEnabled is true and active', () => {
    expect(
      evaluateVenueCalcuttaEntitlement({
        activeVenue: { id: 'venue-champs-billiards', slug: 'champs-billiards', leagueEnabled: true, subscriptionStatus: 'LIFETIME' },
      }),
    ).toBe(false);

    expect(
      evaluateVenueCalcuttaEntitlement({
        activeVenue: { slug: 'southside', calcuttaEnabled: true, subscriptionStatus: 'PAST_DUE' },
      }),
    ).toBe(false);

    expect(
      evaluateVenueCalcuttaEntitlement({
        activeVenue: { slug: 'southside', calcuttaEnabled: true, subscriptionStatus: 'ACTIVE' },
      }),
    ).toBe(true);

    expect(
      evaluateVenueCalcuttaEntitlement({
        activeVenue: null,
        isOwnerAuthenticated: true,
      }),
    ).toBe(true);
  });

  it('gates calcuttaStore.canOperate behind entitlement and supports sandboxed Demo Mode', async () => {
    const owner = useOwnerStore();
    const calcutta = useCalcuttaStore();

    expect(owner.isCalcuttaEntitled).toBe(false);
    expect(calcutta.isEntitled).toBe(false);
    expect(calcutta.canOperate).toBe(false);

    // Enable Demo Mode
    calcutta.toggleDemoMode(true);
    expect(calcutta.isDemoMode).toBe(true);
    expect(calcutta.canOperate).toBe(true);
    expect(calcutta.lots.length).toBeGreaterThanOrEqual(6);

    // Exit Demo Mode restores clean state
    calcutta.toggleDemoMode(false);
    expect(calcutta.isDemoMode).toBe(false);
    expect(calcutta.canOperate).toBe(false);
    expect(calcutta.lots).toHaveLength(0);

    // Purchasing addon on active venue unlocks live Calcutta
    await owner.updateVenue(owner.activeVenueId, { calcuttaEnabled: true, subscriptionStatus: 'ACTIVE' });
    expect(owner.isCalcuttaEntitled).toBe(true);
    expect(calcutta.canOperate).toBe(true);
  });
});
