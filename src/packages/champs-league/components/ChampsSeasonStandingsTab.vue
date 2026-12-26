<script setup lang="ts">
/**
 * @file ChampsSeasonStandingsTab.vue
 * @description Team Standings & Weekly Dues Accounting Tab for Champ's 8-Ball League.
 * Replicates Image 2 (Team Standings).
 */

import { computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const stats = computed(() => store.seasonStats);
</script>

<template>
  <div class="tab-content">
    <div class="section-header">
      <h3 class="section-title">{{ t('league.champs.stats.standingsTitle', { season: stats.seasonName }) }}</h3>
      <span class="week-pill">{{ t('league.champs.stats.weekPill', { week: stats.currentWeek }) }}</span>
    </div>

    <div class="table-card">
      <table class="stats-table">
        <thead>
          <tr>
            <th class="text-center w-12">{{ t('league.champs.stats.colRank') }}</th>
            <th>{{ t('league.champs.stats.colTeam') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colRoundPoints') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colOwes') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="team in stats.standings"
            :key="`standing-${team.teamName}`"
            :class="{ 'leader-row': team.rank === 1 }"
          >
            <td class="text-center rank-num">
              <span v-if="team.rank === 1" class="gold-crown">👑 1</span>
              <span v-else>{{ team.rank }}</span>
            </td>
            <td class="team-cell">
              <span class="team-name">{{ team.teamName }}</span>
            </td>
            <td class="text-right font-mono font-bold round-pts">
              {{ team.roundPoints }}
            </td>
            <td class="text-right">
              <span
                class="owes-badge"
                :class="team.owesAmount === 0 ? 'paid-up' : 'has-due'"
              >
                ${{ team.owesAmount.toFixed(2) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="table-footnote">
        {{ t('league.champs.stats.standingsFootnote') }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-content {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-title {
  font-size: 1rem;
  font-weight: 800;
  color: #f8fafc;
  margin: 0;
}

.week-pill {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
}

.table-card {
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  overflow: hidden;
}

.stats-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.stats-table th {
  background: #1e293b;
  color: #94a3b8;
  padding: 0.5rem 0.75rem;
  text-transform: uppercase;
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.stats-table td {
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.leader-row {
  background: rgba(16, 185, 129, 0.08);
}

.team-name {
  font-weight: 800;
  color: #f8fafc;
}

.round-pts {
  color: #10b981;
  font-size: 1rem;
}

.owes-badge {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
}

.owes-badge.paid-up {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

.owes-badge.has-due {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
}

.table-footnote {
  padding: 0.4rem 0.75rem;
  font-size: 0.7rem;
  color: #64748b;
  background: #020617;
  font-style: italic;
}
</style>
