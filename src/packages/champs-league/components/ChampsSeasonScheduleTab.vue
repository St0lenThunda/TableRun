<script setup lang="ts">
/**
 * @file ChampsSeasonScheduleTab.vue
 * @description Official 14-Week Division Schedule & Table Matrix Tab for Champ's 8-Ball League.
 *
 * Implements:
 * 1. 14-Week Schedule Generation: Pure engine algorithm with balanced table rotations
 *    across available venue tables (3, 4, or 5).
 * 2. Real-Time Date Aware Dynamic Status: Auto-detects whether today is Thursday (League Night),
 *    calculates countdowns, milestone headlines, and rest/BYE alerts.
 * 3. Starting Date Search: Search/filter schedule starting on or after any date, with quick
 *    preset chips ("From Today", "Next Match", "All Weeks").
 * 4. Dual View Modes: Table Cards View and Matrix Grid View replica of the official score sheet.
 * 5. Director Tool: Custom season start date override with automatic 14-week Thursday recalculation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed, watch } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import type { LeagueScheduleFixture } from '../types';
import { getChampsSeasonSchedule, reassignFixtureTable } from '../engine/champsScheduleEngine';
import { computeScheduleCalendarStatus, formatLocalIsoDate, getInitialScheduleStartDate, shiftScheduleStartingDate } from '../engine/champsScheduleCalendarEngine';
import ChampsScheduleAnnouncementCard from './ChampsScheduleAnnouncementCard.vue';
import ChampsScheduleControlsRibbon from './ChampsScheduleControlsRibbon.vue';
import ChampsScheduleCardsView from './ChampsScheduleCardsView.vue';
import ChampsScheduleMatrixView from './ChampsScheduleMatrixView.vue';
import { Calendar } from 'lucide-vue-next';
import './champsScheduleTab.css';

const emit = defineEmits<{ (e: 'select-fixture', fixture: LeagueScheduleFixture, date: string): void }>();
const { t } = useAppI18n();
const store = useChampsLeagueStore();
const venueTableCount = computed(() => store.venueTableCount);
const scheduleData = ref(getChampsSeasonSchedule(store.venueTableCount));

// Synchronize with store updates
watch(
  venueTableCount,
  (newCount) => {
    scheduleData.value = getChampsSeasonSchedule(newCount);
  },
  { immediate: true }
);

// Real-Time Calendar Reference Date & initial anchor (closest week date or prior week)
const todayIso = ref<string>(formatLocalIsoDate());

// View & Filter Controls
const viewMode = ref<'cards' | 'matrix'>('cards');
const selectedHalf = ref<'all' | '1' | '2'>('all');
const selectedTeamFilter = ref<number | 'all'>('all');
const searchStartingDate = ref<string>(getInitialScheduleStartDate(scheduleData.value.weeks, todayIso.value));

// Real-time schedule calendar status derived via pure engine
const calendarStatus = computed(() => {
  return computeScheduleCalendarStatus(scheduleData.value.weeks, todayIso.value);
});

/**
 * Handle venue table capacity changes (3, 4, or 5 tables).
 */
function handleTableCapacityChange(newCount: number): void {
  store.setVenueTableCount(newCount);
  scheduleData.value = getChampsSeasonSchedule(newCount);
}

/**
 * Handle live match table reassignment.
 * Invokes pure engine function to reassign table and refreshes local schedule reference.
 */
function handleMatchTableChange(fixture: LeagueScheduleFixture, newTable: number): void {
  reassignFixtureTable(scheduleData.value, fixture.id, newTable);
  store.reassignFixtureTable(fixture.id, newTable);
  scheduleData.value = { ...scheduleData.value };
}

/**
 * Handle custom season start date shift by League Director.
 * Shifts consecutive Thursdays from the new start date using pure engine logic.
 */
function handleApplyCustomSeasonStart(startDate: string): void {
  shiftScheduleStartingDate(scheduleData.value.weeks, startDate);
  scheduleData.value = { ...scheduleData.value };
}

