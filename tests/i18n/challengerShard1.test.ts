/**
 * @file challengerShard1.test.ts
 * @description Gate 2 Shard 1 adversarial & regression tests for intlify message compilation
 * across all 3,338 `en.json`/`es.json` keys, `ChampsScheduleMatrixView` rendering, and
 * device vs. `#display` locale separation edge cases.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import enCatalog from '../../src/locales/en.json';
import esCatalog from '../../src/locales/es.json';
import {
  DEVICE_LOCALE_STORAGE_KEY,
  TV_DISPLAY_LOCALE_STORAGE_KEY,
  i18n,
  readUrlLangParam,
  syncI18nLocale,
  type MessageKey,
} from '../../src/i18n';
import { useDisplayStore } from '../../src/stores/displayStore';
import {
  broadcastStateUpdate,
  handleIncomingMessage,
  initSyncService,
  resetSyncServiceForTesting,
} from '../../src/services/syncService';
import ChampsScheduleMatrixView from '../../src/packages/champs-league/components/ChampsScheduleMatrixView.vue';
import type { LeagueScheduleWeek } from '../../src/packages/champs-league/types';

function collectLeafEntries(obj: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      entries.push(...collectLeafEntries(val as Record<string, unknown>, path));
    } else {
      entries.push([path, String(val)]);
    }
  }
  return entries;
}

describe('Gate 2 Shard 1: Intlify Compilation & Locale Separation Edge Cases', () => {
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
      location: { hash: '', pathname: '/', search: '', origin: 'http://localhost:5173', href: 'http://localhost:5173/' },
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

  it('compiles and interpolates every key in en.json and es.json without vue-i18n SyntaxError', () => {
    const entries = collectLeafEntries(enCatalog as unknown as Record<string, unknown>);
    expect(entries.length).toBe(collectLeafEntries(esCatalog as unknown as Record<string, unknown>).length);

    const failures: Array<{ locale: string; key: string; error: string }> = [];

    for (const loc of ['en', 'es'] as const) {
      syncI18nLocale(loc);
      for (const [key, template] of entries) {
        const placeholders = [...new Set((template.match(/\{([a-zA-Z0-9_]+)\}/g) ?? []).map((m) => m.slice(1, -1)))];
        const params = Object.fromEntries(placeholders.map((p) => [p, `v_${p}`]));
        try {
          const out =
            placeholders.length > 0
              ? i18n.global.t(key as MessageKey, params)
              : i18n.global.t(key as MessageKey);
          expect(typeof out).toBe('string');
          expect(out.length).toBeGreaterThan(0);
        } catch (err) {
          failures.push({ locale: loc, key, error: err instanceof Error ? err.message : String(err) });
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('renders ChampsScheduleMatrixView with non-BYE fixtures in en and es without crashing', async () => {
    const sampleWeeks: LeagueScheduleWeek[] = [
      {
        weekNumber: 1,
        dateIso: '2026-10-06',
        fixtures: [
          {
            fixtureId: 'w1-t1',
            weekNumber: 1,
            dateIso: '2026-10-06',
            tableNumber: 1,
            homeTeamNumber: 1,
            homeTeamName: 'Rack Attack',
            awayTeamNumber: 2,
            awayTeamName: 'Cue Crew',
            isBye: false,
          },
        ],
      },
    ];

    for (const loc of ['en', 'es'] as const) {
      syncI18nLocale(loc);
      const app = createSSRApp({
        render: () =>
          h(ChampsScheduleMatrixView, {
            weeks: sampleWeeks,
            selectedTeamFilter: 'all',
            todayIso: '2026-10-06',
          }),
      });
      app.use(getActivePinia() ?? createPinia());
      app.use(i18n);

      const html = await renderToString(app);
      expect(html).toContain('Rack Attack');
      expect(html).toContain('Cue Crew');
    }
  });

  it('resolves #display?lang=es-MX and ignores unsupported #display?lang=fr without bleeding browser deviceLocale', () => {
    vi.stubGlobal('navigator', { language: 'es-MX' });
    setActivePinia(createPinia());

    window.location.search = '';
    window.location.hash = '#display?lang=fr';

    const displayStore = useDisplayStore();
    displayStore.initDisplayRoute();

    expect(displayStore.deviceLocale).toBe('es');
    expect(displayStore.urlLangOverride).toBeNull();
    expect(displayStore.isTvMode).toBe(true);
    // Unsupported ?lang=fr falls back to 'en' TV default, NOT personal browser deviceLocale ('es')
    expect(displayStore.effectiveLocale).toBe('en');
    expect(i18n.global.locale.value).toBe('en');

    // Hash query #display?lang=es-MX resolves to 'es' without touching device storage
    window.location.hash = '#display?lang=es-MX';
    window.dispatchEvent(new Event('hashchange'));
    expect(readUrlLangParam('', '#display?lang=es-MX')).toBe('es');
    expect(displayStore.effectiveLocale).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBeUndefined();

    // Switching from #display back to #player uses personal deviceLocale ('es')
    window.location.hash = '#player';
    window.dispatchEvent(new Event('hashchange'));
    expect(displayStore.isTvMode).toBe(false);
    expect(displayStore.isPlayerMode).toBe(true);
    expect(displayStore.effectiveLocale).toBe('es');
  });

  it('keeps local tvDisplayLocale and deviceLocale intact when remote STATE_UPDATE arrives', async () => {
    const posted: Array<{ data?: { displayLocale?: string } }> = [];
    class MockBroadcastChannel {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      postMessage(msg: { data?: { displayLocale?: string } }) {
        posted.push(msg);
      }
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }));

    const displayStore = useDisplayStore();
    displayStore.setTvDisplayLocale('es');
    displayStore.toggleTvMode(true);
    initSyncService();

    // Remote venue director broadcasts 'en'
    await handleIncomingMessage({
      type: 'STATE_UPDATE',
      senderId: 'remote-director',
      timestamp: '2026-12-26T05:50:00.000Z',
      data: {
        tournament: null,
        matches: [],
        players: [],
        tables: [],
        displayLocale: 'en',
      },
    });

    expect(displayStore.syncedVenueDisplayLocale).toBe('en');
    expect(displayStore.tvDisplayLocale).toBe('es');
    expect(displayStore.effectiveLocale).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();

    // Unconfigured phone does not broadcast displayLocale
    displayStore.setTvDisplayLocale(null);
    displayStore.setSyncedVenueDisplayLocale(null);
    posted.length = 0;
    await broadcastStateUpdate();
    expect(posted[0]?.data?.displayLocale).toBeUndefined();
  });
});
