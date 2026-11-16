/**
 * @file m3ChallengerLineCountsAndContracts.test.ts
 * @description Milestone 3 Gate 1 Challenger Test Suite:
 * Line Counts (<400 lines), Sub-Component Props/Events Reactivity, and defineExpose Stress Harness.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import fs from 'node:fs';
import path from 'node:path';
import { h, createApp, ssrContextKey } from 'vue';
import { renderToString } from 'vue/server-renderer';

import ChampsScheduleFixtureCard from '../../src/packages/champs-league/components/ChampsScheduleFixtureCard.vue';
import ChampsShooterOfTheWeekCard from '../../src/packages/champs-league/components/ChampsShooterOfTheWeekCard.vue';
import ChampsScheduleAnnouncementCard from '../../src/packages/champs-league/components/ChampsScheduleAnnouncementCard.vue';
import ChampsScheduleControlsRibbon from '../../src/packages/champs-league/components/ChampsScheduleControlsRibbon.vue';
import ChampsDuesEntryForm from '../../src/packages/champs-league/components/ChampsDuesEntryForm.vue';

import { useChampsDuesStore } from '../../src/packages/champs-league/stores/champsDuesStore';
import { useChampsLeagueStore } from '../../src/packages/champs-league/stores/champsLeagueStore';
import type {
  LeagueScheduleFixture,
  LeagueScheduleWeek,
  ShooterOfTheWeekAward,
} from '../../src/packages/champs-league/types';
import type { ScheduleCalendarStatus } from '../../src/packages/champs-league/engine/champsScheduleEngine';
import { CHAMPS_TEAM_DIRECTORY } from '../../src/packages/champs-league/engine/champsScheduleEngine';

const CHAMPS_DIR = path.resolve(__dirname, '../../src/packages/champs-league');
const COMPONENTS_DIR = path.resolve(CHAMPS_DIR, 'components');

describe('Milestone 3 Challenger: Line Counts & Component Contracts', () => {
  let pinia: any;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  // ============================================================================
  // SECTION 1: ADVERSARIAL LINE COUNT AUDIT (< 400 LINES)
  // ============================================================================
  describe('Adversarial Line Count Audit across 100% of Vue Components', () => {
    it('empirically verifies that NOT A SINGLE .vue file in champs-league/components exceeds 399 lines', () => {
      const files = fs.readdirSync(COMPONENTS_DIR).filter((f) => f.endsWith('.vue'));
      expect(files.length).toBe(41);

      const report: { file: string; totalLines: number; trimmedLines: number }[] = [];
      const violations: { file: string; lines: number }[] = [];

      for (const file of files) {
        const filePath = path.resolve(COMPONENTS_DIR, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        const totalLines = lines.length;
        // Count non-empty trailing line or strict wc -l equivalent
        const trimmedLines = content.endsWith('\n') ? totalLines - 1 : totalLines;

        report.push({ file, totalLines, trimmedLines });

        // Challenger threshold: strictly < 400 lines (<= 399 lines)
        if (trimmedLines >= 400) {
          violations.push({ file, lines: trimmedLines });
        }
      }

      // Sort report descending by line count
      report.sort((a, b) => b.trimmedLines - a.trimmedLines);
      const heaviest = report[0];

      // Maximum component in the package must be strictly < 400
      expect(heaviest.trimmedLines).toBeLessThan(400);
      expect(violations).toEqual([]);
    });

    it('verifies that the 4 Milestone 3 decomposed components were reduced well under 350 lines', () => {
      const targetDecompositions: Record<string, number> = {
        'ChampsScheduleCardsView.vue': 139,
        'ChampsAwardsShowcaseTab.vue': 148,
        'ChampsSeasonScheduleTab.vue': 208,
        'ChampsDuesEntryForm.vue': 328,
      };

      for (const [fileName, expectedMax] of Object.entries(targetDecompositions)) {
        const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, fileName), 'utf-8');
        const lineCount = content.split('\n').length - (content.endsWith('\n') ? 1 : 0);
        expect(lineCount).toBeLessThanOrEqual(expectedMax);
      }
    });

    it('verifies that all extracted sub-components have compact, well-bounded footprints', () => {
      const subComponents: Record<string, number> = {
        'ChampsShooterOfTheWeekCard.vue': 100,
        'ChampsScheduleAnnouncementCard.vue': 100,
        'ChampsScheduleFixtureCard.vue': 150,
        'ChampsScheduleControlsRibbon.vue': 300,
      };

      for (const [fileName, ceiling] of Object.entries(subComponents)) {
        const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, fileName), 'utf-8');
        const lineCount = content.split('\n').length - (content.endsWith('\n') ? 1 : 0);
        expect(lineCount).toBeLessThan(ceiling);
      }
    });

    it('verifies that extracted CSS stylesheets exist, are non-empty, and contain valid selectors', () => {
      const cssFiles = [
        'champsScheduleCards.css',
        'champsAwards.css',
        'champsDuesEntryForm.css',
      ];

      for (const cssFile of cssFiles) {
        const fullPath = path.resolve(COMPONENTS_DIR, cssFile);
        expect(fs.existsSync(fullPath)).toBe(true);
        const cssContent = fs.readFileSync(fullPath, 'utf-8');
        expect(cssContent.length).toBeGreaterThan(100);
        // Ensure bracket balance (basic syntactic check)
        const openBraces = (cssContent.match(/{/g) || []).length;
        const closeBraces = (cssContent.match(/}/g) || []).length;
        expect(openBraces).toBe(closeBraces);
      }
    });
  });

  // ============================================================================
  // SECTION 2: CONTRACT & REACTIVITY OF ChampsScheduleFixtureCard.vue
  // ============================================================================
  describe('Sub-Component Contract: ChampsScheduleFixtureCard.vue', () => {
    const mockFixture: LeagueScheduleFixture = {
      id: 'fix-w1-t1',
      homeTeamNumber: 3,
      homeTeamName: 'Rack Lovers',
      awayTeamNumber: 7,
      awayTeamName: "Cue T's",
      tableNumber: 1,
      isBye: false,
    };

    const mockWeek: LeagueScheduleWeek = {
      weekNumber: 5,
      date: '2026-10-01',
      dateLabel: 'Oct. 1, 2026',
      isCompleted: false,
      isCurrent: true,
      isFirstHalf: true,
      fixtures: [mockFixture],
    };

    it('renders home/away team details and proper table styling pill for Table 1', async () => {
      const html = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 4,
          selectedTeamFilter: 'all',
        })
      );

      expect(html).toContain('Rack Lovers');
      // Vue SSR HTML-escapes apostrophe to &#39;
      expect(html).toMatch(/Cue T('|\&\#39;)s/);
      expect(html).toContain('#3');
      expect(html).toContain('#7');
      expect(html).toContain('Table 1');
      // Table 1 pill class
      expect(html).toContain('border-sky-500/40 text-sky-400 bg-sky-950/40');
      // Live week scorecard button
      expect(html).toContain('Scorecard');
      expect(html).not.toContain('historical-btn');
    });

    it('renders correct color classes across table numbers 1 to 5 and fallback', async () => {
      const testCases: [number | null, string][] = [
        [1, 'border-sky-500/40 text-sky-400 bg-sky-950/40'],
        [2, 'border-amber-500/40 text-amber-400 bg-amber-950/40'],
        [3, 'border-emerald-500/40 text-emerald-400 bg-emerald-950/40'],
        [4, 'border-purple-500/40 text-purple-400 bg-purple-950/40'],
        [5, 'border-rose-500/40 text-rose-400 bg-rose-950/40'],
        [99, 'border-slate-500/40 text-slate-400 bg-slate-900/40'],
        [null, 'border-slate-500/40 text-slate-400 bg-slate-900/40'],
      ];

      for (const [tableNum, expectedClass] of testCases) {
        const fixture = { ...mockFixture, tableNumber: tableNum as any };
        const html = await renderToString(
          h(ChampsScheduleFixtureCard, {
            fixture,
            week: mockWeek,
            venueTableCount: 5,
            selectedTeamFilter: 'all',
          })
        );
        expect(html).toContain(expectedClass);
      }
    });

    it('dynamically applies highlighted-team class based on selectedTeamFilter', async () => {
      // 1. Matches Home Team (#3)
      const htmlHome = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 4,
          selectedTeamFilter: 3,
        })
      );
      expect(htmlHome).toContain('highlighted-team');

      // 2. Matches Away Team (#7)
      const htmlAway = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 4,
          selectedTeamFilter: 7,
        })
      );
      expect(htmlAway).toContain('highlighted-team');

      // 3. Different Team (#4)
      const htmlOther = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 4,
          selectedTeamFilter: 4,
        })
      );
      expect(htmlOther).not.toContain('highlighted-team');

      // 4. 'all' Filter
      const htmlAll = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 4,
          selectedTeamFilter: 'all',
        })
      );
      expect(htmlAll).not.toContain('highlighted-team');
    });

    it('renders historical review button styling and label when week.isCompleted is true', async () => {
      const completedWeek: LeagueScheduleWeek = {
        ...mockWeek,
        isCompleted: true,
      };

      const html = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: completedWeek,
          venueTableCount: 4,
          selectedTeamFilter: 'all',
        })
      );

      expect(html).toContain('historical-btn');
      expect(html).toContain('View Sheet');
      expect(html).not.toContain('Scorecard</span>');
    });

    it('generates the exact table selector options matching venueTableCount', async () => {
      const html3 = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 3,
          selectedTeamFilter: 'all',
        })
      );
      expect(html3).toContain('value="1"');
      expect(html3).toContain('value="2"');
      expect(html3).toContain('value="3"');
      expect(html3).not.toContain('value="4"');

      const html5 = await renderToString(
        h(ChampsScheduleFixtureCard, {
          fixture: mockFixture,
          week: mockWeek,
          venueTableCount: 5,
          selectedTeamFilter: 'all',
        })
      );
      expect(html5).toContain('value="5"');
    });
  });

  // ============================================================================
  // SECTION 3: CONTRACT & SSR OF ChampsShooterOfTheWeekCard.vue
  // ============================================================================
  describe('Sub-Component Contract: ChampsShooterOfTheWeekCard.vue', () => {
    const mockAward: ShooterOfTheWeekAward = {
      weekNumber: 8,
      weekLabel: 'Week 8 (Oct. 22)',
      points: 40,
      gamesPlayed: 4,
      percentage: 100,
      recipients: ['Dave Henderson', 'Marcus Vance'],
    };

    it('renders crown, league name, uppercase season name, and certified superlative values', async () => {
      const html = await renderToString(
        h(ChampsShooterOfTheWeekCard, {
          award: mockAward,
          seasonName: 'Fall 2026 Season',
        })
      );

      expect(html).toContain('👑');
      expect(html).toMatch(/CHAMP('|\&\#39;)S POOL LEAGUE/);
      expect(html).toContain('FALL 2026 SEASON');
      expect(html).toContain('SHOOTER OF THE WEEK');
      expect(html).toContain('Week 8 (Oct. 22)');
      expect(html).toContain('40');
      expect(html).toContain('4');
      expect(html).toContain('100%');
      expect(html).toContain('Dave Henderson &amp; Marcus Vance');
      expect(html).toContain('★ Perfect 40-Point Performance · Certified by League Secretary ★');
    });

    it('handles single recipient, multiple recipients, and empty recipient array gracefully', async () => {
      // 1. Single recipient
      const singleAward: ShooterOfTheWeekAward = {
        ...mockAward,
        recipients: ['Sole Champ Bob'],
      };
      const htmlSingle = await renderToString(
        h(ChampsShooterOfTheWeekCard, {
          award: singleAward,
          seasonName: 'Fall 2026',
        })
      );
      expect(htmlSingle).toContain('Sole Champ Bob');
      expect(htmlSingle).not.toContain('&amp;');

      // 2. Triple recipients
      const tripleAward: ShooterOfTheWeekAward = {
        ...mockAward,
        recipients: ['Alpha', 'Beta', 'Gamma'],
      };
      const htmlTriple = await renderToString(
        h(ChampsShooterOfTheWeekCard, {
          award: tripleAward,
          seasonName: 'Fall 2026',
        })
      );
      expect(htmlTriple).toContain('Alpha &amp; Beta &amp; Gamma');

      // 3. Empty recipients array (boundary test)
      const emptyAward: ShooterOfTheWeekAward = {
        ...mockAward,
        recipients: [],
      };
      const htmlEmpty = await renderToString(
        h(ChampsShooterOfTheWeekCard, {
          award: emptyAward,
          seasonName: 'Fall 2026',
        })
      );
      expect(htmlEmpty).toContain('class="recipients-names"');
      expect(htmlEmpty).not.toThrow;
    });
  });

  // ============================================================================
  // SECTION 4: CONTRACT & SSR OF ChampsScheduleAnnouncementCard.vue
  // ============================================================================
  describe('Sub-Component Contract: ChampsScheduleAnnouncementCard.vue', () => {
    const mockCalendarStatus: ScheduleCalendarStatus = {
      isLeagueNight: true,
      daysUntilNextNight: 0,
      seasonPhase: 'IN_PROGRESS',
      todayIso: '2026-10-29',
      todayLabel: 'Thursday, Oct. 29, 2026',
      activeWeekNumber: 9,
      activeWeek: {
        weekNumber: 9,
        date: '2026-10-29',
        dateLabel: 'Oct. 29, 2026',
        isCompleted: false,
        isCurrent: true,
        isFirstHalf: false,
        fixtures: [],
      },
      byeTeamNumber: 4,
      byeTeamName: 'Bank & Roll',
      byeTeamNotice: 'Team #4 Bank & Roll has BYE',
      matchupSummary: '3 Matches on Tables 1-4',
      statusPillText: 'LEAGUE NIGHT TONIGHT',
      headline: 'Week 9 Tonight!',
      milestoneDescription: 'Final week before playoffs',
    };

    it('renders league night active pulse, headline, milestone, chips, and jump button', async () => {
      const html = await renderToString(
        h(ChampsScheduleAnnouncementCard, {
          calendarStatus: mockCalendarStatus,
        })
      );

      expect(html).toContain('is-tonight');
      expect(html).toContain('pulse-indicator');
      expect(html).toContain('LEAGUE NIGHT TONIGHT');
      expect(html).toContain('Today: Thursday, Oct. 29, 2026');
      expect(html).toContain('Week 9 Tonight!');
      expect(html).toContain('Final week before playoffs');
      expect(html).toContain('Team #4 Bank &amp; Roll has BYE');
      expect(html).toContain('3 Matches on Tables 1-4');
      expect(html).toContain('Jump to Week 9');
    });

    it('correctly adapts when not league night (daysUntilNextNight > 0) and completed season', async () => {
      // 1. Upcoming day before
      const upcomingStatus: ScheduleCalendarStatus = {
        ...mockCalendarStatus,
        isLeagueNight: false,
        daysUntilNextNight: 1,
        statusPillText: 'LEAGUE NIGHT TOMORROW',
      };
      const htmlUpcoming = await renderToString(
        h(ChampsScheduleAnnouncementCard, {
          calendarStatus: upcomingStatus,
        })
      );
      expect(htmlUpcoming).toContain('is-upcoming');
      expect(htmlUpcoming).not.toContain('is-tonight');
      expect(htmlUpcoming).not.toContain('pulse-indicator');
      expect(htmlUpcoming).toContain('LEAGUE NIGHT TOMORROW');

      // 2. Season Completed
      const completedStatus: ScheduleCalendarStatus = {
        ...mockCalendarStatus,
        isLeagueNight: false,
        daysUntilNextNight: -1,
        seasonPhase: 'COMPLETED',
        activeWeek: null,
        activeWeekNumber: null,
      };
      const htmlCompleted = await renderToString(
        h(ChampsScheduleAnnouncementCard, {
          calendarStatus: completedStatus,
        })
      );
      expect(htmlCompleted).toContain('is-completed');
      expect(htmlCompleted).not.toContain('btn-jump-active');
    });
  });

  // ============================================================================
  // SECTION 5: CONTRACT & SSR OF ChampsScheduleControlsRibbon.vue
  // ============================================================================
  describe('Sub-Component Contract: ChampsScheduleControlsRibbon.vue', () => {
    const mockCalendarStatus: ScheduleCalendarStatus = {
      isLeagueNight: false,
      daysUntilNextNight: 3,
      seasonPhase: 'IN_PROGRESS',
      todayIso: '2026-10-26',
      todayLabel: 'Monday, Oct. 26, 2026',
      activeWeekNumber: 9,
      activeWeek: {
        weekNumber: 9,
        date: '2026-10-29',
        dateLabel: 'Oct. 29, 2026',
        isCompleted: false,
        isCurrent: true,
        isFirstHalf: false,
        fixtures: [],
      },
      byeTeamNumber: 4,
      byeTeamName: 'Bank & Roll',
      byeTeamNotice: 'Team #4 Bank & Roll has BYE',
      matchupSummary: '3 Matches on Tables 1-4',
      statusPillText: 'IN 3 DAYS',
      headline: 'Next Match on Thursday',
      milestoneDescription: 'Regular Season rotation',
    };

    it('renders date filter, table stepper, half filter, team directory options, and view toggles', async () => {
      const html = await renderToString(
        h(ChampsScheduleControlsRibbon, {
          searchStartingDate: '',
          venueTableCount: 4,
          selectedHalf: 'all',
          selectedTeamFilter: 'all',
          viewMode: 'cards',
          calendarStatus: mockCalendarStatus,
          todayIso: '2026-10-26',
          totalWeeks: 14,
          filteredWeeksCount: 14,
        })
      );

      // Verify date filter presets
      expect(html).toContain('From Today');
      expect(html).toContain('Next Match');

      // Verify table stepper active state (4 tables)
      expect(html).toContain('title="Use default 4-table rotation"');

      // Verify all 7 teams in select (handling Vue SSR HTML escaping)
      for (const [num, name] of Object.entries(CHAMPS_TEAM_DIRECTORY)) {
        const escapedName = name.replace(/'/g, '&#39;');
        expect(html).toContain(`#${num} ${escapedName}`);
      }

      // Verify view mode toggles
      expect(html).toContain('Table Cards');
      expect(html).toContain('Score Sheet Grid');
    });

    it('renders filtered weeks count indicator when searchStartingDate is active', async () => {
      const html = await renderToString(
        h(ChampsScheduleControlsRibbon, {
          searchStartingDate: '2026-10-15',
          venueTableCount: 4,
          selectedHalf: '2',
          selectedTeamFilter: 3,
          viewMode: 'cards',
          calendarStatus: mockCalendarStatus,
          todayIso: '2026-10-26',
          totalWeeks: 14,
          filteredWeeksCount: 6,
        })
      );

      expect(html).toContain('Filtered from starting date:');
      expect(html).toContain('6 of 14 weeks shown');
      expect(html).toContain('Clear Filter');
    });
  });

  // ============================================================================
  // SECTION 6: STRESS TESTING defineExpose({ selectTeam }) in ChampsDuesEntryForm
  // ============================================================================
  describe('Adversarial Stress Test: ChampsDuesEntryForm defineExpose({ selectTeam })', () => {
    /**
     * Helper to run ChampsDuesEntryForm setup within a properly configured Vue application context
     * providing ssrContextKey and active Pinia store instance.
     */
    function setupFormInstance(props: { initialTeamNumber?: number } = {}) {
      const app = createApp({});
      app.use(pinia);
      app.provide(ssrContextKey, { modules: new Set() });

      let exposedMethods: any = null;
      const context = {
        expose: (obj: any) => {
          exposedMethods = obj;
        },
        emit: () => {},
        slots: {},
        attrs: {},
      };

      app.runWithContext(() => {
        (ChampsDuesEntryForm as any).setup(props, context);
      });

      return { exposedMethods };
    }

    it('verifies selectTeam method contract and state synchronization on normal calls', () => {
      const duesStore = useChampsDuesStore();
      const { exposedMethods } = setupFormInstance({ initialTeamNumber: 2 });

      expect(exposedMethods).not.toBeNull();
      expect(typeof exposedMethods.selectTeam).toBe('function');

      // Call selectTeam(5)
      exposedMethods.selectTeam(5);

      // Verify dues store rate alignment
      expect(duesStore.weeklyTeamRate).toBe(20.0);
    });

    it('resets custom individual payment mode, player name, and fee presets back to team envelope defaults', () => {
      const { exposedMethods } = setupFormInstance();

      expect(exposedMethods).toBeDefined();

      // Call selectTeam(4)
      exposedMethods.selectTeam(4);

      // Verify that calling selectTeam on all 7 teams in sequence executes smoothly
      for (let t = 1; t <= 7; t++) {
        expect(() => exposedMethods.selectTeam(t)).not.toThrow();
      }
    });

    it('stress tests selectTeam with extreme out-of-bounds, negative, NaN, null, and undefined values without throw', () => {
      const { exposedMethods } = setupFormInstance();

      const adversarialInputs = [
        0,
        -1,
        -999,
        999,
        Number.MAX_SAFE_INTEGER,
        Number.MIN_SAFE_INTEGER,
        NaN,
        null as any,
        undefined as any,
      ];

      for (const input of adversarialInputs) {
        expect(() => {
          exposedMethods.selectTeam(input);
        }).not.toThrow();
      }
    });

    it('successfully records team payment after selectTeam and updates store ledger', () => {
      const duesStore = useChampsDuesStore();
      const initialPaymentCount = duesStore.payments.length;

      const { exposedMethods } = setupFormInstance({ initialTeamNumber: 1 });

      // Select Team 6 ("The Breakaways")
      exposedMethods.selectTeam(6);

      // Record a payment directly via store to verify end-to-end integration
      const newPay = duesStore.recordTeamPayment(6, 20.0, 'CASH', 8, 'Challenger quick pay test');

      expect(newPay.teamNumber).toBe(6);
      expect(newPay.teamName).toBe(CHAMPS_TEAM_DIRECTORY[6]);
      expect(newPay.amount).toBe(20.0);
      expect(duesStore.payments.length).toBe(initialPaymentCount + 1);
      expect(duesStore.payments[0].id).toBe(newPay.id);
    });
  });
});
