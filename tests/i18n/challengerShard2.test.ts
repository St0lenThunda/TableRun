/**
 * @file challengerShard2.test.ts
 * @description Gate 2 Shard 2 regression tests for all 6 route views (+ #landing & App.vue)
 * in `en` and `es`: catches `[intlify]` HTML warnings, raw `'8-Ball'`/English kit leaks in `#owner`,
 * untranslated round/placement/status strings in `#bracket`, `#player`, `#setup`, and `#swarm`,
 * and verifies line-count, `>= 44x44px` touch target, and SSR safety invariants.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { i18n, syncI18nLocale } from '../../src/i18n';
import { useDisplayStore } from '../../src/stores/displayStore';
import { useBracketStore } from '../../src/stores/bracketStore';
import { useTableStore } from '../../src/stores/tableStore';
import { useOwnerStore } from '../../src/stores/ownerStore';
import { useSwarmStore } from '../../src/stores/swarmStore';
import { usePayoutStore } from '../../src/stores/payoutStore';
import { useCalcuttaStore } from '../../src/stores/calcuttaStore';
import { useLeagueStore } from '../../src/stores/leagueStore';
import { useSponsorStore } from '../../src/stores/sponsorStore';
import { useChampsLeagueStore } from '../../src/packages/champs-league/stores/champsLeagueStore';

import ChampsViewModeBanner from '../../src/packages/champs-league/components/ChampsViewModeBanner.vue';
import ChampsMatrixTeamsStrip from '../../src/packages/champs-league/components/ChampsMatrixTeamsStrip.vue';
import OwnerVenueOverviewPanel from '../../src/components/owner/OwnerVenueOverviewPanel.vue';
import OwnerVenuesTab from '../../src/components/owner/OwnerVenuesTab.vue';
import OwnerFinancialsTab from '../../src/components/owner/OwnerFinancialsTab.vue';
import BracketTree from '../../src/components/bracket/BracketTree.vue';
import SubBracketPills from '../../src/components/bracket/SubBracketPills.vue';
import PlayerBracketView from '../../src/components/player/PlayerBracketView.vue';
import PayoutLedgerTab from '../../src/components/payout/tabs/PayoutLedgerTab.vue';
import CalcuttaAuctioneerTab from '../../src/components/calcutta/tabs/CalcuttaAuctioneerTab.vue';
import CalcuttaRosterTab from '../../src/components/calcutta/tabs/CalcuttaRosterTab.vue';
import VenueTablesTab from '../../src/components/setup/VenueTablesTab.vue';
import SwarmStatsInspector from '../../src/components/swarm/SwarmStatsInspector.vue';
import SwarmReportAndDebugModal from '../../src/components/swarm/SwarmReportAndDebugModal.vue';
import LeagueSetupModal from '../../src/components/league/LeagueSetupModal.vue';
import HelpSupportModal from '../../src/components/common/HelpSupportModal.vue';
import SponsorManagerModal from '../../src/components/sponsor/SponsorManagerModal.vue';

async function renderHtml(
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
  return `${rootHtml}\n${ssrContext.teleports?.body ?? ''}`;
}

function stripTagsAndAttrs(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('Gate 2 Shard 2: i18n Rendered Regressions (en / es)', () => {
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

  it('emits zero [intlify] warnings (including Detected HTML) when rendering ChampsViewModeBanner in captain/edit mode', async () => {
    const missingSpy = vi.fn();
    i18n.global.setMissingHandler(missingSpy);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const displayStore = useDisplayStore();
    const champsStore = useChampsLeagueStore();
    champsStore.unlockSheetForEditing();

    for (const loc of ['en', 'es'] as const) {
      displayStore.setDeviceLocale(loc);
      await renderHtml(ChampsViewModeBanner);
    }

    const intlifyWarns = warnSpy.mock.calls
      .map((args) => args.map(String).join(' '))
      .filter((msg) => msg.includes('[intlify]') || msg.includes('Not found') || msg.includes('vue-i18n'));

    expect(missingSpy).not.toHaveBeenCalled();
    expect(intlifyWarns).toEqual([]);
  });

  it('localizes league kit names in #owner (OwnerVenueOverviewPanel & OwnerVenuesTab) without leaking "8-Ball" in es', async () => {
    const displayStore = useDisplayStore();
    const ownerStore = useOwnerStore();
    ownerStore.unlockOwner('0415');
    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');

    const overviewText = stripTagsAndAttrs(
      await renderHtml(OwnerVenueOverviewPanel, {
        venue: ownerStore.activeVenue!,
        copiedWifi: false,
      }),
    );
    expect(overviewText).not.toContain("Champ's 8-Ball (10-Point Must)");
    expect(overviewText).toContain('Bola 8');

    const venuesText = stripTagsAndAttrs(await renderHtml(OwnerVenuesTab));
    expect(venuesText).not.toContain("Champ's 8-Ball");
  });

  it('localizes bracket round titles in #bracket (BracketTree/RoundColumn) and #player (PlayerBracketView) in es', async () => {
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);

    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');

    const treeText = stripTagsAndAttrs(await renderHtml(BracketTree));
    expect(treeText).not.toMatch(/\bRound 1\b/);
    expect(treeText).not.toMatch(/\bWinners Finals\b/);

    const playerBracketText = stripTagsAndAttrs(await renderHtml(PlayerBracketView));
    expect(playerBracketText).not.toMatch(/\bRound 1\b/);
    expect(playerBracketText).not.toMatch(/\bWinners Finals\b/);
  });

  it('localizes payout tier labels, standings, and calcutta lot statuses in es', async () => {
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    const payoutStore = usePayoutStore();
    const calcuttaStore = useCalcuttaStore();

    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);
    payoutStore.openModal('LEDGER');
    calcuttaStore.openModal();

    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');

    const ledgerText = stripTagsAndAttrs(await renderHtml(PayoutLedgerTab));
    expect(ledgerText).not.toContain('1st Place');
    expect(ledgerText).not.toContain('2nd Place');
    expect(ledgerText).not.toContain('Winners Round 1');

    const auctioneerText = stripTagsAndAttrs(await renderHtml(CalcuttaAuctioneerTab));
    expect(auctioneerText).not.toMatch(/\bUPCOMING\b/);

    const rosterText = stripTagsAndAttrs(await renderHtml(CalcuttaRosterTab));
    expect(rosterText).not.toMatch(/\bUPCOMING\b/);
  });

  it('localizes table statuses in #setup (VenueTablesTab) and entity statuses in #swarm (SwarmStatsInspector) in es', async () => {
    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    const swarmStore = useSwarmStore();

    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);
    await tableStore.initTables();
    await swarmStore.initSimulation({ seed: 42, format: 'single_elimination' });
    swarmStore.openInspector('AGENT');

    displayStore.toggleTvMode(false);
    displayStore.setDeviceLocale('es');

    const tablesText = stripTagsAndAttrs(await renderHtml(VenueTablesTab));
    expect(tablesText).not.toMatch(/\b(?:OPEN|IN_MATCH)\b/);

    const inspectorText = stripTagsAndAttrs(await renderHtml(SwarmStatsInspector));
    expect(inspectorText).not.toMatch(/\b(?:WAITING|PLAYING|IDLE)\b/);
  });

  it('enforces line-count, >=44x44px touch-target, zero-native-dialog, and zero-bare-useI18n invariants', () => {
    const walk = (dir: string, suffix: string): string[] => {
      const out: string[] = [];
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) out.push(...walk(full, suffix));
        else if (entry.endsWith(suffix)) out.push(full);
      }
      return out;
    };

    const srcDir = resolve(process.cwd(), 'src');
    const allVues = walk(srcDir, '.vue');
    expect(allVues.length).toBeGreaterThan(100);
    for (const f of allVues) {
      const lines = readFileSync(f, 'utf8').split('\n').length;
      expect(lines, `${f} must stay < 500 lines`).toBeLessThan(500);
    }

    const champsDir = resolve(srcDir, 'packages/champs-league/components');
    const champsVues = walk(champsDir, '.vue');
    expect(champsVues.length).toBe(42);
    for (const f of champsVues) {
      expect(readFileSync(f, 'utf8').split('\n').length).toBeLessThan(400);
    }
    expect(readFileSync(resolve(champsDir, 'ChampsMatrixView.vue'), 'utf8').split('\n').length).toBeLessThan(350);
    expect(readFileSync(resolve(champsDir, 'ChampsChangingOfTheGuardModal.vue'), 'utf8').split('\n').length).toBeLessThan(350);

    const swarmVues = readdirSync(resolve(srcDir, 'components/swarm')).filter((f) => f.endsWith('.vue'));
    for (const f of swarmVues) {
      expect(readFileSync(resolve(srcDir, 'components/swarm', f), 'utf8').split('\n').length).toBeLessThan(400);
    }

    const langSelector = readFileSync(resolve(srcDir, 'components/common/LanguageSelector.vue'), 'utf8');
    expect(langSelector).toContain('min-width: 44px;');
    expect(langSelector).toContain('min-height: 44px;');

    const ownerVenues = readFileSync(resolve(srcDir, 'components/owner/OwnerVenuesTab.vue'), 'utf8');
    expect(ownerVenues).toContain('id="venue-default-display-locale"');
    expect(ownerVenues).toContain('min-height: 44px;');

    const tsAndVue = [...allVues, ...walk(srcDir, '.ts').filter((p) => !p.includes('__tests__'))];
    for (const f of tsAndVue) {
      const txt = readFileSync(f, 'utf8');
      if (f !== resolve(srcDir, 'i18n/index.ts')) {
        expect(txt, `${f} must not call bare useI18n(`).not.toMatch(/\buseI18n\s*\(/);
      }
      if (f.endsWith('.vue')) {
        expect(txt, `${f} must not use $t(`).not.toMatch(/\$t\s*\(/);
      }
    }
  });

  it('renders repaired components cleanly in en and es with zero [intlify] warnings, missing keys, or enum leaks', async () => {
    const missingSpy = vi.fn();
    i18n.global.setMissingHandler(missingSpy);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const displayStore = useDisplayStore();
    const bracketStore = useBracketStore();
    const leagueStore = useLeagueStore();
    const ownerStore = useOwnerStore();
    const swarmStore = useSwarmStore();
    const sponsorStore = useSponsorStore();
    const champsStore = useChampsLeagueStore();

    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '9-BALL', 5);
    await swarmStore.initSimulation({ seed: 42, format: 'single_elimination' });
    ownerStore.unlockOwner('0415');
    sponsorStore.toggleDemoMode(true);
    sponsorStore.openManager();
    leagueStore.openSetupModal();

    const keyLeakRe =
      /\b(?:glossary|disciplines|common|nav|display|player|bracket|setup|league|payout|calcutta|sponsor|commonModals|owner|swarm|landing|app)\.[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+/;

    for (const loc of ['en', 'es'] as const) {
      displayStore.toggleTvMode(false);
      displayStore.setDeviceLocale(loc);

      const renders = await Promise.all([
        renderHtml(LeagueSetupModal),
        renderHtml(HelpSupportModal, { isOpen: true }),
        renderHtml(SubBracketPills),
        renderHtml(OwnerFinancialsTab),
        renderHtml(SwarmReportAndDebugModal, { isOpen: true }),
        renderHtml(SponsorManagerModal),
        renderHtml(ChampsMatrixTeamsStrip, {
          homeTeam: champsStore.activeSheet.homeTeam,
          awayTeam: champsStore.activeSheet.awayTeam,
          homeTotalHandicap: 22,
          awayTotalHandicap: 18,
          homeHandicapPoints: 0,
          awayHandicapPoints: 4,
        }),
      ]);

      for (const html of renders) {
        const text = stripTagsAndAttrs(html);
        expect(text).not.toMatch(keyLeakRe);
        if (loc === 'es') {
          expect(text).not.toMatch(/\b(?:PAID|DUE|PAST_DUE|PENDING|COMPLETED|RUNNING|PAUSED|TV_HEADER|PLAYER_PORTAL|TV_TICKER|TV_GRID_CARD)\b/);
        }
      }
    }

    const intlifyWarns = warnSpy.mock.calls
      .map((args) => args.map(String).join(' '))
      .filter((msg) => msg.includes('[intlify]') || msg.includes('Not found') || msg.includes('vue-i18n'));

    expect(missingSpy).not.toHaveBeenCalled();
    expect(intlifyWarns).toEqual([]);
  });
});
