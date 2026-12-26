/**
 * @file phase3OwnerSwarmAndFullSweep.test.ts
 * @description Milestone 4 (Phase 3) black-box i18n acceptance tests for `#owner`, `#swarm`,
 * `#landing`, `App.vue` shell, plus full-repo `.vue` line-count, touch-target, glossary,
 * and offline-bundle audits.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import enCatalog from '../../src/locales/en.json';
import esCatalog from '../../src/locales/es.json';
import { i18n, syncI18nLocale } from '../../src/i18n';
import { useDisplayStore } from '../../src/stores/displayStore';
import { useOwnerStore } from '../../src/stores/ownerStore';
import { useSwarmStore } from '../../src/stores/swarmStore';
import { useBracketStore } from '../../src/stores/bracketStore';
import App from '../../src/App.vue';
import OwnerAdminView from '../../src/components/owner/OwnerAdminView.vue';
import OwnerVenuesTab from '../../src/components/owner/OwnerVenuesTab.vue';
import OwnerVenueOverviewPanel from '../../src/components/owner/OwnerVenueOverviewPanel.vue';
import OwnerHardwareTab from '../../src/components/owner/OwnerHardwareTab.vue';
import OwnerFinancialsTab from '../../src/components/owner/OwnerFinancialsTab.vue';
import OwnerSecurityTab from '../../src/components/owner/OwnerSecurityTab.vue';
import SwarmPlaygroundView from '../../src/components/swarm/SwarmPlaygroundView.vue';
import SwarmControlDeck from '../../src/components/swarm/SwarmControlDeck.vue';
import SwarmFloorVisualizer from '../../src/components/swarm/SwarmFloorVisualizer.vue';
import SwarmStatsInspector from '../../src/components/swarm/SwarmStatsInspector.vue';
import SimulationSnapshotPanel from '../../src/components/dev/SimulationSnapshotPanel.vue';
import LandingPageView from '../../src/components/landing/LandingPageView.vue';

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

function collectFiles(dir: string, suffix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...collectFiles(full, suffix));
    } else if (entry.endsWith(suffix)) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 3 i18n: #owner, #swarm, #landing, App.vue & Full-Repo Sweep', () => {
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
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => storageMap.get(`session:${k}`) ?? null,
      setItem: (k: string, v: string) => {
        storageMap.set(`session:${k}`, String(v));
      },
      removeItem: (k: string) => {
        storageMap.delete(`session:${k}`);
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

  it('renders #owner authenticated views and tabs in English and Spanish with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(false);
    const ownerStore = useOwnerStore();
    expect(ownerStore.unlockOwner('0415')).toBe(true);
    expect(ownerStore.isOwnerAuthenticated).toBe(true);

    const activeVenue = ownerStore.activeVenue!;

    // English #owner checks
    displayStore.setDeviceLocale('en');
    const adminEn = await renderComponentHtml(OwnerAdminView);
    expect(adminEn).toContain('OWNER ADMIN');
    expect(adminEn).toContain('Lock Session');
    expect(adminEn).toContain('Venues &amp; CRM');

    const venuesEn = await renderComponentHtml(OwnerVenuesTab);
    expect(venuesEn).toContain('Edit Venue Profile');
    expect(venuesEn).toContain('Default Bar TV Language (#display)');

    const overviewEn = await renderComponentHtml(OwnerVenueOverviewPanel, {
      venue: activeVenue,
      copiedWifi: false,
    });
    expect(overviewEn).toContain('Facility &amp; Contact');
    expect(overviewEn).toContain('Default Bar TV Language (#display)');

    const hardwareEn = await renderComponentHtml(OwnerHardwareTab);
    expect(hardwareEn).toContain('Warehouse &amp; Trunk Stock');
    expect(hardwareEn).toContain('Total Hardware Fleet');

    const financialsEn = await renderComponentHtml(OwnerFinancialsTab);
    expect(financialsEn).toContain('Commercial Financial Ledger');
    expect(financialsEn).toContain('Total Collected');

    const securityEn = await renderComponentHtml(OwnerSecurityTab);
    expect(securityEn).toContain('Security &amp; Data Sovereignty');
    expect(securityEn).toContain('Update Master PIN');

    // Spanish #owner checks
    displayStore.setDeviceLocale('es');
    const adminEs = await renderComponentHtml(OwnerAdminView);
    expect(adminEs).toContain('ADMIN DUEÑO');
    expect(adminEs).toContain('Bloquear Sesión');
    expect(adminEs).toContain('Locales y CRM');

    const venuesEs = await renderComponentHtml(OwnerVenuesTab);
    expect(venuesEs).toContain('Editar Perfil del Local');
    expect(venuesEs).toContain('Idioma Predeterminado TV del Bar (#display)');

    const overviewEs = await renderComponentHtml(OwnerVenueOverviewPanel, {
      venue: activeVenue,
      copiedWifi: false,
    });
    expect(overviewEs).toContain('Instalación y Contacto');
    expect(overviewEs).toContain('Idioma Predeterminado TV del Bar (#display)');

    const hardwareEs = await renderComponentHtml(OwnerHardwareTab);
    expect(hardwareEs).toContain('Stock de Almacén y Maletero');
    expect(hardwareEs).toContain('Flota Total de Hardware');

    const financialsEs = await renderComponentHtml(OwnerFinancialsTab);
    expect(financialsEs).toContain('Libro Financiero Comercial');
    expect(financialsEs).toContain('Total Recaudado');

    const securityEs = await renderComponentHtml(OwnerSecurityTab);
    expect(securityEs).toContain('Seguridad y Soberanía de Datos');
    expect(securityEs).toContain('Actualizar PIN Maestro');

    // Verify Default Bar TV Language selector touch target >= 44px in OwnerVenuesTab.vue
    const ownerVenuesSource = readFileSync(
      resolve(process.cwd(), 'src/components/owner/OwnerVenuesTab.vue'),
      'utf-8',
    );
    expect(ownerVenuesSource).toContain('id="venue-default-display-locale"');
    expect(ownerVenuesSource).toContain('min-height: 44px;');

    tracker.assertZeroMissingKeys();
  });

  it('renders #swarm and #landing views in English and Spanish with zero missing-key warnings', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    displayStore.toggleTvMode(false);
    const swarmStore = useSwarmStore();
    await swarmStore.initSimulation({ seed: 42, format: 'single_elimination' });
    swarmStore.openInspector('AGENT');

    // English #swarm & #landing checks
    displayStore.setDeviceLocale('en');
    const playgroundEn = await renderComponentHtml(SwarmPlaygroundView);
    expect(playgroundEn).toContain('Swarm Simulator');
    expect(playgroundEn).toContain('2D Floorplan');

    const deckEn = await renderComponentHtml(SwarmControlDeck);
    expect(deckEn).toContain('Play');
    expect(deckEn).toContain('Calcutta');

    const floorEn = await renderComponentHtml(SwarmFloorVisualizer);
    expect(floorEn).toContain('Pool Hall Floorplan');
    expect(floorEn).toContain('Ambient Acoustics');

    const inspectorEn = await renderComponentHtml(SwarmStatsInspector);
    expect(inspectorEn).toContain('Entity Telemetry');
    expect(inspectorEn).toContain('FargoRate Rating');

    const snapshotsEn = await renderComponentHtml(SimulationSnapshotPanel, {
      entries: [],
      error: null,
    });
    expect(snapshotsEn).toContain('Save Points');

    const landingEn = await renderComponentHtml(LandingPageView);
    expect(landingEn).toContain('Run Flawless Tournaments.');
    expect(landingEn).toContain('role="group"');
    expect(landingEn).toContain('EN');
    expect(landingEn).toContain('ES');

    // Spanish #swarm & #landing checks
    displayStore.setDeviceLocale('es');
    const playgroundEs = await renderComponentHtml(SwarmPlaygroundView);
    expect(playgroundEs).toContain('Simulador Swarm');
    expect(playgroundEs).toContain('Plano 2D');

    const deckEs = await renderComponentHtml(SwarmControlDeck);
    expect(deckEs).toContain('Iniciar');
    expect(deckEs).toContain('Calcutta');

    const floorEs = await renderComponentHtml(SwarmFloorVisualizer);
    expect(floorEs).toContain('Plano del Salón de Billar');
    expect(floorEs).toContain('Acústica Ambiental');

    const inspectorEs = await renderComponentHtml(SwarmStatsInspector);
    expect(inspectorEs).toContain('Telemetría de Entidades');
    expect(inspectorEs).toContain('Nivel FargoRate');

    const snapshotsEs = await renderComponentHtml(SimulationSnapshotPanel, {
      entries: [],
      error: null,
    });
    expect(snapshotsEs).toContain('Puntos de Guardado');

    const landingEs = await renderComponentHtml(LandingPageView);
    expect(landingEs).toContain('Dirige Torneos Impecables.');
    expect(landingEs).toContain('role="group"');

    const landingSource = readFileSync(
      resolve(process.cwd(), 'src/components/landing/LandingPageView.vue'),
      'utf-8',
    );
    expect(landingSource).toContain('<LanguageSelector scope="device" compact />');

    swarmStore.closeInspector();
    tracker.assertZeroMissingKeys();
  });

  it('renders App.vue in EN/ES with localized notifications and preserves ?lang=es on pair-code URL cleanup', async () => {
    const tracker = attachMissingKeySpies();
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();

    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');
    bracketStore.notificationMessage = i18n.global.t('app.tvPairedSuccess', { code: '123456' });

    const appEs = await renderComponentHtml(App);
    expect(appEs).toContain('123456');
    expect(appEs).toContain('Descartar notificación');

    const appSource = readFileSync(resolve(process.cwd(), 'src/App.vue'), 'utf-8');
    expect(appSource).toContain("const langParam = url.searchParams.get('lang')");
    expect(appSource).toContain('const preservedLang = langParam || hashLang');
    expect(appSource).toContain('const cleanSearch = preservedLang ? `?lang=${encodeURIComponent(preservedLang)}` : \'\'');
    expect(appSource).toContain("t('app.tvPairedSuccess'");
    expect(appSource).toContain("t('app.leagueRequiresLicense')");

    tracker.assertZeroMissingKeys();
  });

  it('passes full-repo audit: <500 .vue lines, champs-league/swarm limits, >=44px controls, glossary keys & offline i18n', () => {
    const srcDir = resolve(process.cwd(), 'src');
    const allVueFiles = collectFiles(srcDir, '.vue');
    expect(allVueFiles.length).toBeGreaterThan(50);

    for (const filePath of allVueFiles) {
      const lines = readFileSync(filePath, 'utf-8').split('\n').length;
      expect(lines, `${filePath} exceeded 500 lines (${lines})`).toBeLessThan(500);
    }

    const champsDir = resolve(srcDir, 'packages/champs-league/components');
    const champsVueFiles = collectFiles(champsDir, '.vue');
    expect(champsVueFiles.length).toBe(42);
    for (const filePath of champsVueFiles) {
      const lines = readFileSync(filePath, 'utf-8').split('\n').length;
      expect(lines, `${filePath} exceeded 400 lines (${lines})`).toBeLessThan(400);
    }

    const matrixLines = readFileSync(resolve(champsDir, 'ChampsMatrixView.vue'), 'utf-8').split('\n').length;
    const guardLines = readFileSync(
      resolve(champsDir, 'ChampsChangingOfTheGuardModal.vue'),
      'utf-8',
    ).split('\n').length;
    expect(matrixLines).toBeLessThan(350);
    expect(guardLines).toBeLessThan(350);

    const coreSwarmVueFiles = readdirSync(resolve(srcDir, 'components/swarm'))
      .filter((f) => f.endsWith('.vue'))
      .map((f) => resolve(srcDir, 'components/swarm', f));
    expect(coreSwarmVueFiles.length).toBeGreaterThanOrEqual(6);
    for (const filePath of coreSwarmVueFiles) {
      const lines = readFileSync(filePath, 'utf-8').split('\n').length;
      expect(lines, `${filePath} exceeded 400 lines (${lines})`).toBeLessThan(400);
    }

    // Touch targets >= 44x44px
    const langSelectorSource = readFileSync(
      resolve(srcDir, 'components/common/LanguageSelector.vue'),
      'utf-8',
    );
    expect(langSelectorSource).toContain('min-width: 44px;');
    expect(langSelectorSource).toContain('min-height: 44px;');

    const ownerVenuesSource = readFileSync(
      resolve(srcDir, 'components/owner/OwnerVenuesTab.vue'),
      'utf-8',
    );
    expect(ownerVenuesSource).toContain('id="venue-default-display-locale"');
    expect(ownerVenuesSource).toContain('min-height: 44px;');

    // Glossary keys & offline-only i18n check (zero network-fetch locale loaders)
    const requiredGlossaryKeys = [
      'eightBall',
      'nineBall',
      'tenBall',
      'pushOut',
      'safety',
      'calcutta',
      'rack',
      'racks',
      'hillHill',
      'ballInHand',
      'breakAndRun',
    ] as const;
    for (const key of requiredGlossaryKeys) {
      expect(enCatalog.glossary[key]).toBeTruthy();
      expect(esCatalog.glossary[key]).toBeTruthy();
    }

    const i18nTsFiles = collectFiles(resolve(srcDir, 'i18n'), '.ts').filter(
      (p) => !p.includes('__tests__'),
    );
    expect(i18nTsFiles.length).toBeGreaterThanOrEqual(3);
    for (const filePath of i18nTsFiles) {
      const content = readFileSync(filePath, 'utf-8');
      expect(content).not.toMatch(/\bfetch\s*\(/);
      expect(content).not.toContain('axios');
      expect(content).not.toContain('XMLHttpRequest');
    }
  });
});
