<script setup lang="ts">
/**
 * @file ChampsScheduleFixtureCard.vue
 * @description Single table fixture card within the Champ's 8-Ball League weekly cards view.
 * Displays match table pill, inline pool table reassign dropdown, home/away team numbers,
 * and scorecard navigation button.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { useAppI18n } from '../../../i18n';
import type { LeagueScheduleFixture, LeagueScheduleWeek } from '../types';
import { ChevronRight } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  fixture: LeagueScheduleFixture;
  week: LeagueScheduleWeek;
  venueTableCount: number;
  selectedTeamFilter: number | 'all';
}>();

const emit = defineEmits<{
  (e: 'select-fixture', fixture: LeagueScheduleFixture, date: string): void;
  (e: 'change-table', fixture: LeagueScheduleFixture, newTable: number): void;
}>();

/**
 * Returns distinct styling classes for pool table pills based on table number.
 *
 * @param tableNum - The venue table number assigned to this match
 * @returns CSS color class string
 */
function getTableColor(tableNum: number | null): string {
  switch (tableNum) {
    case 1:
      return 'border-sky-500/40 text-sky-400 bg-sky-950/40';
    case 2:
      return 'border-amber-500/40 text-amber-400 bg-amber-950/40';
    case 3:
      return 'border-emerald-500/40 text-emerald-400 bg-emerald-950/40';
    case 4:
      return 'border-purple-500/40 text-purple-400 bg-purple-950/40';
    case 5:
      return 'border-rose-500/40 text-rose-400 bg-rose-950/40';
    default:
      return 'border-slate-500/40 text-slate-400 bg-slate-900/40';
  }
}
</script>

<template>
  <div
    class="table-fixture-card"
    :class="{
      'highlighted-team':
        selectedTeamFilter !== 'all' &&
        (fixture.homeTeamNumber === selectedTeamFilter ||
          fixture.awayTeamNumber === selectedTeamFilter),
    }"
  >
    <!-- Table Header with Inline Table Selector -->
    <div class="fixture-top">
      <div class="flex items-center gap-1.5">
        <span
          class="table-pill"
          :class="getTableColor(fixture.tableNumber)"
        >
          {{ t('league.champs.schedule.tableLabel', { table: fixture.tableNumber }) }}
        </span>
        <!-- Adjustable Table Picker -->
        <select
          :value="fixture.tableNumber"
          class="table-reassign-select"
          :title="t('league.champs.schedule.reassignTitle')"
          @change="emit('change-table', fixture, Number(($event.target as HTMLSelectElement).value))"
        >
          <option
            v-for="tNum in venueTableCount"
            :key="tNum"
            :value="tNum"
          >
            {{ t('league.champs.schedule.tableShort', { table: tNum }) }}
          </option>
        </select>
      </div>
    </div>

    <!-- Matchup Details -->
    <div class="fixture-matchup">
      <div class="team-side home-side">
        <span class="side-badge">{{ t('league.champs.roles.homeUpper') }}</span>
        <span class="team-label">#{{ fixture.homeTeamNumber }} {{ fixture.homeTeamName }}</span>
      </div>
      <div class="vs-divider">{{ t('common.vs') }}</div>
      <div class="team-side away-side">
        <span class="side-badge">{{ t('league.champs.roles.awayUpper') }}</span>
        <span class="team-label">#{{ fixture.awayTeamNumber }} {{ fixture.awayTeamName }}</span>
      </div>
    </div>

    <!-- Scorecard / Historical Sheet Action -->
    <button
      class="load-scorecard-btn"
      :class="{ 'historical-btn': week.isCompleted }"
      :title="week.isCompleted ? t('league.champs.schedule.reviewHistTitle') : t('league.champs.schedule.openLiveTitle')"
      @click="emit('select-fixture', fixture, week.date)"
    >
      <span>{{ week.isCompleted ? t('league.champs.schedule.viewSheet') : t('league.champs.schedule.scorecard') }}</span>
      <ChevronRight class="w-3.5 h-3.5" />
    </button>
  </div>
</template>
