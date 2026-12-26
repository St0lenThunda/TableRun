/**
 * @file displayCalcuttaSponsorCoverage.test.ts
 * @description Additional branch & action coverage for displayStore, calcuttaStore, and sponsorStore.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useDisplayStore } from '../displayStore';
import { useCalcuttaStore } from '../calcuttaStore';
import { useSponsorStore } from '../sponsorStore';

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

describe('displayStore, calcuttaStore & sponsorStore extra coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    storageMap.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
    setActivePinia(createPinia());
  });

  it('handles displayStore routes, owner mode, and fullscreen toggle', async () => {
    const winListeners: Record<string, Array<() => void>> = {};
    const docListeners: Record<string, Array<() => void>> = {};
    const mockLocation = {
      search: '?feed=league',
      hash: '#display?feed=tournament',
      pathname: '/',
      href: 'http://localhost/',
    };
    const mockDocument = {
      fullscreenElement: null as unknown,
      documentElement: { requestFullscreen: vi.fn(async () => {}) },
      exitFullscreen: vi.fn(async () => {}),
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        if (!docListeners[ev]) docListeners[ev] = [];
        docListeners[ev].push(cb);
      }),
    };
    vi.stubGlobal('window', {
      location: mockLocation,
      innerWidth: 1200,
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        if (!winListeners[ev]) winListeners[ev] = [];
        winListeners[ev].push(cb);
      }),
    });
    vi.stubGlobal('document', mockDocument);
    vi.stubGlobal('history', { replaceState: vi.fn() });

    const display = useDisplayStore();
    display.initDisplayRoute();
    expect(display.isTvMode).toBe(true);
    expect(display.tvDisplayFeed).toBe('TOURNAMENT');

    mockLocation.hash = '#owner';
    winListeners.hashchange?.forEach((cb) => cb());
    expect(display.isOwnerMode).toBe(true);

    mockLocation.hash = '#floor';
    winListeners.hashchange?.forEach((cb) => cb());
    expect(display.mobileDirectorMode).toBe('FLOOR');

    mockLocation.hash = '#bracket';
    winListeners.hashchange?.forEach((cb) => cb());
    expect(display.mobileDirectorMode).toBe('BRACKET');

    mockLocation.hash = '#landing';
    winListeners.hashchange?.forEach((cb) => cb());
    expect(display.isLandingMode).toBe(true);

    display.toggleOwnerMode(true);
    expect(display.isOwnerMode).toBe(true);
    display.toggleOwnerMode(false);
    expect(display.isOwnerMode).toBe(false);

    await display.toggleFullscreen();
    expect(display.isFullscreen).toBe(true);
    mockDocument.fullscreenElement = {};
    await display.toggleFullscreen();
    expect(display.isFullscreen).toBe(false);
  });

  it('handles calcuttaStore navigation, disbursement toggles, config updates, and persistence', () => {
    const calcutta = useCalcuttaStore();
    calcutta.openModal('PAYOUTS');
    expect(calcutta.isModalOpen).toBe(true);
    expect(calcutta.activeTab).toBe('PAYOUTS');

    calcutta.updateConfig({ houseCutPercentage: 10 });
    expect(calcutta.config.houseCutPercentage).toBe(10);

    calcutta.toggleDisbursed(1);
    expect(calcutta.disbursedTierPlaces).toContain(1);
    calcutta.toggleDisbursed(1);
    expect(calcutta.disbursedTierPlaces).not.toContain(1);

    calcutta.lots = [
      { playerId: 'p1', playerName: 'A', seed: 1, status: 'UPCOMING', highestBid: 0, highestBidderName: '', playerEquity: 0 },
      { playerId: 'p2', playerName: 'B', seed: 2, status: 'UPCOMING', highestBid: 0, highestBidderName: '', playerEquity: 0 },
    ];
    calcutta.selectLot('p2');
    expect(calcutta.activeLotIndex).toBe(1);
    calcutta.previousLot();
    expect(calcutta.activeLotIndex).toBe(0);
    calcutta.closeModal();
    expect(calcutta.isModalOpen).toBe(false);

    // Reload from localStorage
    setActivePinia(createPinia());
    const reloaded = useCalcuttaStore();
    expect(reloaded.config.houseCutPercentage).toBe(10);
  });

  it('handles sponsorStore rotations and manager modal state', () => {
    const sponsor = useSponsorStore();
    sponsor.toggleDemoMode(true);

    expect(sponsor.activeHeaderSponsor).not.toBeNull();
    expect(sponsor.activeTickerSponsor).not.toBeNull();
    expect(sponsor.activeGridSponsor).not.toBeNull();
    expect(sponsor.activePlayerPortalSponsor).not.toBeNull();

    sponsor.rotateNext('TV_HEADER');
    sponsor.rotateNext('TV_TICKER');
    sponsor.rotateNext('TV_GRID_CARD');
    sponsor.rotateNext('PLAYER_PORTAL');

    sponsor.openManager('create');
    expect(sponsor.isManagerOpen).toBe(true);
    expect(sponsor.activeManagerTab).toBe('create');
    sponsor.closeManager();
    expect(sponsor.isManagerOpen).toBe(false);
  });
});
