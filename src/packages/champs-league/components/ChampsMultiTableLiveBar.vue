<script setup lang="ts">
/**
 * @file ChampsMultiTableLiveBar.vue
 * @description Multi-Table Live Leaderboard Bar for simultaneous league night play.
 *
 * Implements ADR-020 by surfacing live scores across all 3 active tables in the venue
 * along with the BYE team, allowing captains, tournament directors, and spectators to
 * seamlessly toggle between simultaneous fixtures without cross-table sync collisions.
 */

import { computed, ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { getChampsSeasonSchedule } from '../engine/champsScheduleEngine';
import { computeScheduleCalendarStatus } from '../engine/champsScheduleCalendarEngine';
import { ArrowLeft, Coffee, ChevronDown, ChevronUp } from 'lucide-vue-next';
import './champsMultiTable.css';

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const venueTableCount = computed(() => store.venueTableCount);
const {
  isViewingOwnTable,
  myCaptainFixtureId,
  myCaptainTableNumber,
} = useChampsSession();

const STORAGE_KEY_COLLAPSED = 'tablerun_champs_live_tables_collapsed';
const isCollapsed = ref<boolean>(loadPersistedCollapsed());

function loadPersistedCollapsed(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY_COLLAPSED);
    if (val === null) return true; // Default to collapsed so match scoresheet takes center stage
    return val === 'true';
  } catch {
    return true;
  }
}

function toggleCollapse(): void {
  isCollapsed.value = !isCollapsed.value;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY_COLLAPSED, String(isCollapsed.value));
    }
  } catch {}
}

/**
 * Resolves the relevant week entity for tonight:
 * Uses active sheet's week if available, otherwise resolves through the calendar engine.
 */
const targetWeek = computed(() => {
  const schedule = getChampsSeasonSchedule(store.venueTableCount);
  if (store.activeSheet.weekNumber) {
    const found = schedule.weeks.find((w) => w.weekNumber === store.activeSheet.weekNumber);
    if (found) return found;
  }
  const calendarStatus = computeScheduleCalendarStatus(schedule.weeks);
  return calendarStatus.activeWeek || schedule.weeks[0];
});

/**
 * Active table fixtures playing concurrently on tables (excludes BYE).
 */
const activeFixtures = computed(() => {
  if (!targetWeek.value) return [];
  return targetWeek.value.fixtures.filter((f) => !f.isBye && f.tableNumber);
});

/**
 * BYE team resting tonight.
 */
const byeFixture = computed(() => {
  if (!targetWeek.value) return null;
  return targetWeek.value.fixtures.find((f) => f.isBye) || null;
});

/**
 * Retrieves the total match points for a given fixture ID from liveSheets or activeSheet.
 */
function getFixtureScore(fixtureId: string): { home: number; away: number } {
  if (store.activeSheet.fixtureId === fixtureId) {
    return {
      home: store.activeSheet.totalMatchPoints.home,
      away: store.activeSheet.totalMatchPoints.away,
    };
  }
  const live = store.liveSheets[fixtureId];
  if (live) {
    return {
      home: live.totalMatchPoints.home,
      away: live.totalMatchPoints.away,
    };
  }
  return { home: 0, away: 0 };
}

/**
 * Returns human-readable status badge for a table fixture.
 */
function getMatchStatusLabel(fixtureId: string): string {
  const sheet = store.activeSheet.fixtureId === fixtureId ? store.activeSheet : store.liveSheets[fixtureId];
  if (!sheet) return t('league.champs.multiTable.statusUpcoming');
  if (sheet.status === 'signed') return t('league.champs.multiTable.statusFinal');
  if (sheet.status === 'completed') return t('league.champs.multiTable.statusScored');
  const hasRacks = sheet.rounds.some((r) => r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null));
  return hasRacks ? t('league.champs.multiTable.statusLive') : t('league.champs.multiTable.statusReady');
}

function handleTableClick(fixtureId: string): void {
  store.switchActiveFixture(fixtureId);
}

function returnToMyTable(): void {
  if (myCaptainFixtureId.value) {
    store.switchActiveFixture(myCaptainFixtureId.value);
  }
}
</script>

