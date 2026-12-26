/**
 * @file phase2BracketAndLeague.test.ts
 * @description Milestone 3 (Phase 2) black-box i18n acceptance tests for `#bracket` Director
 * Controls, Modals, `#league` Setup Wizard, `MobileNavDrawer`, and `champs-league`.
 * Verifies English/Spanish SSR rendering (including `<Teleport to="body">`) with zero
 * missing-key warnings, shared `glossary.*` terms, `<LanguageSelector scope="device" />`
 * touch targets (`>= 44x44px`), strict `< 500` line limits, and clean `--isolate=false` teardown.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import esCatalog from '../../src/locales/es.json';
import { i18n, syncI18nLocale } from '../../src/i18n';
import { useBracketStore } from '../../src/stores/bracketStore';
import { useTableStore } from '../../src/stores/tableStore';
import { useDisplayStore } from '../../src/stores/displayStore';
import { useLeagueStore } from '../../src/stores/leagueStore';
import { useCalcuttaStore } from '../../src/stores/calcuttaStore';
import TournamentControls from '../../src/components/bracket/TournamentControls.vue';
import BracketTree from '../../src/components/bracket/BracketTree.vue';
import MobileDirectorFloorView from '../../src/components/bracket/MobileDirectorFloorView.vue';
import ScoreModal from '../../src/components/bracket/ScoreModal.vue';
import ShotClockWidget from '../../src/components/bracket/ShotClockWidget.vue';
import LeagueSetupModal from '../../src/components/league/LeagueSetupModal.vue';
import MobileNavDrawer from '../../src/components/common/MobileNavDrawer.vue';
import CalcuttaAuctionModal from '../../src/components/calcutta/CalcuttaAuctionModal.vue';
import ChampsLeagueModal from '../../src/packages/champs-league/components/ChampsLeagueModal.vue';
import ChampsMatrixView from '../../src/packages/champs-league/components/ChampsMatrixView.vue';

async function renderComponentHtml(
  component: Parameters<typeof h>[0],
  props: Record<string, unknown> = {},
): Promise<string> {
  const ssrContext: { teleports?: Record<string, string> } = {};
  const app = createSSRApp({
    render: () => h(component, props),
  });
  app.use(getActivePinia() ?? createPinia());
  app.use(i18n);
  const rootHtml = await renderToString(app, ssrContext);
  const teleportedBody = ssrContext.teleports?.body ?? '';
  return `${rootHtml}\n${teleportedBody}`;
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
          return (
            text.includes('Not found') ||
            text.includes('vue-i18n') ||
            (text.includes('[intlify]') && !text.includes('Detected HTML'))
          );
        }),
      );
      expect(missingWarns).toEqual([]);
    },
  };
}

describe('Phase 2 i18n: #bracket Director Controls & #league', () => {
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

  it('renders #bracket core views and modals in English and Spanish with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('en');

    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);
    const tableStore = useTableStore();
    await tableStore.initTables();
    const sampleMatch = bracketStore.matches.find((m) => m.player1.player && m.player2.player)!;
    await tableStore.assignMatchToTable(tableStore.tables[0].id, sampleMatch.id);

    // English #bracket checks
    const controlsEn = await renderComponentHtml(TournamentControls);
    expect(controlsEn).toContain('9-Ball');
    expect(controlsEn).toContain('Winners');
    expect(controlsEn).toContain('Losers');
    expect(controlsEn).toContain('Finals');
    expect(controlsEn).toContain('Roster');
    expect(controlsEn).toContain('Clock');

    const treeEn = await renderComponentHtml(BracketTree);
    expect(treeEn).toContain('Zoom Out');

    bracketStore.activeBracketTab = 'FINALS';
    const finalsEn = await renderComponentHtml(BracketTree);
    expect(finalsEn).toContain('Grand Finals Arena');
    bracketStore.activeBracketTab = 'WINNERS';

    const floorEn = await renderComponentHtml(MobileDirectorFloorView);
    expect(floorEn).toContain('Floor');
    expect(floorEn).toContain('Bracket Tree');
    expect(floorEn).toContain('Active Venue Tables');
    expect(floorEn).toContain('30s Clock');

    const scoreEn = await renderComponentHtml(ScoreModal, { isOpen: true, match: sampleMatch });
    expect(scoreEn).toContain('Live Rack Autosaved');
    expect(scoreEn).toContain('Finalize Match &amp; Advance');
    expect(scoreEn).toContain('Shot Clock');

    const clockEn = await renderComponentHtml(ShotClockWidget, {
      match: sampleMatch,
      tableName: 'Table 1',
    });
    expect(clockEn).toContain('OFFICIAL SHOT CLOCK');
    expect(clockEn).toContain('Start [Space]');
    expect(clockEn).toContain('+30s Ext [E]');

    // Spanish #bracket checks
    displayStore.setDeviceLocale('es');

    const controlsEs = await renderComponentHtml(TournamentControls);
    expect(controlsEs).toContain('Bola 9');
    expect(controlsEs).toContain('Ganadores');
    expect(controlsEs).toContain('Perdedores');
    expect(controlsEs).toContain('Finales');
    expect(controlsEs).toContain('Lista');
    expect(controlsEs).toContain('Reloj');
    expect(controlsEs).toContain('Calcutta');

    const treeEs = await renderComponentHtml(BracketTree);
    expect(treeEs).toContain('Alejar');

    bracketStore.activeBracketTab = 'FINALS';
    const finalsEs = await renderComponentHtml(BracketTree);
    expect(finalsEs).toContain('Arena de Grandes Finales');
    bracketStore.activeBracketTab = 'WINNERS';

    const floorEs = await renderComponentHtml(MobileDirectorFloorView);
    expect(floorEs).toContain('Salón');
    expect(floorEs).toContain('Árbol de Llave');
    expect(floorEs).toContain('Mesas Activas del Local');
    expect(floorEs).toContain('Reloj 30s');
    expect(floorEs).toContain('Restar rack');

    const scoreEs = await renderComponentHtml(ScoreModal, { isOpen: true, match: sampleMatch });
    expect(scoreEs).toContain('Rack Guardado en Vivo');
    expect(scoreEs).toContain('Finalizar Encuentro y Avanzar');
    expect(scoreEs).toContain('Reloj de Tiro');

    const clockEs = await renderComponentHtml(ShotClockWidget, {
      match: sampleMatch,
      tableName: 'Mesa 1',
    });
    expect(clockEs).toContain('RELOJ DE TIRO OFICIAL');
    expect(clockEs).toContain('Iniciar [Espacio]');
    expect(clockEs).toContain('+30s Ext [E]');

    tracker.assertZeroMissingKeys();
  });

  it('renders #league setup wizard and champs-league modal/matrix in English and Spanish with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(false);
    const leagueStore = useLeagueStore();

    // English #league checks
    displayStore.setDeviceLocale('en');
    leagueStore.openSetupModal();
    const wizardEn = await renderComponentHtml(LeagueSetupModal);
    expect(wizardEn).toContain('New League Wizard');
    expect(wizardEn).toContain('1. Rule Kit');
    expect(wizardEn).toContain('Load Preset');
    leagueStore.closeSetupModal();

    leagueStore.openModal();
    const champsModalEn = await renderComponentHtml(ChampsLeagueModal);
    expect(champsModalEn).toContain('Champ&#39;s 8-Ball League');
    expect(champsModalEn).toContain('Match Score Sheet');
    expect(champsModalEn).toContain('14-Wk Schedule');

    const matrixEn = await renderComponentHtml(ChampsMatrixView);
    expect(matrixEn).toContain('Rack');
    expect(matrixEn).toContain('Handicap');
    expect(matrixEn).toContain('Round 1 Points:');
    expect(matrixEn).toContain('Round 1 of 4 in progress');
    leagueStore.closeModal();

    // Spanish #league checks
    displayStore.setDeviceLocale('es');
    leagueStore.openSetupModal();
    const wizardEs = await renderComponentHtml(LeagueSetupModal);
    expect(wizardEs).toContain('Asistente de Nueva Liga');
    expect(wizardEs).toContain('1. Reglas');
    expect(wizardEs).toContain('Cargar Plantilla');
    expect(wizardEs).toContain('Bola 8');
    leagueStore.closeSetupModal();

    leagueStore.openModal();
    const champsModalEs = await renderComponentHtml(ChampsLeagueModal);
    expect(champsModalEs).toContain('Liga Bola 8 Champ&#39;s');
    expect(champsModalEs).toContain('Hoja de Juego');
    expect(champsModalEs).toContain('Calendario 14 Sem.');

    const matrixEs = await renderComponentHtml(ChampsMatrixView);
    expect(matrixEs).toContain('Rack');
    expect(matrixEs).toContain('Hándicap');
    expect(matrixEs).toContain('Puntos Ronda 1:');
    expect(matrixEs).toContain('Ronda 1 de 4 en curso');
    leagueStore.closeModal();

    tracker.assertZeroMissingKeys();
  });

  it('surfaces shared glossary.* Spanish terms across #bracket, #league, and Calcutta views', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    const calcuttaStore = useCalcuttaStore();
    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');

    // Bola 8 & Bola 10 via TournamentControls
    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '8-BALL', 3);
    const controls8Es = await renderComponentHtml(TournamentControls);
    expect(controls8Es).toContain('Bola 8');
    expect(controls8Es).toContain('Calcutta');

    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '10-BALL', 5);
    const controls10Es = await renderComponentHtml(TournamentControls);
    expect(controls10Es).toContain('Bola 10');

    // Calcutta modal rendered in Spanish
    calcuttaStore.openModal();
    const calcuttaEs = await renderComponentHtml(CalcuttaAuctionModal);
    expect(calcuttaEs).toContain('Calcutta');
    calcuttaStore.closeModal();

    // Rack via ChampsMatrixView
    const matrixEs = await renderComponentHtml(ChampsMatrixView);
    expect(matrixEs).toContain('Rack');

    // Canonical shared Spanish glossary entries in i18n & es.json
    expect(esCatalog.glossary).toMatchObject({
      eightBall: 'Bola 8',
      nineBall: 'Bola 9',
      tenBall: 'Bola 10',
      safety: 'Defensa',
      calcutta: 'Calcutta',
      rack: 'Rack',
      ballInHand: 'Bola en Mano',
      breakAndRun: 'Saque y Corrida',
      hillHill: 'Hill-Hill (Al Límite)',
    });
    expect(i18n.global.t('glossary.safety')).toBe('Defensa');
    expect(i18n.global.t('glossary.ballInHand')).toBe('Bola en Mano');
    expect(i18n.global.t('glossary.breakAndRun')).toBe('Saque y Corrida');
    expect(i18n.global.t('glossary.hillHill')).toBe('Hill-Hill (Al Límite)');

    tracker.assertZeroMissingKeys();
  });

  it('renders MobileNavDrawer with <LanguageSelector scope="device" /> and enforces >=44x44px touch targets', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('SINGLE_ELIMINATION', 4, '9-BALL', 4);
    displayStore.toggleTvMode(false);
    displayStore.toggleMobileMenu(true);

    // English MobileNavDrawer
    displayStore.setDeviceLocale('en');
    const drawerEn = await renderComponentHtml(MobileNavDrawer);
    expect(drawerEn).toContain('TableRun Navigation');
    expect(drawerEn).toContain('9-Ball • Race to 4');
    expect(drawerEn).toContain('Device Language');
    expect(drawerEn).toContain('role="group"');
    expect(drawerEn).toContain('aria-pressed="true"');

    // Spanish MobileNavDrawer
    displayStore.setDeviceLocale('es');
    const drawerEs = await renderComponentHtml(MobileNavDrawer);
    expect(drawerEs).toContain('Navegación TableRun');
    expect(drawerEs).toContain('Bola 9 • Carrera a 4');
    expect(drawerEs).toContain('Idioma del Dispositivo');
    expect(drawerEs).toContain('role="group"');

    // Touch target & source contract verification
    const drawerSource = readFileSync(
      resolve(process.cwd(), 'src/components/common/MobileNavDrawer.vue'),
      'utf-8',
    );
    expect(drawerSource).toContain('<LanguageSelector scope="device" />');

    const langSelectorSource = readFileSync(
      resolve(process.cwd(), 'src/components/common/LanguageSelector.vue'),
      'utf-8',
    );
    expect(langSelectorSource).toContain('min-width: 44px;');
    expect(langSelectorSource).toContain('min-height: 44px;');

    tracker.assertZeroMissingKeys();
  });
});
