<script setup lang="ts">
/**
 * @file ChampsSeasonScheduleTab.vue
 * @description Interactive 14-week schedule orchestrator for Champ's 8-Ball League.
 * Supports adjustable 3, 4, or 5+ venue tables, dynamic match table reassignments,
 * conflict warnings, and clean isolation for teams on "BYE" (no table assigned).
 *
 * Anti-God Component Rule: Decomposed into specialized sub-components:
 * - ChampsScheduleCardsView.vue (Weekly cards with inline table pickers and bye banners)
 * - ChampsScheduleMatrixView.vue (Paper score sheet grid layout)
 */

import { ref, computed } from 'vue';
import {
  getChampsSeasonSchedule,
  rebalanceScheduleTables,
  CHAMPS_TEAM_DIRECTORY,
} from '../engine/champsScheduleEngine';
import type { LeagueScheduleWeek, LeagueScheduleFixture } from '../types';
import ChampsScheduleCardsView from './ChampsScheduleCardsView.vue';
import ChampsScheduleMatrixView from './ChampsScheduleMatrixView.vue';
import {
  Calendar,
  Layers,
  Filter,
  Sparkles,
  Sliders,
} from 'lucide-vue-next';

const emit = defineEmits<{
  (e: 'select-fixture', fixture: LeagueScheduleFixture, date: string): void;
}>();

// Schedule SSOT state (reactive)
const scheduleData = ref(getChampsSeasonSchedule(4));
const venueTableCount = ref<number>(4);

// Filter states
const selectedHalf = ref<'all' | '1' | '2'>('all');
const selectedTeamFilter = ref<number | 'all'>('all');
const viewMode = ref<'cards' | 'matrix'>('cards');

/**
 * Handle venue table count change (e.g. 3, 4, or 5 tables).
 */
function handleTableCapacityChange(count: number): void {
  venueTableCount.value = count;
  rebalanceScheduleTables(scheduleData.value, count);
}

/**
 * Reassign an individual match to a new table.
 */
function handleMatchTableChange(fixture: LeagueScheduleFixture, newTable: number): void {
  fixture.tableNumber = newTable;
}

/**
 * Filtered weeks based on user selections.
 */
const filteredWeeks = computed<LeagueScheduleWeek[]>(() => {
  return scheduleData.value.weeks.filter((week) => {
    if (selectedHalf.value === '1' && week.half !== 1) return false;
    if (selectedHalf.value === '2' && week.half !== 2) return false;

    if (selectedTeamFilter.value !== 'all') {
      const teamNum = Number(selectedTeamFilter.value);
      const hasTeam = week.fixtures.some(
        (f) => f.homeTeamNumber === teamNum || f.awayTeamNumber === teamNum
      );
      if (!hasTeam) return false;
    }
    return true;
  });
});
</script>

<template>
  <div class="schedule-tab">
    <!-- Header Banner & Active Night Alert -->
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

      <!-- Tonight's Highlight Banner -->
      <div class="tonight-card">
        <div class="flex items-center gap-1.5 text-amber-400 font-bold text-xs uppercase tracking-wider">
          <Sparkles class="w-3.5 h-3.5" />
          <span>Active League Night</span>
        </div>
        <div class="text-xs text-slate-200 mt-0.5">
          <strong class="text-white">Week 8 (Tonight, Oct 22, 2026)</strong> — Second Half Kickoff!
        </div>
      </div>
    </div>

    <!-- Controls Ribbon -->
    <div class="controls-ribbon">
      <!-- Venue Tables Capacity Selector (3, 4, 5 tables) -->
      <div class="filter-group">
        <span class="filter-label"><Sliders class="w-3.5 h-3.5 text-sky-400" /> Venue Tables:</span>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 3 }"
          title="Rebalance schedule for 3 available tables"
          @click="handleTableCapacityChange(3)"
        >
          3 Tables
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 4 }"
          title="Use default 4-table rotation"
          @click="handleTableCapacityChange(4)"
        >
          4 Tables
        </button>
        <button
          class="pill-btn table-stepper"
          :class="{ active: venueTableCount === 5 }"
          title="Expand schedule across 5 available tables"
          @click="handleTableCapacityChange(5)"
        >
          5 Tables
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

    <!-- VIEW 1: Weekly Cards Layout -->
    <ChampsScheduleCardsView
      v-if="viewMode === 'cards'"
      :weeks="filteredWeeks"
      :selected-team-filter="selectedTeamFilter"
      :venue-table-count="venueTableCount"
      @select-fixture="(fix, dt) => emit('select-fixture', fix, dt)"
      @change-table="handleMatchTableChange"
    />

    <!-- VIEW 2: Matrix Grid Layout (Faithful to Paper Score Sheet) -->
    <ChampsScheduleMatrixView
      v-else
      :weeks="filteredWeeks"
      :selected-team-filter="selectedTeamFilter"
    />
  </div>
</template>

<style scoped>
.schedule-tab {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.schedule-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem 1rem;
}

.tonight-card {
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 6px;
  padding: 0.4rem 0.75rem;
}

.controls-ribbon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.filter-label {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
}

.pill-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  padding: 0.25rem 0.6rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pill-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.pill-btn.active {
  background: #0284c7;
  border-color: #38bdf8;
  color: #fff;
}

.table-stepper.active {
  background: #0d9488;
  border-color: #2dd4bf;
}

.team-select {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #f1f5f9;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: 4px;
  padding: 0.25rem 0.5rem;
  outline: none;
}

.view-toggle {
  display: flex;
  gap: 0.25rem;
}
</style>
