<script setup lang="ts">
/**
 * @file ChampsScheduleMatrixView.vue
 * @description Paper-faithful multi-column score sheet matrix for the 14-week schedule.
 * Correctly displays *BYE* with zero table assignment.
 */

import { useAppI18n } from '../../../i18n';
import type { LeagueScheduleWeek } from '../types';
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';

const { t } = useAppI18n();

defineProps<{
  weeks: LeagueScheduleWeek[];
  selectedTeamFilter: number | 'all';
  todayIso?: string;
}>();

/**
 * Format a team's cell for the paper matrix layout.
 */
function getTeamMatrixCell(week: LeagueScheduleWeek, teamNum: number) {
  for (const f of week.fixtures) {
    if (f.homeTeamNumber === teamNum) {
      if (f.isBye) {
        return { isBye: true, text: t('league.champs.schedule.byeMarker'), roleKey: 'home' as const };
      }
      return {
        isBye: false,
        text: t('league.champs.schedule.tableAt', { table: f.tableNumber, num: f.awayTeamNumber, team: f.awayTeamName }),
        roleKey: 'home' as const,
      };
    }
    if (f.awayTeamNumber === teamNum) {
      return {
        isBye: false,
        text: t('league.champs.schedule.tableAt', { table: f.tableNumber, num: f.homeTeamNumber, team: f.homeTeamName }),
        roleKey: 'away' as const,
      };
    }
  }
  return { isBye: true, text: '—', roleKey: 'home' as const };
}
</script>

<template>
  <div class="matrix-grid-container">
    <div class="matrix-scroll-wrapper">
      <table class="schedule-matrix-table">
        <thead>
          <tr>
            <th class="matrix-th-date">{{ t('league.champs.schedule.colDate') }}</th>
            <th
              v-for="(name, num) in CHAMPS_TEAM_DIRECTORY"
              :key="num"
              class="matrix-th-team"
            >
              #{{ num }} {{ name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="week in weeks"
            :id="`matrix-week-row-${week.weekNumber}`"
            :key="week.weekNumber"
            :class="{ 'current-row': week.isCurrent }"
          >
            <td class="matrix-td-date">
              <div class="font-bold text-white text-xs">{{ t('league.champs.schedule.weekShort', { week: week.weekNumber }) }}</div>
              <div class="text-[11px] text-slate-400">{{ week.dateLabel }}</div>
              <span
                v-if="todayIso && week.date === todayIso"
                class="matrix-tonight-badge"
              >{{ t('league.champs.schedule.tonight') }}</span>
              <span
                v-else-if="week.isCurrent"
                class="matrix-upnext-badge"
              >{{ t('league.champs.schedule.upNext') }}</span>
            </td>
            <td
              v-for="(_, num) in CHAMPS_TEAM_DIRECTORY"
              :key="num"
              class="matrix-td-cell"
              :class="{
                'cell-bye': getTeamMatrixCell(week, Number(num)).isBye,
                'cell-highlighted': selectedTeamFilter === Number(num),
              }"
            >
              <div
                v-if="!getTeamMatrixCell(week, Number(num)).isBye"
                class="cell-content"
              >
                <span
                  class="role-indicator"
                  :class="getTeamMatrixCell(week, Number(num)).roleKey"
                >
                  {{ getTeamMatrixCell(week, Number(num)).roleKey === 'home' ? t('league.champs.roles.home') : t('league.champs.roles.away') }}
                </span>
                <span class="cell-text">
                  {{ getTeamMatrixCell(week, Number(num)).text }}
                </span>
              </div>
              <div
                v-else
                class="cell-bye-text"
              >
                {{ t('league.champs.schedule.byeMarker') }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.matrix-grid-container {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  overflow: hidden;
}

.matrix-scroll-wrapper {
  overflow-x: auto;
}

.schedule-matrix-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
}

.matrix-th-date,
.matrix-th-team {
  background: rgba(30, 41, 59, 0.9);
  color: #cbd5e1;
  font-weight: 700;
  padding: 0.6rem 0.5rem;
  text-align: left;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  white-space: nowrap;
}

.matrix-th-date { min-width: 90px; }
.matrix-th-team { min-width: 140px; }

.schedule-matrix-table tbody tr {
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.schedule-matrix-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.current-row {
  background: rgba(245, 158, 11, 0.07) !important;
}

.matrix-td-date {
  padding: 0.5rem;
  border-right: 1px solid rgba(255, 255, 255, 0.05);
}

.matrix-tonight-badge {
  display: inline-block;
  background: #f59e0b;
  color: #000;
  font-size: 0.55rem;
  font-weight: 900;
  padding: 0.05rem 0.3rem;
  border-radius: 2px;
  margin-top: 0.2rem;
}

.matrix-upnext-badge {
  display: inline-block;
  background: #0284c7;
  color: #fff;
  font-size: 0.55rem;
  font-weight: 900;
  padding: 0.05rem 0.3rem;
  border-radius: 2px;
  margin-top: 0.2rem;
  letter-spacing: 0.05em;
}

.matrix-td-cell {
  padding: 0.45rem 0.5rem;
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  vertical-align: middle;
}

.matrix-td-cell.cell-bye {
  background: rgba(0, 0, 0, 0.2);
}

.matrix-td-cell.cell-highlighted {
  background: rgba(14, 165, 233, 0.1);
}

.cell-content {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.role-indicator {
  font-size: 0.55rem;
  font-weight: 800;
  text-transform: uppercase;
  width: fit-content;
  padding: 0.05rem 0.25rem;
  border-radius: 2px;
}

.role-indicator.home {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

.role-indicator.away {
  background: rgba(244, 114, 182, 0.15);
  color: #f472b6;
}

.cell-text {
  font-size: 0.7rem;
  color: #f1f5f9;
  font-weight: 600;
}

.cell-bye-text {
  font-size: 0.7rem;
  font-weight: 700;
  color: #64748b;
  font-style: italic;
}
</style>
