<script setup lang="ts">
/**
 * @file ChampsTopShootersTab.vue
 * @description Top Shooters Leaderboard tab with PPG and Win Percentage calculations.
 * Replicates Image 2 (Top Shooters).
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
      <h3 class="section-title">{{ t('league.champs.stats.shootersTitle') }}</h3>
      <span class="subtitle-hint">{{ t('league.champs.stats.shootersSub') }}</span>
    </div>

    <div class="table-card">
      <table class="stats-table">
        <thead>
          <tr>
            <th class="text-center w-12">#</th>
            <th>{{ t('league.champs.stats.colTeam') }}</th>
            <th>{{ t('league.champs.stats.colPlayer') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colTotalWins') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colGames') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colPoints') }}</th>
            <th class="text-center">{{ t('league.champs.stats.colHandicap') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colPpg') }}</th>
            <th class="text-right">{{ t('league.champs.stats.colWinPct') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="shooter in stats.topShooters"
            :key="`top-${shooter.playerName}`"
            :class="{ 'mvp-row': shooter.rank === 1 }"
          >
            <td class="text-center rank-num font-bold">
              {{ shooter.rank }}
            </td>
            <td class="text-slate-400">{{ shooter.teamName }}</td>
            <td class="player-cell">
              <span class="font-bold text-white">{{ shooter.playerName }}</span>
              <span v-if="shooter.rank === 1" class="badge-mvp">{{ t('league.champs.stats.mvpBadge') }}</span>
              <span v-if="shooter.pointsPerGame >= 9.0" class="badge-sniper">{{ t('league.champs.stats.sniperBadge') }}</span>
            </td>
            <td class="text-right font-mono text-emerald-400 font-bold">
              {{ shooter.totalWins }}
            </td>
            <td class="text-right font-mono text-slate-300">
              {{ shooter.totalGamesPlayed }}
            </td>
            <td class="text-right font-mono font-bold text-white">
              {{ shooter.totalPoints }}
            </td>
            <td class="text-center">
              <span class="hdcp-chip">{{ shooter.handicap }}</span>
            </td>
            <td class="text-right font-mono font-semibold text-cyan-300">
              {{ shooter.pointsPerGame.toFixed(2) }}
            </td>
            <td class="text-right font-mono font-bold text-amber-400">
              {{ shooter.winPercentage.toFixed(2) }}%
            </td>
          </tr>
        </tbody>
      </table>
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

.subtitle-hint {
  font-size: 0.75rem;
  color: #64748b;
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

.mvp-row {
  background: rgba(245, 158, 11, 0.08);
}

.hdcp-chip {
  background: rgba(251, 191, 36, 0.15);
  color: #fbbf24;
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
}

.badge-mvp {
  background: #f59e0b;
  color: #451a03;
  font-size: 0.6rem;
  font-weight: 900;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  margin-left: 0.4rem;
}

.badge-sniper {
  background: #06b6d4;
  color: #083344;
  font-size: 0.6rem;
  font-weight: 900;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  margin-left: 0.4rem;
}
</style>
