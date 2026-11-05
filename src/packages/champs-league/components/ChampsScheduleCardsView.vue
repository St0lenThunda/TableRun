<script setup lang="ts">
/**
 * @file ChampsScheduleCardsView.vue
 * @description Weekly cards view for the 14-week schedule with inline table reassignments,
 * conflict warnings, and clean isolation for teams on "BYE" (no table assigned).
 */

import type { LeagueScheduleWeek, LeagueScheduleFixture } from '../types';
import { auditWeekTableConflicts } from '../engine/champsScheduleEngine';
import {
  Clock,
  CheckCircle2,
  ChevronRight,
  AlertTriangle,
  Coffee,
  Calendar,
} from 'lucide-vue-next';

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

/**
 * Table badge coloring.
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
          <span class="week-number-badge">Week {{ week.weekNumber }}</span>
          <span class="text-xs text-slate-300 font-semibold">{{ week.dateLabel }}</span>
        </div>

        <div class="flex items-center gap-2">
          <!-- Table Conflict Warning -->
          <span
            v-if="auditWeekTableConflicts(week).length > 0"
            class="conflict-badge"
            title="Multiple matches assigned to the same table!"
          >
            <AlertTriangle class="w-3 h-3 text-amber-400" />
            <span>Conflict: Table {{ auditWeekTableConflicts(week).join(', ') }}</span>
          </span>

          <!-- Real-Time Dynamic Status Badges -->
          <span
            v-if="todayIso && week.date === todayIso"
            class="status-chip active-chip"
          >
            <Clock class="w-3 h-3 animate-pulse" /> TONIGHT
          </span>
          <span
            v-else-if="week.isCurrent"
            class="status-chip upnext-chip"
          >
            <Calendar class="w-3 h-3 text-sky-400" /> UP NEXT
          </span>
          <span
            v-else-if="week.isCompleted"
            class="status-chip completed-chip"
          >
            <CheckCircle2 class="w-3 h-3" /> COMPLETED
          </span>
          <span
            v-else
            class="status-chip upcoming-chip"
          >
            SCHEDULED
          </span>
        </div>
      </div>

      <!-- Active Tables Grid (Only actual matches playing on tables) -->
      <div class="week-tables-grid">
        <div
          v-for="fixture in getActiveMatches(week)"
          :key="fixture.id"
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
                Table {{ fixture.tableNumber }}
              </span>
              <!-- Adjustable Table Picker -->
              <select
                :value="fixture.tableNumber"
                class="table-reassign-select"
                title="Reassign this match to another pool table"
                @change="emit('change-table', fixture, Number(($event.target as HTMLSelectElement).value))"
              >
                <option
                  v-for="t in venueTableCount"
                  :key="t"
                  :value="t"
                >
                  T{{ t }}
                </option>
              </select>
            </div>
          </div>

          <!-- Matchup Details -->
          <div class="fixture-matchup">
            <div class="team-side home-side">
              <span class="side-badge">HOME</span>
              <span class="team-label">#{{ fixture.homeTeamNumber }} {{ fixture.homeTeamName }}</span>
            </div>
            <div class="vs-divider">VS</div>
            <div class="team-side away-side">
              <span class="side-badge">AWAY</span>
              <span class="team-label">#{{ fixture.awayTeamNumber }} {{ fixture.awayTeamName }}</span>
            </div>
          </div>

          <!-- Scorecard / Historical Sheet Action -->
          <button
            class="load-scorecard-btn"
            :class="{ 'historical-btn': week.isCompleted }"
            :title="week.isCompleted ? 'Review official signed historical sheet' : 'Open live scorecard'"
            @click="emit('select-fixture', fixture, week.date)"
          >
            <span>{{ week.isCompleted ? 'View Sheet' : 'Scorecard' }}</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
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
          <span class="bye-label">RESTING (BYE WEEK):</span>
          <strong class="text-white text-xs">
            #{{ getByeFixture(week)?.homeTeamNumber }} {{ getByeFixture(week)?.homeTeamName }}
          </strong>
        </div>
        <span class="bye-note">No table assigned · Scheduled rest night</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.weeks-cards-container {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.week-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition: border-color 0.2s ease;
}

.week-card.current-week-card {
  border-color: rgba(245, 158, 11, 0.5);
  box-shadow: 0 0 16px rgba(245, 158, 11, 0.1);
}

.week-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  padding-bottom: 0.5rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.week-number-badge {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  font-size: 0.75rem;
  font-weight: 800;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
}

.conflict-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fbbf24;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  text-transform: uppercase;
}

.status-chip.active-chip {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.4);
}

.status-chip.upnext-chip {
  background: rgba(14, 165, 233, 0.2);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.4);
}

.status-chip.completed-chip {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

.status-chip.upcoming-chip {
  background: rgba(148, 163, 184, 0.1);
  color: #94a3b8;
}

.week-tables-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0.65rem;
}

.table-fixture-card {
  background: rgba(30, 41, 59, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  padding: 0.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.table-fixture-card.highlighted-team {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.12);
}

.fixture-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.table-pill {
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
  border-width: 1px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.table-reassign-select {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 700;
  border-radius: 4px;
  padding: 0.05rem 0.25rem;
  cursor: pointer;
  outline: none;
}

.table-reassign-select:hover {
  color: #fff;
  border-color: #38bdf8;
}

.fixture-matchup {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.team-side {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.side-badge {
  font-size: 0.6rem;
  font-weight: 800;
  color: #64748b;
  width: 32px;
}

.home-side .side-badge { color: #38bdf8; }
.away-side .side-badge { color: #f472b6; }

.team-label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #f1f5f9;
}

.vs-divider {
  font-size: 0.55rem;
  font-weight: 800;
  color: #475569;
  padding-left: 2rem;
  line-height: 0.5;
}

.load-scorecard-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  font-size: 0.7rem;
  font-weight: 600;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
  margin-top: 0.2rem;
}

.load-scorecard-btn:hover {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #fff;
}

.load-scorecard-btn.historical-btn {
  background: rgba(245, 158, 11, 0.1);
  border-color: rgba(245, 158, 11, 0.3);
  color: #fbbf24;
}

.load-scorecard-btn.historical-btn:hover {
  background: rgba(245, 158, 11, 0.22);
  border-color: #f59e0b;
  color: #ffffff;
}

/* Dedicated Bye Week Banner */
.bye-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(30, 41, 59, 0.35);
  border: 1px dashed rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 0.45rem 0.75rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.bye-banner.highlighted-team {
  border-color: #f59e0b;
  background: rgba(245, 158, 11, 0.08);
}

.bye-label {
  font-size: 0.65rem;
  font-weight: 800;
  color: #94a3b8;
  letter-spacing: 0.05em;
}

.bye-note {
  font-size: 0.65rem;
  color: #64748b;
  font-style: italic;
}
</style>
