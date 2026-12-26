/**
 * @file localeResolution.test.ts
 * @description Tests device vs. `#display` Bar TV locale resolution, `?lang=` URL overrides,
 * `displayStore` reactivity, `syncService` non-clobbering propagation, and `devPurge` key registration.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import {
  DEVICE_LOCALE_STORAGE_KEY,
  TV_DISPLAY_LOCALE_STORAGE_KEY,
  i18n,
  normalizeLocale,
  readUrlLangParam,
  resolveDeviceLocale,
  resolveDisplayLocale,
  resolveEffectiveLocale,
  syncI18nLocale,
} from '../index';
import { useDisplayStore } from '../../stores/displayStore';
import {
  broadcastStateUpdate,
  handleIncomingMessage,
  initSyncService,
  resetSyncServiceForTesting,
} from '../../services/syncService';
import { KNOWN_TABLERUN_STORAGE_KEYS } from '../../utils/devPurge';

describe('Locale Separation, Display Store & Sync Service Integration', () => {
  let storageMap: Map<string, string>;

  beforeEach(() => {
    storageMap = new Map<string, string>();
    const mockStorage = {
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
      get length() {
        return storageMap.size;
      },
      key: (idx: number) => Array.from(storageMap.keys())[idx] ?? null,
    } as unknown as Storage;

    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('navigator', { language: 'en-US' });

    const target = new EventTarget();
    vi.stubGlobal('window', {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
      location: { hash: '', pathname: '/', search: '' },
      history: { replaceState: vi.fn() },
      innerWidth: 1280,
    });

    setActivePinia(createPinia());
    resetSyncServiceForTesting();
    syncI18nLocale('en');
  });

  afterEach(() => {
    resetSyncServiceForTesting();
    syncI18nLocale('en');
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('normalizes BCP-47 tags and parses ?lang= from search or hash queries', () => {
    expect(normalizeLocale('es')).toBe('es');
    expect(normalizeLocale('es-MX')).toBe('es');
    expect(normalizeLocale('ES_AR')).toBe('es');
    expect(normalizeLocale('en-GB')).toBe('en');
    expect(normalizeLocale('fr-FR')).toBeNull();
    expect(normalizeLocale('')).toBeNull();
    expect(normalizeLocale(null)).toBeNull();

    expect(readUrlLangParam('?lang=es', '#display')).toBe('es');
    expect(readUrlLangParam('', '#display?lang=es-MX')).toBe('es');
    expect(readUrlLangParam('?lang=en', '#display?lang=es')).toBe('en');
    expect(readUrlLangParam('?lang=fr', '#display')).toBeNull();
  });

  it('resolves personal device and #display TV precedence chains accurately', () => {
    expect(resolveDeviceLocale({ stored: 'es', navigatorLang: 'en-US' })).toBe('es');
    expect(resolveDeviceLocale({ stored: null, navigatorLang: 'es-ES' })).toBe('es');
    expect(resolveDeviceLocale({ stored: null, navigatorLang: 'fr-CA' })).toBe('en');

    expect(
      resolveDisplayLocale({ urlLang: 'es', tvDisplayLocale: 'en', venueDisplayLocale: 'en' }),
    ).toBe('es');
    expect(
      resolveDisplayLocale({ urlLang: null, tvDisplayLocale: 'es', venueDisplayLocale: 'en' }),
    ).toBe('es');
    expect(
      resolveDisplayLocale({ urlLang: null, tvDisplayLocale: null, venueDisplayLocale: 'es' }),
    ).toBe('es');
    expect(
      resolveDisplayLocale({ urlLang: null, tvDisplayLocale: null, venueDisplayLocale: null }),
    ).toBe('en');

    expect(
      resolveEffectiveLocale({
        isTvMode: false,
        deviceLocale: 'en',
        tvDisplayLocale: 'es',
        venueDisplayLocale: 'es',
        urlLang: 'es',
      }),
    ).toBe('en');

    expect(
      resolveEffectiveLocale({
        isTvMode: true,
        deviceLocale: 'en',
        tvDisplayLocale: null,
        venueDisplayLocale: 'es',
        urlLang: null,
      }),
    ).toBe('es');
  });

  it('handles ?lang=es#display without overwriting personal device or TV stick storage', () => {
    window.location.search = '?lang=es';
    window.location.hash = '#display';

    const displayStore = useDisplayStore();
    displayStore.initDisplayRoute();

    expect(displayStore.isTvMode).toBe(true);
    expect(displayStore.urlLangOverride).toBe('es');
    expect(displayStore.effectiveLocale).toBe('es');
    expect(i18n.global.locale.value).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBeUndefined();

    // Navigating away from #display restores personal deviceLocale
    window.location.search = '';
    window.location.hash = '#bracket';
    window.dispatchEvent(new Event('hashchange'));

    expect(displayStore.isTvMode).toBe(false);
    expect(displayStore.effectiveLocale).toBe('en');
    expect(i18n.global.locale.value).toBe('en');
  });

  it('keeps setTvDisplayLocale and setDeviceLocale isolated and persists distinct keys', () => {
    const displayStore = useDisplayStore();

    displayStore.setTvDisplayLocale('es');
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(displayStore.deviceLocale).toBe('en');

    displayStore.toggleTvMode(true);
    expect(displayStore.effectiveLocale).toBe('es');
    expect(i18n.global.locale.value).toBe('es');

    displayStore.toggleTvMode(false);
    expect(displayStore.effectiveLocale).toBe('en');
    expect(i18n.global.locale.value).toBe('en');

    displayStore.setDeviceLocale('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBe('es');
    expect(displayStore.effectiveLocale).toBe('es');

    displayStore.setTvDisplayLocale(null);
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBe('es');
  });

  it('prevents unconfigured phones from clobbering venue displayLocale and syncs remote displayLocale cleanly', async () => {
    const postedMessages: Array<{ data?: { displayLocale?: string } }> = [];
    class MockBroadcastChannel {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      postMessage(msg: { data?: { displayLocale?: string } }) {
        postedMessages.push(msg);
      }
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }));

    const displayStore = useDisplayStore();
    initSyncService();

    // Unconfigured phone (tvDisplayLocale === null && syncedVenueDisplayLocale === null)
    // must NOT broadcast a default displayLocale: 'en'
    await broadcastStateUpdate();
    expect(postedMessages[0]?.data?.displayLocale).toBeUndefined();

    // Incoming STATE_UPDATE from venue sets syncedVenueDisplayLocale without clobbering tvDisplayLocale
    await handleIncomingMessage({
      type: 'STATE_UPDATE',
      senderId: 'venue-director-device',
      timestamp: '2026-12-26T05:00:00.000Z',
      data: {
        tournament: {
          id: 't-1',
          name: 'Friday Night 9-Ball',
          format: 'SINGLE_ELIMINATION',
          discipline: '9-BALL',
          defaultRaceTo: 5,
          handicapType: 'NONE',
          status: 'IN_PROGRESS',
          createdAt: '2026-12-26T05:00:00.000Z',
          updatedAt: '2026-12-26T05:00:00.000Z',
          championId: null,
          runnerUpId: null,
          thirdPlaceId: null,
        },
        matches: [],
        players: [],
        tables: [],
        displayLocale: 'es',
      },
    });

    expect(displayStore.syncedVenueDisplayLocale).toBe('es');
    expect(displayStore.tvDisplayLocale).toBeNull();
    expect(displayStore.deviceLocale).toBe('en');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBeUndefined();

    // Now when configured, broadcastStateUpdate includes displayLocale: 'es'
    await broadcastStateUpdate();
    const lastStateUpdate = postedMessages.filter((m) => m.data !== undefined).at(-1);
    expect(lastStateUpdate).toBeDefined();
    expect(lastStateUpdate?.data).toEqual(expect.objectContaining({ displayLocale: 'es' }));

    // Resetting syncedVenueDisplayLocale & tvDisplayLocale omits displayLocale completely
    displayStore.setSyncedVenueDisplayLocale(null);
    displayStore.setTvDisplayLocale(null);
    postedMessages.length = 0;
    await broadcastStateUpdate();
    const unconfiguredMsg = postedMessages[0];
    expect(unconfiguredMsg?.data?.displayLocale).toBeUndefined();
  });

  it('registers locale storage keys in devPurge KNOWN_TABLERUN_STORAGE_KEYS', () => {
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain(DEVICE_LOCALE_STORAGE_KEY);
    expect(KNOWN_TABLERUN_STORAGE_KEYS).toContain(TV_DISPLAY_LOCALE_STORAGE_KEY);
  });
});
