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
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';
import {
  formatCalendarDateLabel,
  type ScheduleCalendarAnnouncement,
} from '../engine/champsScheduleCalendarEngine';
import {
  Search,
  X,
  Sliders,
  Layers,
  Filter,
  Settings,
  CalendarDays,
} from 'lucide-vue-next';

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
        <span class="filter-label"><Search class="w-3.5 h-3.5 text-sky-400" /> Start Date:</span>
        <div class="date-input-wrapper">
          <input
            :value="searchStartingDate"
            type="date"
            class="date-search-input"
            title="Filter schedule starting on or after this date"
            aria-label="Filter schedule starting on or after this date"
            @input="emit('update:searchStartingDate', ($event.target as HTMLInputElement).value)"
          />
          <button
            v-if="searchStartingDate"
            type="button"
            class="clear-date-btn"
            title="Clear date filter"
            aria-label="Clear date filter"
            @click="emit('clear-starting-date')"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Quick Starting Date Presets -->
        <button
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === todayIso }"
          title="Filter schedule starting from today forward"
          @click="emit('update:searchStartingDate', todayIso)"
        >
          From Today
        </button>

        <button
          v-if="calendarStatus.activeWeek"
          class="pill-btn date-quick-btn"
          :class="{ active: searchStartingDate === calendarStatus.activeWeek.date }"
          title="Filter from upcoming match date forward"
          @click="emit('update:searchStartingDate', calendarStatus.activeWeek.date)"
        >
          Next Match
        </button>

        <button
          v-if="searchStartingDate"
          class="pill-btn date-quick-btn reset-btn"
          title="Show all 14 weeks"
          @click="emit('clear-starting-date')"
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
          @click="emit('change-table-capacity', 3)"
        >
          3
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 4 }"
          title="Use default 4-table rotation"
          @click="emit('change-table-capacity', 4)"
        >
          4
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 5 }"
          title="Expand schedule across 5 available tables"
          @click="emit('change-table-capacity', 5)"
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
          @click="emit('update:selectedHalf', 'all')"
        >
          All (14 Wks)
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '1' }"
          @click="emit('update:selectedHalf', '1')"
        >
          1st Half
        </button>
        <button
          class="pill-btn"
          :class="{ active: selectedHalf === '2' }"
          @click="emit('update:selectedHalf', '2')"
        >
          2nd Half
        </button>
      </div>

      <!-- Team Filter -->
      <div class="filter-group">
        <span class="filter-label"><Filter class="w-3.5 h-3.5" /> Team:</span>
        <select
          :value="selectedTeamFilter"
          class="team-select"
          aria-label="Filter schedule by team"
          @change="emit('update:selectedTeamFilter', ($event.target as HTMLSelectElement).value === 'all' ? 'all' : Number(($event.target as HTMLSelectElement).value))"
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
          @click="emit('update:viewMode', 'cards')"
        >
          Table Cards
        </button>
        <button
          class="pill-btn"
          :class="{ active: viewMode === 'matrix' }"
          @click="emit('update:viewMode', 'matrix')"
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
        ({{ filteredWeeksCount }} of {{ totalWeeks }} weeks shown)
      </span>
      <button
        type="button"
        class="btn-clear-chip"
        @click="emit('clear-starting-date')"
      >
        <X class="w-3 h-3" />
        <span>Clear Filter</span>
      </button>
    </div>
  </div>
</template>
