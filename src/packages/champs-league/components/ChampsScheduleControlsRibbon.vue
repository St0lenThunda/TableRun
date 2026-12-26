<script setup lang="ts">
/**
 * @file ChampsScheduleControlsRibbon.vue
 * @description Controls ribbon for Champ's 8-Ball League schedule tab.
 * Includes starting date search & presets ("From Today", "Next Match", "All Weeks"),
 * venue table capacity stepper (3, 4, 5 tables), half filter, team filter,
 * director season start date editor, and cards vs matrix view mode toggle.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';
import { formatCalendarDateLabel, type ScheduleCalendarAnnouncement } from '../engine/champsScheduleCalendarEngine';
import { Search, X, Sliders, Layers, Filter, Settings, CalendarDays } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  searchStartingDate: string;
  venueTableCount: number;
  selectedHalf: 'all' | '1' | '2';
  selectedTeamFilter: number | 'all';
  viewMode: 'cards' | 'matrix';
  calendarStatus: ScheduleCalendarAnnouncement;
  todayIso: string;
  totalWeeks: number;
  filteredWeeksCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:searchStartingDate', val: string): void;
  (e: 'update:selectedHalf', val: 'all' | '1' | '2'): void;
  (e: 'update:selectedTeamFilter', val: number | 'all'): void;
  (e: 'update:viewMode', val: 'cards' | 'matrix'): void;
  (e: 'change-table-capacity', capacity: number): void;
  (e: 'apply-custom-season-start', startDate: string): void;
  (e: 'clear-starting-date'): void;
}>();

const showDirectorStartEditor = ref<boolean>(false);
const customSeasonStartDate = ref<string>(props.todayIso || '2026-09-03');

function handleApplyCustomSeasonStart(): void {
  if (!customSeasonStartDate.value) return;
  emit('apply-custom-season-start', customSeasonStartDate.value);
  showDirectorStartEditor.value = false;
}
</script>

<template>
  <div>
    <!-- Controls Ribbon -->
    <div class="controls-ribbon">
      <!-- Starting Date Search & Preset Ribbon -->
      <div class="filter-group date-search-group">
        <span class="filter-label"><Search class="w-3.5 h-3.5 text-sky-400" /> {{ t('league.champs.schedule.startDateLabel') }}</span>
        <div class="date-input-wrapper">
          <input
            :value="searchStartingDate"
            type="date"
            class="date-search-input"
            :title="t('league.champs.schedule.dateFilterAria')"
            :aria-label="t('league.champs.schedule.dateFilterAria')"
            @input="emit('update:searchStartingDate', ($event.target as HTMLInputElement).value)"
          />
          <button
            v-if="searchStartingDate"
            type="button"
            class="clear-date-btn"
            :title="t('league.champs.schedule.clearDateTitle')"
            :aria-label="t('league.champs.schedule.clearDateTitle')"
            @click="emit('clear-starting-date')"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Quick Starting Date Presets -->
        <button
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === todayIso }"
          :title="t('league.champs.schedule.fromTodayTitle')"
          @click="emit('update:searchStartingDate', todayIso)"
        >
          {{ t('league.champs.schedule.fromToday') }}
        </button>

        <button
          v-if="calendarStatus.activeWeek"
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === calendarStatus.activeWeek.date }"
          :title="t('league.champs.schedule.nextMatchTitle')"
          @click="emit('update:searchStartingDate', calendarStatus.activeWeek.date)"
        >
          {{ t('league.champs.schedule.nextMatch') }}
        </button>

        <button
          v-if="searchStartingDate"
          class="pill-btn date-quick-btn reset-btn"
          :title="t('league.champs.schedule.allWeeksTitle')"
          @click="emit('clear-starting-date')"
        >
          {{ t('league.champs.schedule.allWeeks') }}
        </button>
      </div>

      <!-- Venue Tables Capacity Selector (3, 4, 5 tables) -->
      <div class="filter-group">
        <span class="filter-label"><Sliders class="w-3.5 h-3.5 text-sky-400" /> {{ t('league.champs.schedule.tablesLabel') }}</span>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 3 }"
          :title="t('league.champs.schedule.table3Title')"
          @click="emit('change-table-capacity', 3)"
        >
          3
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 4 }"
          :title="t('league.champs.schedule.table4Title')"
          @click="emit('change-table-capacity', 4)"
        >
          4
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 5 }"
          :title="t('league.champs.schedule.table5Title')"
          @click="emit('change-table-capacity', 5)"
        >
          5
        </button>
      </div>

      <!-- Half Filter -->
      <div class="filter-group">
        <span class="filter-label"><Layers class="w-3.5 h-3.5" /> {{ t('league.champs.schedule.halfLabel') }}</span>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === 'all' }"
          @click="emit('update:selectedHalf', 'all')"
        >
          {{ t('league.champs.schedule.all14Wks') }}
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '1' }"
          @click="emit('update:selectedHalf', '1')"
        >
          {{ t('league.champs.schedule.firstHalf') }}
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '2' }"
          @click="emit('update:selectedHalf', '2')"
        >
          {{ t('league.champs.schedule.secondHalf') }}
        </button>
      </div>

      <!-- Team Filter -->
      <div class="filter-group">
        <span class="filter-label"><Filter class="w-3.5 h-3.5" /> {{ t('league.champs.schedule.teamLabel') }}</span>
        <select
          :value="selectedTeamFilter"
          class="team-select"
          :aria-label="t('league.champs.schedule.teamFilterAria')"
          @change="emit('update:selectedTeamFilter', ($event.target as HTMLSelectElement).value === 'all' ? 'all' : Number(($event.target as HTMLSelectElement).value))"
        >
          <option value="all">{{ t('league.champs.schedule.all7Teams') }}</option>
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
        :title="t('league.champs.schedule.seasonStartTitle')"
        @click="showDirectorStartEditor = !showDirectorStartEditor"
      >
        <Settings class="w-3.5 h-3.5" />
        <span>{{ t('league.champs.schedule.seasonStart') }}</span>
      </button>

      <!-- View Toggle -->
      <div class="view-toggle">
        <button
          class="pill-btn"
          :class="{ active: viewMode === 'cards' }"
          @click="emit('update:viewMode', 'cards')"
        >
          {{ t('league.champs.schedule.tableCards') }}
        </button>
        <button
          class="pill-btn"
          :class="{ active: viewMode === 'matrix' }"
          @click="emit('update:viewMode', 'matrix')"
        >
          {{ t('league.champs.schedule.scoreSheetGrid') }}
        </button>
      </div>
    </div>

    <!-- Director Season Start Date Popover / Bar -->
    <div v-if="showDirectorStartEditor" class="director-date-editor">
      <div class="flex items-center gap-2">
        <CalendarDays class="w-4 h-4 text-amber-400" />
        <span class="text-xs font-bold text-slate-200">{{ t('league.champs.schedule.directorStartTool') }}</span>
      </div>
      <input
        v-model="customSeasonStartDate"
        type="date"
        class="date-search-input"
        :aria-label="t('league.champs.schedule.customStartAria')"
      />
      <button
        type="button"
        class="btn-apply-start-date"
        @click="handleApplyCustomSeasonStart"
      >
        {{ t('league.champs.schedule.shiftWeeks') }}
      </button>
      <button
        type="button"
        class="btn-cancel-editor"
        @click="showDirectorStartEditor = false"
      >
        {{ t('common.cancel') }}
      </button>
    </div>

    <!-- Active Starting Date Search Indicator -->
    <div v-if="searchStartingDate" class="active-filter-indicator">
      <span class="text-xs text-sky-300">
        {{ t('league.champs.schedule.filteredFrom') }}
        <strong class="text-white">{{ formatCalendarDateLabel(searchStartingDate) }}</strong>
        {{ t('league.champs.schedule.weeksShown', { shown: filteredWeeksCount, total: totalWeeks }) }}
      </span>
      <button
        type="button"
        class="btn-clear-chip"
        @click="emit('clear-starting-date')"
      >
        <X class="w-3 h-3" />
        <span>{{ t('league.champs.schedule.clearFilter') }}</span>
      </button>
    </div>
  </div>
</template>
