<script setup lang="ts">
/**
 * @file ChampsSeasonScheduleTab.vue
 * @description Interactive 14-week schedule orchestrator for Champ's 8-Ball League.
 *
 * Real-Time Calendar Awareness & Starting Date Search:
 * - Knows today's exact date and synchronizes week completion (`isCompleted`, `isCurrent`).
 * - Dynamic real-time announcements: live countdowns ("TONIGHT", "TOMORROW", "IN X DAYS"),
 *   milestone recognition, and BYE team alerts.
 * - Starting Date Search: Filter fixtures starting on or after any chosen date,
 *   with one-tap presets ("From Today", "Next Match", "All Weeks").
 * - Director Tool: Shift entire 14-week season starting date dynamically.
 * - Supports 3, 4, or 5+ venue tables, table reassignment, and table conflict auditing.
 *
 * Anti-God Component Rule: Modular architecture (< 500 lines threshold) with subcomponents:
 * - ChampsScheduleCardsView.vue (Weekly cards with inline table pickers and bye banners)
 * - ChampsScheduleMatrixView.vue (Paper score sheet grid layout)
 * - champsScheduleTab.css (Extracted stylesheet for design tokens & layout)
 */

import { ref, computed, watch } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  getChampsSeasonSchedule,
  rebalanceScheduleTables,
  CHAMPS_TEAM_DIRECTORY,
} from '../engine/champsScheduleEngine';
import {
  computeScheduleCalendarStatus,
  syncScheduleWeeksWithCalendar,
  filterScheduleByStartingDate,
  shiftScheduleStartingDate,
  formatLocalIsoDate,
  formatCalendarDateLabel,
} from '../engine/champsScheduleCalendarEngine';
import type { LeagueScheduleWeek, LeagueScheduleFixture } from '../types';
import ChampsScheduleCardsView from './ChampsScheduleCardsView.vue';
import ChampsScheduleMatrixView from './ChampsScheduleMatrixView.vue';
import {
  Calendar,
  Layers,
  Filter,
  Sparkles,
  Sliders,
  Search,
  X,
  Coffee,
  Clock,
  Target,
  Settings,
  CalendarDays,
} from 'lucide-vue-next';
import './champsScheduleTab.css';

const emit = defineEmits<{
  (e: 'select-fixture', fixture: LeagueScheduleFixture, date: string): void;
}>();

// Schedule SSOT state (reactive)
const store = useChampsLeagueStore();
const venueTableCount = computed(() => store.venueTableCount);
const scheduleData = ref(getChampsSeasonSchedule(store.venueTableCount));

// Synchronize with store updates
watch(
  () => store.venueTableCount,
  (newCount) => {
    rebalanceScheduleTables(scheduleData.value, newCount);
  },
);

// Today's real local date (YYYY-MM-DD)
const todayIso = formatLocalIsoDate();

// Synchronize initial completion and active focus flags with real calendar
syncScheduleWeeksWithCalendar(scheduleData.value.weeks, todayIso);

// Dynamic reactive schedule calendar announcements
const calendarStatus = computed(() =>
  computeScheduleCalendarStatus(scheduleData.value.weeks, todayIso)
);

// Filter and Search states
const selectedHalf = ref<'all' | '1' | '2'>('all');
const selectedTeamFilter = ref<number | 'all'>('all');
const viewMode = ref<'cards' | 'matrix'>('cards');
const searchStartingDate = ref<string>('');

// Director Season Start Date Editor state
const showDirectorStartEditor = ref<boolean>(false);
const customSeasonStartDate = ref<string>('2026-09-03');

/**
 * Handle venue table count change (e.g. 3, 4, or 5 tables).
 */
function handleTableCapacityChange(count: number): void {
  store.setVenueTableCount(count);
  rebalanceScheduleTables(scheduleData.value, count);
}

/**
 * Reassign an individual match to a new table.
 */
function handleMatchTableChange(fixture: LeagueScheduleFixture, newTable: number): void {
  fixture.tableNumber = newTable;
}

/**
 * Sets the starting date search filter to a specific ISO date.
 */
function setStartingDateFilter(dateIso: string): void {
  searchStartingDate.value = dateIso;
}

/**
 * Clears the starting date search filter to display all weeks.
 */
function clearStartingDateFilter(): void {
  searchStartingDate.value = '';
}

/**
 * Smoothly scrolls the viewport to the currently active or upcoming week card.
 */