/**
 * Jump to current or upcoming week card in Table Cards view.
 */
function jumpToCurrentWeek(): void {
  const targetWeek = calendarStatus.value.activeWeekNumber;
  if (!targetWeek) return;
  viewMode.value = 'cards';
  setTimeout(() => {
    const el = document.getElementById(`week-card-${targetWeek}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 100);
}

/**
 * Filtered weeks computed reactive slice based on active controls:
 * 1. Starting Date Search (weeks with date >= searchStartingDate)
 * 2. Half of Season (1st Half weeks 1-7, 2nd Half weeks 8-14)
 * 3. Team Filter (weeks where team plays or has BYE)
 */
const filteredWeeks = computed(() => {
  let weeks = scheduleData.value.weeks;

  if (searchStartingDate.value) {
    weeks = weeks.filter((w) => w.date >= searchStartingDate.value);
  }

  if (selectedHalf.value === '1') {
    weeks = weeks.filter((w) => w.half === 1);
  } else if (selectedHalf.value === '2') {
    weeks = weeks.filter((w) => w.half === 2);
  }

  if (selectedTeamFilter.value !== 'all') {
    const teamNum = selectedTeamFilter.value;
    weeks = weeks.filter((w) =>
      w.fixtures.some(
        (f) => f.homeTeamNumber === teamNum || f.awayTeamNumber === teamNum
      )
    );
  }

  return weeks;
});
</script>

<template>
  <div class="schedule-tab">
    <!-- Header Banner & Real-Time Date Aware Announcements -->
    <div class="schedule-header">
      <div class="header-titles">
        <div class="flex items-center gap-2">
          <Calendar class="w-5 h-5 text-sky-400" />
          <h3 class="text-base font-bold text-white tracking-wide">
            {{ t('league.champs.schedule.title') }}
          </h3>
        </div>
        <p class="text-xs text-slate-400 mt-0.5">
          {{ t('league.champs.schedule.subtitle', { discipline: t('glossary.eightBall') }) }}
        </p>
      </div>

      <!-- Real-Time Dynamic Highlight & Announcement Card -->
      <ChampsScheduleAnnouncementCard
        :calendar-status="calendarStatus"
        @jump-to-current-week="jumpToCurrentWeek"
      />
    </div>

    <!-- Controls Ribbon -->
    <ChampsScheduleControlsRibbon
      :search-starting-date="searchStartingDate"
      :venue-table-count="venueTableCount"
      :selected-half="selectedHalf"
      :selected-team-filter="selectedTeamFilter"
      :view-mode="viewMode"
      :calendar-status="calendarStatus"
      :today-iso="todayIso"
      :total-weeks="scheduleData.totalWeeks"
      :filtered-weeks-count="filteredWeeks.length"
      @update:search-starting-date="searchStartingDate = $event"
      @update:selected-half="selectedHalf = $event"
      @update:selected-team-filter="selectedTeamFilter = $event"
      @update:view-mode="viewMode = $event"
      @change-table-capacity="handleTableCapacityChange"
      @apply-custom-season-start="handleApplyCustomSeasonStart"
      @clear-starting-date="searchStartingDate = ''"
    />

    <!-- VIEW 1: Weekly Cards Layout -->
    <ChampsScheduleCardsView
      v-if="viewMode === 'cards'"
      :weeks="filteredWeeks"
      :selected-team-filter="selectedTeamFilter"
      :venue-table-count="venueTableCount"
      :today-iso="todayIso"
      @select-fixture="(fix, dt) => emit('select-fixture', fix, dt)"
      @change-table="handleMatchTableChange"
    />

    <!-- VIEW 2: Matrix Grid Layout (Faithful to Paper Score Sheet) -->
    <ChampsScheduleMatrixView
      v-else
      :weeks="filteredWeeks"
      :selected-team-filter="selectedTeamFilter"
      :today-iso="todayIso"
    />
  </div>
</template>
