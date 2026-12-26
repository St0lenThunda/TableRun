<script setup lang="ts">
/**
 * @file ChampsTeamRostersTab.vue
 * @description Team Rosters & Feats Breakdown for all 7 teams in the division.
 * Replicates Image 3 & Image 4 (Teams 1 through 7).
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
      <h3 class="section-title">{{ t('league.champs.stats.rostersTitle') }}</h3>
      <span class="subtitle-hint">{{ t('league.champs.stats.rostersSub') }}</span>
    </div>

    <div class="rosters-stack">
      <div
        v-for="roster in stats.teamRosters"
        :key="`roster-${roster.teamName}`"
        class="team-roster-card"
      >
        <div class="roster-card-header">
          <span class="roster-number">{{ t('league.champs.stats.teamNumber', { number: roster.teamNumber }) }}</span>
          <span class="roster-title">{{ roster.teamName }}</span>
          <span v-if="roster.members.length === 3" class="iron-trio-tag">{{ t('league.champs.stats.ironTrioTag') }}</span>
        </div>

        <table class="stats-table roster-table">
          <thead>
            <tr>
              <th>{{ t('league.champs.stats.colPlayer') }}</th>
              <th class="text-right">{{ t('league.champs.stats.colPoints') }}</th>
              <th class="text-right">{{ t('league.champs.stats.colGames') }}</th>
              <th class="text-right">{{ t('league.champs.stats.colWins') }}</th>
              <th class="text-center">{{ t('league.champs.stats.colEro') }}</th>
              <th class="text-center">{{ t('league.champs.stats.col8ob') }}</th>
              <th class="text-center">{{ t('league.champs.stats.col10_0') }}</th>
              <th class="text-center">{{ t('league.champs.stats.colFeats') }}</th>
              <th class="text-center">{{ t('league.champs.stats.colHdcp') }}</th>
              <th class="text-right">{{ t('league.champs.stats.colWinPct') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="member in roster.members"
              :key="`member-${member.playerName}`"
            >
              <td class="font-bold text-white">
                {{ member.playerName }}
                <span v-if="member.eightOnBreak > 0" class="break-king-badge">{{ t('league.champs.stats.breakKingBadge') }}</span>
              </td>
              <td class="text-right font-mono">{{ member.totalPoints }}</td>
              <td class="text-right font-mono text-slate-400">{{ member.totalGamesPlayed }}</td>
              <td class="text-right font-mono text-emerald-400 font-semibold">{{ member.totalWins }}</td>
              <td class="text-center font-mono" :class="{ 'text-amber-400 font-bold': member.ero > 0 }">{{ member.ero }}</td>
              <td class="text-center font-mono" :class="{ 'text-purple-400 font-bold': member.eightOnBreak > 0 }">{{ member.eightOnBreak }}</td>
              <td class="text-center font-mono" :class="{ 'text-amber-400 font-bold': member.tenZero > 0 }">{{ member.tenZero }}</td>
              <td class="text-center font-mono font-bold" :class="member.totalFeats > 0 ? 'text-amber-300' : 'text-slate-500'">{{ member.totalFeats }}</td>
              <td class="text-center"><span class="hdcp-chip">{{ member.handicap }}</span></td>
              <td class="text-right font-mono font-bold text-slate-200">{{ member.winPercentage.toFixed(2) }}%</td>
            </tr>
          </tbody>
        </table>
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

.subtitle-hint {
  font-size: 0.75rem;
  color: #64748b;
}

.rosters-stack {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.team-roster-card {
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  overflow: hidden;
}

.roster-card-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  background: #0f172a;
  padding: 0.45rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.roster-number {
  background: rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
}

.roster-title {
  font-size: 0.9rem;
  font-weight: 800;
  color: #f8fafc;
}

.iron-trio-tag {
  font-size: 0.65rem;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  padding: 0.1rem 0.45rem;
  border-radius: 9999px;
  margin-left: auto;
}

.break-king-badge {
  font-size: 0.55rem;
  font-weight: 900;
  background: #8b5cf6;
  color: #ffffff;
  padding: 0.05rem 0.3rem;
  border-radius: 3px;
  margin-left: 0.35rem;
}

.stats-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.stats-table th {
  background: #1e293b;
  color: #94a3b8;
  padding: 0.45rem 0.65rem;
  text-transform: uppercase;
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.stats-table td {
  padding: 0.45rem 0.65rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.hdcp-chip {
  background: rgba(251, 191, 36, 0.15);
  color: #fbbf24;
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
}
</style>