function jumpToCurrentWeek(): void {
  if (!calendarStatus.value.activeWeekNumber) return;
  const targetId =
    viewMode.value === 'cards'
      ? `week-card-${calendarStatus.value.activeWeekNumber}`
      : `matrix-week-row-${calendarStatus.value.activeWeekNumber}`;
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

/**
 * Director Action: Shift the official season start date and recalculate all 14 Thursdays.
 */
function handleApplyCustomSeasonStart(): void {
  if (!customSeasonStartDate.value) return;
  shiftScheduleStartingDate(scheduleData.value.weeks, customSeasonStartDate.value);
  syncScheduleWeeksWithCalendar(scheduleData.value.weeks, todayIso);
  showDirectorStartEditor.value = false;
}

/**
 * Filtered weeks based on starting date search and user selections.
 */
const filteredWeeks = computed<LeagueScheduleWeek[]>(() => {
  let weeks = scheduleData.value.weeks;

  // 1. Starting date search / filter
  if (searchStartingDate.value && searchStartingDate.value.trim() !== '') {
    weeks = filterScheduleByStartingDate(weeks, searchStartingDate.value);
  }

  // 2. Half filter
  if (selectedHalf.value === '1') {
    weeks = weeks.filter((w) => w.half === 1);
  } else if (selectedHalf.value === '2') {
    weeks = weeks.filter((w) => w.half === 2);
  }

  // 3. Team filter
  if (selectedTeamFilter.value !== 'all') {
    const teamNum = Number(selectedTeamFilter.value);
    weeks = weeks.filter((w) =>
      w.fixtures.some((f) => f.homeTeamNumber === teamNum || f.awayTeamNumber === teamNum)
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
            14-Week Division Schedule & Table Matrix
          </h3>
        </div>
        <p class="text-xs text-slate-400 mt-0.5">
          Champ's 8-Ball League · Thursdays · 7 Teams (3 Active Matches + 1 BYE per night)
        </p>
      </div>

      <!-- Real-Time Dynamic Highlight & Announcement Card -->
      <div
        class="announcement-card"
        :class="{
          'is-tonight': calendarStatus.isLeagueNight,
          'is-upcoming': !calendarStatus.isLeagueNight && calendarStatus.daysUntilNextNight > 0,
          'is-completed': calendarStatus.seasonPhase === 'COMPLETED',
        }"
      >
        <div class="announcement-top-row">
          <div class="status-badge-cluster">
            <span v-if="calendarStatus.isLeagueNight" class="pulse-indicator"></span>
            <Sparkles v-if="calendarStatus.isLeagueNight" class="w-4 h-4 text-amber-400" />
            <Clock v-else-if="calendarStatus.daysUntilNextNight === 1" class="w-4 h-4 text-cyan-400" />
            <Calendar v-else class="w-4 h-4 text-sky-400" />
            <span class="announcement-badge-text">{{ calendarStatus.statusPillText }}</span>
          </div>
          <span class="today-date-text">Today: {{ calendarStatus.todayLabel }}</span>
        </div>

        <div class="announcement-headline">
          <strong>{{ calendarStatus.headline }}</strong>
        </div>

        <div class="announcement-subtext">
          {{ calendarStatus.milestoneDescription }}
        </div>

        <div class="announcement-chips-row">
          <span v-if="calendarStatus.activeWeek" class="announcement-chip bye-chip">
            <Coffee class="w-3.5 h-3.5 text-amber-400" />
            <span>{{ calendarStatus.byeTeamNotice }}</span>
          </span>
          <span v-if="calendarStatus.matchupSummary" class="announcement-chip tables-chip">
            {{ calendarStatus.matchupSummary }}
          </span>
          <button
            v-if="calendarStatus.activeWeek"
            type="button"
            class="btn-jump-active"
            title="Jump to current / upcoming week"
            @click="jumpToCurrentWeek"
          >
            <Target class="w-3.5 h-3.5 text-sky-400" />
            <span>Jump to Week {{ calendarStatus.activeWeekNumber }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Controls Ribbon -->
    <div class="controls-ribbon">
      <!-- Starting Date Search & Preset Ribbon -->
      <div class="filter-group date-search-group">
        <span class="filter-label"><Search class="w-3.5 h-3.5 text-sky-400" /> Start Date:</span>
        <div class="date-input-wrapper">
          <input
            v-model="searchStartingDate"
            type="date"
            class="date-search-input"
            title="Filter schedule starting on or after this date"
            aria-label="Filter schedule starting on or after this date"
          />
          <button
            v-if="searchStartingDate"
            type="button"
            class="clear-date-btn"
            title="Clear date filter"
            aria-label="Clear date filter"
            @click="clearStartingDateFilter"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Quick Starting Date Presets -->
        <button
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === todayIso }"
          title="Filter schedule starting from today forward"
          @click="setStartingDateFilter(todayIso)"
        >
          From Today
        </button>

        <button
          v-if="calendarStatus.activeWeek"
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === calendarStatus.activeWeek.date }"
          title="Filter from upcoming match date forward"
          @click="setStartingDateFilter(calendarStatus.activeWeek.date)"
        >
          Next Match
        </button>

        <button
          v-if="searchStartingDate"
          class="pill-btn date-quick-btn reset-btn"
          title="Show all 14 weeks"
          @click="clearStartingDateFilter"
        >
          All Weeks
        </button>
      </div>

      <!-- Venue Tables Capacity Selector (3, 4, 5 tables) -->
      <div class="filter-group">
        <span class="filter-label"><Sliders class="w-3.5 h-3.5 text-sky-400" /> Tables:</span>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 3 }"
          title="Rebalance schedule for 3 available tables"
          @click="handleTableCapacityChange(3)"
        >
          3
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 4 }"
          title="Use default 4-table rotation"
          @click="handleTableCapacityChange(4)"
        >
          4
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 5 }"
          title="Expand schedule across 5 available tables"
          @click="handleTableCapacityChange(5)"
        >
          5
        </button>
      </div>

      <!-- Half Filter -->
      <div class="filter-group">
        <span class="filter-label"><Layers class="w-3.5 h-3.5" /> Half:</span>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === 'all' }"
          @click="selectedHalf = 'all'"
        >
          All (14 Wks)
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '1' }"
          @click="selectedHalf = '1'"
        >
          1st Half
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '2' }"
          @click="selectedHalf = '2'"
        >
          2nd Half
        </button>
      </div>

      <!-- Team Filter -->
      <div class="filter-group">
        <span class="filter-label"><Filter class="w-3.5 h-3.5" /> Team:</span>
        <select
          v-model="selectedTeamFilter"
          class="team-select"
          aria-label="Filter schedule by team"
        >
          <option value="all">All 7 Teams</option>
          <option
            v-for="(name, num) in CHAMPS_TEAM_DIRECTORY"
            :key="num"
            :value="Number(num)"
          >
            #{{ num }} {{ name }}
          </option>
        </select>
      </div>

      <!-- Director Season Start Date Config Button -->
      <button
        type="button"
        class="director-config-btn"
        :class="{ active: showDirectorStartEditor }"
        title="Adjust Season Starting Date (Director Tool)"
        @click="showDirectorStartEditor = !showDirectorStartEditor"
      >
        <Settings class="w-3.5 h-3.5" />
        <span>Season Start</span>
      </button>

      <!-- View Toggle -->
      <div class="view-toggle">
        <button
          class="pill-btn"
          :class="{ active: viewMode === 'cards' }"
          @click="viewMode = 'cards'"
        >
          Table Cards
        </button>
        <button
          class="pill-btn"
          :class="{ active: viewMode === 'matrix' }"
          @click="viewMode = 'matrix'"
        >
          Score Sheet Grid
        </button>
      </div>
    </div>

    <!-- Director Season Start Date Popover / Bar -->
    <div v-if="showDirectorStartEditor" class="director-date-editor">
      <div class="flex items-center gap-2">
        <CalendarDays class="w-4 h-4 text-amber-400" />
        <span class="text-xs font-bold text-slate-200">Director Tool — Season Starting Date:</span>
      </div>
      <input
        v-model="customSeasonStartDate"
        type="date"
        class="date-search-input"
        aria-label="Custom season starting date"
      />
      <button
        type="button"
        class="btn-apply-start-date"
        @click="handleApplyCustomSeasonStart"
      >
        Shift All 14 Weeks
      </button>
      <button
        type="button"
        class="btn-cancel-editor"
        @click="showDirectorStartEditor = false"
      >
        Cancel
      </button>
    </div>

    <!-- Active Starting Date Search Indicator -->
    <div v-if="searchStartingDate" class="active-filter-indicator">
      <span class="text-xs text-sky-300">
        Filtered from starting date:
        <strong class="text-white">{{ formatCalendarDateLabel(searchStartingDate) }}</strong>
        ({{ filteredWeeks.length }} of {{ scheduleData.totalWeeks }} weeks shown)
      </span>
      <button
        type="button"
        class="btn-clear-chip"
        @click="clearStartingDateFilter"
      >
        <X class="w-3 h-3" />
        <span>Clear Filter</span>
      </button>
    </div>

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
