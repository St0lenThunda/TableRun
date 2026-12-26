/**
 * @file phase1DisplayAndPlayer.test.ts
 * @description Milestone 2 (Phase 1) black-box i18n acceptance tests for `#display` Bar TV
 * and `#player` Portal. Verifies English/Spanish SSR rendering with zero missing-key warnings,
 * shared `glossary.*` terms, `?lang=es#display` & venue/display locale isolation,
 * `BarTvDisplay.handleScreenPaired()` `?lang=` preservation, `>= 44x44px` touch targets,
 * strict `< 500` line limits, and clean `--isolate=false` teardown.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import esCatalog from '../../src/locales/es.json';
import {
  i18n,
  syncI18nLocale,
  readUrlLangParam,
  DEVICE_LOCALE_STORAGE_KEY,
  TV_DISPLAY_LOCALE_STORAGE_KEY,
} from '../../src/i18n';
import { useBracketStore } from '../../src/stores/bracketStore';
import { useTableStore } from '../../src/stores/tableStore';
import { useDisplayStore } from '../../src/stores/displayStore';
import { useSponsorStore } from '../../src/stores/sponsorStore';
import { useSport } from '../../src/sports/useSport';
import LanguageSelector from '../../src/components/common/LanguageSelector.vue';
import BarTvDisplay from '../../src/components/display/BarTvDisplay.vue';
import TvPairingScreen from '../../src/components/display/TvPairingScreen.vue';
import TvTableCard from '../../src/components/display/TvTableCard.vue';
import TvLeagueScoreboard from '../../src/components/display/TvLeagueScoreboard.vue';
import TvDiagnosticModal from '../../src/components/display/TvDiagnosticModal.vue';
import TvChampionSpotlight from '../../src/components/display/TvChampionSpotlight.vue';
import TvOnDeckQueue from '../../src/components/display/TvOnDeckQueue.vue';
import TvSponsorCard from '../../src/components/display/TvSponsorCard.vue';
import TvSponsorTicker from '../../src/components/display/TvSponsorTicker.vue';
import TvTournamentQrDock from '../../src/components/display/TvTournamentQrDock.vue';
import StickClaimScreen from '../../src/components/display/StickClaimScreen.vue';
import StickLockScreen from '../../src/components/display/StickLockScreen.vue';
import StickRequiredScreen from '../../src/components/display/StickRequiredScreen.vue';
import PlayerPortalView from '../../src/components/player/PlayerPortalView.vue';
import PlayerHeader from '../../src/components/player/PlayerHeader.vue';
import PlayerFinderCard from '../../src/components/player/PlayerFinderCard.vue';
import PlayerBracketView from '../../src/components/player/PlayerBracketView.vue';
import PlayerChannelConnectCard from '../../src/components/player/PlayerChannelConnectCard.vue';
import PlayerSponsorBanner from '../../src/components/player/PlayerSponsorBanner.vue';
import type { TournamentVictorySummary } from '../../src/engine/payout/victorySummary';
import type { Match } from '../../src/types/bracket';

async function renderComponentHtml(
  component: Parameters<typeof h>[0],
  props: Record<string, unknown> = {},
  withPlugin = true,
): Promise<string> {
  const app = createSSRApp({
    render: () => h(component, props),
  });
  app.use(getActivePinia() ?? createPinia());
  if (withPlugin) {
    app.use(i18n);
  }
  return renderToString(app);
}

function attachMissingKeySpies() {
  const missingSpy = vi.fn();
  i18n.global.setMissingHandler(missingSpy);
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  return {
    assertZeroMissingKeys() {
      expect(missingSpy).not.toHaveBeenCalled();
      const missingWarns = warnSpy.mock.calls.filter((args) =>
        args.some((a) => {
          const text = String(a);
          return text.includes('Not found') || text.includes('vue-i18n') || text.includes('[intlify]');
        }),
      );
      expect(missingWarns).toEqual([]);
    },
  };
}

describe('Phase 1 i18n: #display Bar TV & #player Portal', () => {
  let storageMap: Map<string, string>;

  beforeEach(() => {
    storageMap = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storageMap.set(k, String(v));
      },
      removeItem: (k: string) => {
        storageMap.delete(k);
      },
      clear: () => storageMap.clear(),
    });
    vi.stubGlobal('navigator', { language: 'en-US' });
    setActivePinia(createPinia());
    syncI18nLocale('en');
  });

  afterEach(() => {
    i18n.global.setMissingHandler(null);
    syncI18nLocale('en');
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = 'en';
    }
    storageMap.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders #display components in English and Spanish with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(true);
    displayStore.setTvDisplayLocale('en');

    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);
    const tableStore = useTableStore();
    await tableStore.initTables();
    const sponsorStore = useSponsorStore();
    sponsorStore.toggleDemoMode(true);

    const sampleMatch: Match = {
      id: 'm-live-1',
      code: 'W1-M1',
      round: 1,
      bracketType: 'WINNERS',
      matchNumber: 1,
      status: 'IN_PROGRESS',
      tableId: 't1',
      winnerId: null,
      nextMatchId: null,
      loserNextMatchId: null,
      player1: {
        player: { id: 'p1', name: 'Alice', seed: 1, fargoRate: 620 },
        score: 3,
        raceTo: 5,
        isWinner: false,
      },
      player2: {
        player: { id: 'p2', name: 'Bob', seed: 2, fargoRate: 590 },
        score: 2,
        raceTo: 5,
        isWinner: false,
      },
    };

    const sampleVictory: TournamentVictorySummary = {
      isCompleted: true,
      isChop: false,
      headline: 'TOURNAMENT CHAMPION',
      subheadline: 'Official Bracket Victory',
      tournamentName: 'Friday Night 9-Ball',
      disciplineLabel: '9-BALL',
      finalScoreline: 'Final: Alice 5–3 Bob',
      playerCount: 8,
      netPrizePurse: 400,
      dateLabel: 'Dec 26, 2026',
      honorees: [
        { roleLabel: '1ST PLACE • CHAMPION', playerName: 'Alice', seed: 1, amount: 250, tone: 'gold' },
        { roleLabel: '2ND PLACE', playerName: 'Bob', seed: 2, amount: 150, tone: 'silver' },
      ],
    };

    const sampleSponsor = sponsorStore.activeSponsors[0];

    // English #display checks
    const barEn = await renderComponentHtml(BarTvDisplay);
    expect(barEn).toContain('9-Ball');
    expect(barEn).toContain('Pair');
    expect(barEn).toContain('Exit');
    expect(barEn).toContain('role="group"');

    const pairEn = await renderComponentHtml(TvPairingScreen);
    expect(pairEn).toContain('Pair This Screen');
    expect(pairEn).toContain('Launch Demo Scoreboard');

    const tableOpenEn = await renderComponentHtml(TvTableCard, {
      table: { id: 't1', tableNumber: 1, name: 'Table 1', size: '9ft', status: 'OPEN', currentMatchId: null },
      match: null,
    });
    expect(tableOpenEn).toContain('TABLE 1');
    expect(tableOpenEn).toContain('OPEN TABLE');

    const tableLiveEn = await renderComponentHtml(TvTableCard, {
      table: { id: 't1', tableNumber: 1, name: 'Table 1', size: '9ft', status: 'IN_MATCH', currentMatchId: 'm-live-1' },
      match: sampleMatch,
    });
    expect(tableLiveEn).toContain('LIVE • W1-M1');
    expect(tableLiveEn).toContain('WINNERS BRACKET • ROUND 1');
    expect(tableLiveEn).toContain('Race to 5');

    const leagueEn = await renderComponentHtml(TvLeagueScoreboard);
    expect(leagueEn).toContain('ACTIVE TABLES');

    const diagEn = await renderComponentHtml(TvDiagnosticModal, { isOpen: true });
    expect(diagEn).toContain('Display Telemetry &amp; Diagnostics');
    expect(diagEn).toContain('Bar TV Language');

    const spotlightEn = await renderComponentHtml(TvChampionSpotlight, { summary: sampleVictory });
    expect(spotlightEn).toContain('TOURNAMENT CHAMPION');
    expect(spotlightEn).toContain('9-Ball');

    // Spanish #display checks
    displayStore.setTvDisplayLocale('es');

    const barEs = await renderComponentHtml(BarTvDisplay);
    expect(barEs).toContain('Bola 9');
    expect(barEs).toContain('Vincular');
    expect(barEs).toContain('Salir');

    const pairEs = await renderComponentHtml(TvPairingScreen);
    expect(pairEs).toContain('Vincular Esta Pantalla');
    expect(pairEs).toContain('Abrir Marcador de Demostración');

    const tableOpenEs = await renderComponentHtml(TvTableCard, {
      table: { id: 't1', tableNumber: 1, name: 'Table 1', size: '9ft', status: 'OPEN', currentMatchId: null },
      match: null,
    });
    expect(tableOpenEs).toContain('MESA 1');
    expect(tableOpenEs).toContain('MESA ABIERTA');

    const tableLiveEs = await renderComponentHtml(TvTableCard, {
      table: { id: 't1', tableNumber: 1, name: 'Table 1', size: '9ft', status: 'IN_MATCH', currentMatchId: 'm-live-1' },
      match: sampleMatch,
    });
    expect(tableLiveEs).toContain('EN VIVO • W1-M1');
    expect(tableLiveEs).toContain('LLAVE GANADORES • RONDA 1');
    expect(tableLiveEs).toContain('Carrera a 5');

    const leagueEs = await renderComponentHtml(TvLeagueScoreboard);
    expect(leagueEs).toContain('MESAS ACTIVAS');
    expect(leagueEs).toContain('Rack 1');

    const diagEs = await renderComponentHtml(TvDiagnosticModal, { isOpen: true });
    expect(diagEs).toContain('Telemetría y Diagnóstico de Pantalla');
    expect(diagEs).toContain('Idioma del TV del Bar');

    const spotlightEs = await renderComponentHtml(TvChampionSpotlight, { summary: sampleVictory });
    expect(spotlightEs).toContain('CAMPEÓN DEL TORNEO');
    expect(spotlightEs).toContain('Bola 9');

    const queueEs = await renderComponentHtml(TvOnDeckQueue, { queuedMatches: [] });
    expect(queueEs).toContain('EN TURNO / ESPERA');

    const sponsorCardEs = await renderComponentHtml(TvSponsorCard, { sponsor: sampleSponsor });
    expect(sponsorCardEs).toContain('PATROCINADOR OFICIAL');

    const tickerEs = await renderComponentHtml(TvSponsorTicker);
    expect(tickerEs).toContain('PATROCINADOR DEL LOCAL');

    const qrEs = await renderComponentHtml(TvTournamentQrDock);
    expect(qrEs).toContain('Conectar al Torneo');

    const stickClaimEs = await renderComponentHtml(StickClaimScreen);
    expect(stickClaimEs).toContain('Escanea para Configurar Esta Pantalla');

    const stickLockEs = await renderComponentHtml(StickLockScreen);
    expect(stickLockEs).toContain('Pantalla TableRun Bloqueada');

    const stickReqEs = await renderComponentHtml(StickRequiredScreen);
    expect(stickReqEs).toContain('Se Requiere Stick TV TableRun');

    tracker.assertZeroMissingKeys();
  });

  it('renders #player components in English and Spanish (unpaired & active tournament) with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('en');

    // Empty / unpaired #player portal
    const headerEn = await renderComponentHtml(PlayerHeader, {}, false);
    expect(headerEn).toContain('8-Ball');
    expect(headerEn).toContain('Race to 3');
    expect(headerEn).toContain('role="group"');

    const portalUnpairedEn = await renderComponentHtml(PlayerPortalView);
    expect(portalUnpairedEn).toContain('Connect to Live Tournament');

    const finderEn = await renderComponentHtml(PlayerFinderCard);
    expect(finderEn).toContain('Find Your Match');

    displayStore.setDeviceLocale('es');
    const headerEs = await renderComponentHtml(PlayerHeader, {}, false);
    expect(headerEs).toContain('Bola 8');
    expect(headerEs).toContain('Carrera a 3');
    expect(headerEs).toContain('role="group"');

    const portalUnpairedEs = await renderComponentHtml(PlayerPortalView);
    expect(portalUnpairedEs).toContain('Conectar al Torneo en Vivo');

    const finderEs = await renderComponentHtml(PlayerFinderCard);
    expect(finderEs).toContain('Encuentra Tu Encuentro');

    const bracketEs = await renderComponentHtml(PlayerBracketView);
    expect(bracketEs).toContain('No se encontraron encuentros');

    const connectEs = await renderComponentHtml(PlayerChannelConnectCard);
    expect(connectEs).toContain('Conectar a Llave en Vivo');

    const bannerEs = await renderComponentHtml(PlayerSponsorBanner);
    expect(bannerEs).toContain('DESTACADO DE LIGA');

    // Active tournament #player portal in both EN and ES
    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '10-BALL', 5);
    const tableStore = useTableStore();
    await tableStore.initTables();

    displayStore.setDeviceLocale('en');
    const portalActiveEn = await renderComponentHtml(PlayerPortalView);
    expect(portalActiveEn).toContain('10-Ball');
    expect(portalActiveEn).toContain('Race to 5');
    expect(portalActiveEn).toContain('Find Your Match');
    expect(portalActiveEn).toContain('Active Tables');
    expect(portalActiveEn).toContain('On Deck');
    expect(portalActiveEn).toContain('Winners');

    displayStore.setDeviceLocale('es');
    const portalActiveEs = await renderComponentHtml(PlayerPortalView);
    expect(portalActiveEs).toContain('Bola 10');
    expect(portalActiveEs).toContain('Carrera a 5');
    expect(portalActiveEs).toContain('Encuentra Tu Encuentro');
    expect(portalActiveEs).toContain('Mesas Activas');
    expect(portalActiveEs).toContain('En Turno');
    expect(portalActiveEs).toContain('Llave Ganadores');

    tracker.assertZeroMissingKeys();
  });

  it('surfaces shared glossary.* Spanish terms in rendered #display/#player views and useSport()', async () => {
    const tracker = attachMissingKeySpies();
    const { term, targetPhrase, disciplineLabel, assignedVenueLabel, brand } = useSport();

    syncI18nLocale('en');
    expect(term('venue', 1)).toBe('Table');
    expect(term('venue', 4)).toBe('Tables');
    expect(term('scoreUnit', 1)).toBe('Rack');
    expect(targetPhrase(5)).toBe('Race to 5');
    expect(disciplineLabel('8-BALL')).toBe('8-Ball');
    expect(assignedVenueLabel.value).toBe('Assigned Table');
    expect(brand.value.title).toBe('TableRun · Billiards');

    syncI18nLocale('es');
    expect(term('venue', 1)).toBe('Mesa');
    expect(term('venue', 4)).toBe('Mesas');
    expect(term('scoreUnit', 1)).toBe('Rack');
    expect(targetPhrase(5)).toBe('Carrera a 5');
    expect(disciplineLabel('8-BALL')).toBe('Bola 8');
    expect(disciplineLabel('9-BALL')).toBe('Bola 9');
    expect(disciplineLabel('10-BALL')).toBe('Bola 10');
    expect(assignedVenueLabel.value).toBe('Mesa Asignada');
    expect(brand.value.title).toBe('TableRun · Billar');

    // Canonical shared Spanish glossary entries
    expect(esCatalog.glossary).toMatchObject({
      eightBall: 'Bola 8',
      nineBall: 'Bola 9',
      tenBall: 'Bola 10',
      ballInHand: 'Bola en Mano',
      breakAndRun: 'Saque y Corrida',
      calcutta: 'Calcutta',
      rack: 'Rack',
      racks: 'Racks',
      pushOut: 'Push-Out',
      safety: 'Defensa',
      hillHill: 'Hill-Hill (Al Límite)',
    });

    // Verify rendered Spanish views resolve glossary terms via formatDisciplineLabel & glossary.rack
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '10-BALL', 5);
    displayStore.toggleTvMode(true);
    displayStore.setTvDisplayLocale('es');

    const barTenBallEs = await renderComponentHtml(BarTvDisplay);
    expect(barTenBallEs).toContain('Bola 10');

    const diagTenBallEs = await renderComponentHtml(TvDiagnosticModal, { isOpen: true });
    expect(diagTenBallEs).toContain('Bola 10');

    const leagueRackEs = await renderComponentHtml(TvLeagueScoreboard);
    expect(leagueRackEs).toContain('Rack 1');

    displayStore.togglePlayerMode(true);
    displayStore.setDeviceLocale('es');
    const playerTenBallEs = await renderComponentHtml(PlayerHeader);
    expect(playerTenBallEs).toContain('Bola 10');

    tracker.assertZeroMissingKeys();
  });

  it('isolates ?lang=es#display and venue/display locale from tablerun_device_locale, and preserves ?lang=es on BarTvDisplay pair redirect', async () => {
    const target = new EventTarget();
    vi.stubGlobal('window', {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
      location: { origin: 'http://localhost', search: '?lang=es', hash: '#display', pathname: '/' },
      history: { replaceState: vi.fn() },
      innerWidth: 1920,
      innerHeight: 1080,
      screen: { width: 1920, height: 1080 },
      devicePixelRatio: 1,
    });

    const displayStore = useDisplayStore();
    displayStore.initDisplayRoute();
    expect(displayStore.isTvMode).toBe(true);
    expect(displayStore.effectiveLocale).toBe('es');
    expect(i18n.global.locale.value).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(displayStore.deviceLocale).toBe('en');

    const pairedDisplayEs = await renderComponentHtml(BarTvDisplay);
    expect(pairedDisplayEs).toContain('Vincular Esta Pantalla');

    // Clear URL override and test venue/display setting independence
    window.location.search = '';
    window.location.hash = '#display';
    window.dispatchEvent(new Event('hashchange'));

    displayStore.setSyncedVenueDisplayLocale('es');
    expect(displayStore.effectiveLocale).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();
    expect(displayStore.deviceLocale).toBe('en');

    displayStore.setTvDisplayLocale('es');
    expect(storageMap.get(TV_DISPLAY_LOCALE_STORAGE_KEY)).toBe('es');
    expect(storageMap.get(DEVICE_LOCALE_STORAGE_KEY)).toBeUndefined();

    // Navigating to #player must use personal deviceLocale ('en'), unaffected by venue/TV display locale
    displayStore.togglePlayerMode(true);
    expect(displayStore.effectiveLocale).toBe('en');
    expect(i18n.global.locale.value).toBe('en');
    const playerHtml = await renderComponentHtml(PlayerHeader);
    expect(playerHtml).toContain('8-Ball');

    // Verify BarTvDisplay.handleScreenPaired preserves ?lang=es across search or hash queries
    expect(readUrlLangParam('?lang=es', '#display')).toBe('es');
    expect(readUrlLangParam('', '#display?lang=es')).toBe('es');
    const barSource = readFileSync(
      resolve(process.cwd(), 'src/components/display/BarTvDisplay.vue'),
      'utf-8',
    );
    expect(barSource).toContain('readUrlLangParam(window.location.search, window.location.hash)');
    expect(barSource).toContain('const langQuery = activeLang ? `&lang=${encodeURIComponent(activeLang)}` : \'\'');
    expect(barSource).toContain('?channel=${encodeURIComponent(channel)}${feedQuery}${langQuery}#display');
  });

  it('enforces >=44x44px touch targets on language controls and <500 lines on all display and player .vue files', async () => {
    const langSelectorSource = readFileSync(
      resolve(process.cwd(), 'src/components/common/LanguageSelector.vue'),
      'utf-8',
    );
    expect(langSelectorSource).toContain('min-width: 44px;');
    expect(langSelectorSource).toContain('min-height: 44px;');

    const selectorHtml = await renderComponentHtml(LanguageSelector, { scope: 'device', compact: true });
    expect(selectorHtml).toContain('role="group"');
    expect(selectorHtml).toContain('lang-btn');
    expect(selectorHtml).toContain('aria-pressed="true"');

    const barSource = readFileSync(
      resolve(process.cwd(), 'src/components/display/BarTvDisplay.vue'),
      'utf-8',
    );
    expect(barSource).toContain('<LanguageSelector scope="display" compact />');

    const headerSource = readFileSync(
      resolve(process.cwd(), 'src/components/player/PlayerHeader.vue'),
      'utf-8',
    );
    expect(headerSource).toContain('<LanguageSelector scope="device" compact />');
    expect(headerSource).toContain('min-width: 44px;');
    expect(headerSource).toContain('min-height: 44px;');

    const finderSource = readFileSync(
      resolve(process.cwd(), 'src/components/player/PlayerFinderCard.vue'),
      'utf-8',
    );
    expect(finderSource).toContain('min-height: 44px;');

    const dirs = ['src/components/display', 'src/components/player'];
    for (const dir of dirs) {
      const fullDir = resolve(process.cwd(), dir);
      const vueFiles = readdirSync(fullDir).filter((f) => f.endsWith('.vue'));
      expect(vueFiles.length).toBeGreaterThan(0);
      for (const file of vueFiles) {
        const lineCount = readFileSync(resolve(fullDir, file), 'utf-8').split('\n').length;
        expect(lineCount, `${dir}/${file} exceeded 500 lines (${lineCount})`).toBeLessThan(500);
      }
    }
  });
});
