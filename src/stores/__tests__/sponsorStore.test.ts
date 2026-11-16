/**
 * @file sponsorStore.test.ts
 * @description Unit tests for TableRun venue sponsorships, demo features, and asset rotation.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSponsorStore, PRESET_DEMO_SPONSORS } from '../sponsorStore';

describe('useSponsorStore', () => {
  let storeMock: Record<string, string> = {};
  let originalWindow: typeof globalThis.window;

  beforeEach(() => {
    setActivePinia(createPinia());
    storeMock = {};
    originalWindow = globalThis.window;

    const mockLocalStorage = {
      getItem: (key: string) => storeMock[key] ?? null,
      setItem: (key: string, value: string) => {
        storeMock[key] = value;
      },
      removeItem: (key: string) => {
        delete storeMock[key];
      },
      clear: () => {
        storeMock = {};
      },
    };

    globalThis.window = {
      location: { hash: '', pathname: '/', search: '' },
      localStorage: mockLocalStorage,
    } as unknown as Window & typeof globalThis;
    globalThis.localStorage = mockLocalStorage as unknown as Storage;
  });

  afterEach( () => {
    globalThis.window = originalWindow;
  } );

  it('initializes with empty sponsors and disabled demo mode by default', () => {
    const store = useSponsorStore();
    expect(store.sponsors).toEqual([]);
    expect(store.isDemoMode).toBe(false);
    expect(store.activeSponsors).toEqual([]);
  });

  it('loads demo sponsors when loadDemoSponsors is called', () => {
    const store = useSponsorStore();
    store.loadDemoSponsors();

    expect(store.sponsors.length).toBe(PRESET_DEMO_SPONSORS.length);
    expect(store.activeSponsors.length).toBe(PRESET_DEMO_SPONSORS.length);
    expect(store.sponsors[0].businessName).toBe("Fast Freddy's Cue Repair");
  });

  it('toggleDemoMode activates demo mode and automatically loads demo sponsors if empty', () => {
    const store = useSponsorStore();
    store.toggleDemoMode(true);

    expect(store.isDemoMode).toBe(true);
    expect(store.sponsors.length).toBeGreaterThan(0);
    expect(store.headerSponsors.length).toBeGreaterThan(0);
  });

  it('correctly filters sponsors by display zones', () => {
    const store = useSponsorStore();
    store.loadDemoSponsors();

    // Zone 'ALL' matches all surface filters
    expect(store.headerSponsors.length).toBeGreaterThanOrEqual(1);
    expect(store.gridCardSponsors.length).toBeGreaterThanOrEqual(1);
    expect(store.tickerSponsors.length).toBeGreaterThanOrEqual(1);
    expect(store.playerPortalSponsors.length).toBeGreaterThanOrEqual(1);
  });

  it('adds, updates, toggles and deletes a sponsor correctly', () => {
    const store = useSponsorStore();
    const created = store.addSponsor({
      businessName: "Dave's Custom Shafts",
      tagline: 'Carbon fiber performance shafts',
      category: 'CUSTOM_CUES',
      zone: 'TV_HEADER',
      durationSeconds: 15,
      isActive: true,
    });

    expect(store.sponsors.length).toBe(1);
    expect(created.businessName).toBe("Dave's Custom Shafts");

    // Toggle active
    store.toggleSponsorActive(created.id);
    expect(store.sponsors[0].isActive).toBe(false);
    expect(store.activeSponsors.length).toBe(0);

    // Update
    store.updateSponsor(created.id, { tagline: 'Updated tagline' });
    expect(store.sponsors[0].tagline).toBe('Updated tagline');

    // Delete
    store.deleteSponsor(created.id);
    expect(store.sponsors.length).toBe(0);
  });

  it('cycles active sponsor rotation when rotateNext is called', () => {
    const store = useSponsorStore();
    store.loadDemoSponsors();

    const firstHeader = store.activeHeaderSponsor;
    expect(firstHeader).not.toBeNull();

    store.rotateNext('TV_HEADER');
    // Rotation advances index without crashing
    expect(store.activeHeaderSponsor).not.toBeNull();
  });
});
