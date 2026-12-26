<script setup lang="ts">
/**
 * @file ChampsScheduleCardsView.vue
 * @description Weekly cards view for the 14-week schedule with inline table reassignments,
 * conflict warnings, and clean isolation for teams on "BYE" (no table assigned).
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { useAppI18n } from '../../../i18n';
import type { LeagueScheduleWeek, LeagueScheduleFixture } from '../types';
import { auditWeekTableConflicts } from '../engine/champsScheduleEngine';
import ChampsScheduleFixtureCard from './ChampsScheduleFixtureCard.vue';
import { Clock, CheckCircle2, AlertTriangle, Coffee, Calendar } from 'lucide-vue-next';
import './champsScheduleCards.css';

const { t } = useAppI18n();

defineProps<{
  weeks: LeagueScheduleWeek[];
  selectedTeamFilter: number | 'all';
  venueTableCount: number;
  todayIso?: string;
}>();

const emit = defineEmits<{
  (e: 'select-fixture', fixture: LeagueScheduleFixture, date: string): void;
  (e: 'change-table', fixture: LeagueScheduleFixture, newTable: number): void;
}>();

/**
 * Extract active matches for a week (excluding BYE).
 */
function getActiveMatches(week: LeagueScheduleWeek): LeagueScheduleFixture[] {
  return week.fixtures.filter((f) => !f.isBye && f.tableNumber !== null);
}

/**
 * Extract the BYE fixture for a week.
 */
function getByeFixture(week: LeagueScheduleWeek): LeagueScheduleFixture | undefined {
  return week.fixtures.find((f) => f.isBye);
}
</script>

<template>
  <div class="weeks-cards-container">
    <div
      v-for="week in weeks"
      :id="`week-card-${week.weekNumber}`"
      :key="week.weekNumber"
      class="week-card"
      :class="{ 'current-week-card': week.isCurrent, 'completed-week': week.isCompleted }"
    >
      <!-- Week Header -->
      <div class="week-card-header">
        <div class="flex items-center gap-2">
          <span class="week-number-badge">{{ t('league.champs.schedule.weekBadge', { week: week.weekNumber }) }}</span>
          <span class="text-xs text-slate-300 font-semibold">{{ week.dateLabel }}</span>
        </div>

        <div class="flex items-center gap-2">
          <span
            v-if="auditWeekTableConflicts(week).length > 0"
            class="conflict-badge"
            :title="t('league.champs.schedule.conflictTitle')"
          >
            <AlertTriangle class="w-3 h-3 text-amber-400" />
            <span>{{ t('league.champs.schedule.conflictLabel', { tables: auditWeekTableConflicts(week).join(', ') }) }}</span>
          </span>

          <span v-if="todayIso && week.date === todayIso" class="status-chip active-chip">
            <Clock class="w-3 h-3 animate-pulse" /> {{ t('league.champs.schedule.tonight') }}
          </span>
          <span v-else-if="week.isCurrent" class="status-chip upnext-chip">
            <Calendar class="w-3 h-3 text-sky-400" /> {{ t('league.champs.schedule.upNext') }}
          </span>
          <span v-else-if="week.isCompleted" class="status-chip completed-chip">
            <CheckCircle2 class="w-3 h-3" /> {{ t('league.champs.schedule.completed') }}
          </span>
          <span v-else class="status-chip upcoming-chip">{{ t('league.champs.schedule.scheduled') }}</span>
        </div>
      </div>

      <!-- Active Tables Grid (Only actual matches playing on tables) -->
      <div class="week-tables-grid">
        <ChampsScheduleFixtureCard
          v-for="fixture in getActiveMatches(week)"
          :key="fixture.id"
          :fixture="fixture"
          :week="week"
          :venue-table-count="venueTableCount"
          :selected-team-filter="selectedTeamFilter"
          @select-fixture="(fix, dt) => emit('select-fixture', fix, dt)"
          @change-table="(fix, tbl) => emit('change-table', fix, tbl)"
        />
      </div>

      <!-- Distinct BYE Banner (Never assigned a table) -->
      <div
        v-if="getByeFixture(week)"
        class="bye-banner"
        :class="{
          'highlighted-team':
            selectedTeamFilter !== 'all' &&
            getByeFixture(week)?.homeTeamNumber === selectedTeamFilter,
        }"
      >
        <div class="flex items-center gap-2">
          <Coffee class="w-3.5 h-3.5 text-slate-400" />
          <span class="bye-label">{{ t('league.champs.schedule.restingBye') }}</span>
          <strong class="text-white text-xs">
            #{{ getByeFixture(week)?.homeTeamNumber }} {{ getByeFixture(week)?.homeTeamName }}
          </strong>
        </div>
        <span class="bye-note">{{ t('league.champs.schedule.noTableAssigned') }}</span>
      </div>
    </div>
  </div>
</template>