<template>
  <div
    class="multi-table-live-bar"
    :class="{ 'is-collapsed': isCollapsed }"
    role="region"
    :aria-label="t('league.champs.multiTable.regionAria')"
  >
    <!-- 1. ULTRA-COMPACT MINIMIZED STRIP (<32px height) -->
    <div v-if="isCollapsed" class="live-bar-minimized-strip">
      <div class="minimized-lead">
        <span class="live-pulse-dot" />
        <span class="minimized-label">{{ t('league.champs.multiTable.tablesLabel') }}</span>
      </div>

      <div class="minimized-ticker">
        <button
          v-for="fixture in activeFixtures"
          :key="fixture.id"
          type="button"
          class="mini-ticker-chip"
          :class="{
            'is-active-view': store.activeSheet.fixtureId === fixture.id,
            'is-my-captain-table': myCaptainFixtureId === fixture.id,
          }"
          :title="t('league.champs.multiTable.miniChipTitle', { table: fixture.tableNumber, home: fixture.homeTeamName, away: fixture.awayTeamName })"
          @click.stop="handleTableClick(fixture.id)"
        >
          <span class="mini-chip-t">T{{ fixture.tableNumber }}</span>
          <span class="mini-chip-score">
            {{ getFixtureScore(fixture.id).home }}-{{ getFixtureScore(fixture.id).away }}
          </span>
        </button>

        <span v-if="byeFixture" class="mini-bye-chip" :title="t('league.champs.multiTable.byeTitle', { team: byeFixture.homeTeamName })">
          {{ t('league.champs.multiTable.byeShort', { num: byeFixture.homeTeamNumber }) }}
        </span>
      </div>

      <div class="minimized-actions">
        <button
          v-if="!isViewingOwnTable && myCaptainFixtureId"
          type="button"
          class="mini-btn-return"
          :title="t('league.champs.multiTable.returnMyTableTitle', { table: myCaptainTableNumber })"
          @click="returnToMyTable"
        >
          <ArrowLeft :size="11" />
          <span>T{{ myCaptainTableNumber }}</span>
        </button>

        <button
          type="button"
          class="mini-btn-expand"
          :title="t('league.champs.multiTable.expandTitle')"
          aria-expanded="false"
          @click="toggleCollapse"
        >
          <ChevronDown :size="13" />
          <span>{{ t('league.champs.multiTable.tablesExpand') }}</span>
        </button>
      </div>
    </div>

    <!-- 2. EXPANDED FULL VIEW -->
    <template v-else>
      <div class="multi-table-header">
        <div class="header-left">
          <span class="live-pulse-dot" />
          <span class="bar-title">{{ t('league.champs.multiTable.headerTitle', { week: targetWeek?.weekNumber ?? '' }) }}</span>
          <span v-if="!isViewingOwnTable && myCaptainFixtureId" class="guest-pill">
            {{ t('league.champs.multiTable.spectatorPill', { table: store.activeSheet.tableNumber || '?' }) }}
          </span>
        </div>

        <div class="header-right">
          <!-- Venue Tables Capacity Stepper (3 to 8 tables) -->
          <div class="tables-capacity-dock" :title="t('league.champs.multiTable.capacityTitle')">
            <span class="capacity-label">{{ t('league.champs.multiTable.tablesLabel') }}</span>
            <div class="capacity-pill-group" role="group" :aria-label="t('league.champs.multiTable.capacityAria')">
              <button
                type="button"
                class="capacity-pill-btn capacity-stepper-btn"
                :disabled="venueTableCount <= 3"
                :aria-label="t('league.champs.multiTable.removeTableAria')"
                :title="t('league.champs.multiTable.removeTableTitle')"
                @click.stop="store.removeLeagueTable()"
              >
                -
              </button>
              <span class="capacity-count-readout" aria-live="polite">{{ venueTableCount }}</span>
              <button
                type="button"
                class="capacity-pill-btn capacity-stepper-btn"
                :disabled="venueTableCount >= 8"
                :aria-label="t('league.champs.multiTable.addTableAria')"
                :title="t('league.champs.multiTable.addTableTitle')"
                @click.stop="store.addLeagueTable()"
              >
                +
              </button>
            </div>
          </div>

          <button
            v-if="!isViewingOwnTable && myCaptainFixtureId"
            type="button"
            class="btn-return-my-table"
            @click="returnToMyTable"
          >
            <ArrowLeft :size="12" />
            <span>{{ t('league.champs.multiTable.backToMyTable', { table: myCaptainTableNumber }) }}</span>
          </button>

          <button
            type="button"
            class="btn-toggle-collapse"
            :title="t('league.champs.multiTable.minimizeTitle')"
            :aria-expanded="true"
            @click="toggleCollapse"
          >
            <ChevronUp :size="14" />
            <span>{{ t('league.champs.multiTable.minimize') }}</span>
          </button>
        </div>
      </div>

      <!-- Tables Strip: 3-5 Active Tables + BYE -->
      <div class="tables-strip">
        <button
          v-for="fixture in activeFixtures"
          :key="fixture.id"
          type="button"
          class="table-card-btn"
          :class="{
            'is-active-view': store.activeSheet.fixtureId === fixture.id,
            'is-my-captain-table': myCaptainFixtureId === fixture.id,
          }"
          :title="t('league.champs.multiTable.cardTitle', { table: fixture.tableNumber, home: fixture.homeTeamName, away: fixture.awayTeamName })"
          @click="handleTableClick(fixture.id)"
        >
          <div class="table-card-top">
            <span class="table-num-badge">T{{ fixture.tableNumber }}</span>
            <span class="round-indicator">{{ getMatchStatusLabel(fixture.id) }}</span>
          </div>
          <div class="table-card-teams">
            <div class="team-row home">
              <span class="team-name">{{ fixture.homeTeamName }}</span>
              <span class="team-score">{{ getFixtureScore(fixture.id).home }}</span>
            </div>
            <div class="team-row away">
              <span class="team-name">{{ fixture.awayTeamName }}</span>
              <span class="team-score">{{ getFixtureScore(fixture.id).away }}</span>
            </div>
          </div>
        </button>

        <!-- BYE Badge -->
        <div v-if="byeFixture" class="bye-card-chip">
          <Coffee :size="13" class="text-slate-400" />
          <div class="bye-info">
            <span class="bye-label">{{ t('common.bye') }}</span>
            <span class="bye-name">#{{ byeFixture.homeTeamNumber }} {{ byeFixture.homeTeamName }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.capacity-stepper-btn {
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  font-weight: 800;
}

.capacity-stepper-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.capacity-count-readout {
  min-width: 28px;
  text-align: center;
  font-weight: 800;
  font-size: 0.9rem;
  color: #f8fafc;
}
</style>

