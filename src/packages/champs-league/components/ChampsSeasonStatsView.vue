<script setup lang="ts">
/**
 * @file ChampsSeasonStatsView.vue
 * @description Season Standings, Top Shooters Leaderboard, Team Feats, and Honors Dashboard.
 * Modular orchestrator delegating to specialized sub-components.
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import ChampsSeasonStandingsTab from './ChampsSeasonStandingsTab.vue';
import ChampsSeasonScheduleTab from './ChampsSeasonScheduleTab.vue';
import ChampsTopShootersTab from './ChampsTopShootersTab.vue';
import ChampsTeamRostersTab from './ChampsTeamRostersTab.vue';
import ChampsAwardsShowcaseTab from './ChampsAwardsShowcaseTab.vue';
import { Trophy, Users, Target, Sparkles, Calendar } from 'lucide-vue-next';

const { t } = useAppI18n();
const currentSubTab = ref<'standings' | 'schedule' | 'shooters' | 'rosters' | 'awards'>('standings');
</script>

<template>
  <div class="season-dashboard">
    <!-- Sub-tab Navigation Ribbon -->
    <div class="stats-nav">
      <button
        class="nav-tab"
        :class="{ active: currentSubTab === 'standings' }"
        @click="currentSubTab = 'standings'"
      >
        <Trophy class="w-4 h-4" />
        <span>{{ t('league.champs.stats.navStandings') }}</span>
      </button>

      <button
        class="nav-tab"
        :class="{ active: currentSubTab === 'schedule' }"
        @click="currentSubTab = 'schedule'"
      >
        <Calendar class="w-4 h-4 text-sky-400" />
        <span>{{ t('league.champs.stats.navSchedule') }}</span>
      </button>

      <button
        class="nav-tab"
        :class="{ active: currentSubTab === 'shooters' }"
        @click="currentSubTab = 'shooters'"
      >
        <Target class="w-4 h-4" />
        <span>{{ t('league.champs.stats.navShooters') }}</span>
      </button>

      <button
        class="nav-tab"
        :class="{ active: currentSubTab === 'rosters' }"
        @click="currentSubTab = 'rosters'"
      >
        <Users class="w-4 h-4" />
        <span>{{ t('league.champs.stats.navRosters') }}</span>
      </button>

      <button
        class="nav-tab awards-tab"
        :class="{ active: currentSubTab === 'awards' }"
        @click="currentSubTab = 'awards'"
      >
        <Sparkles class="w-4 h-4 text-amber-300" />
        <span>{{ t('league.champs.stats.navAwards') }}</span>
      </button>
    </div>

    <!-- Sub-tab Content Containers -->
    <ChampsSeasonStandingsTab v-if="currentSubTab === 'standings'" />
    <ChampsSeasonScheduleTab v-else-if="currentSubTab === 'schedule'" />
    <ChampsTopShootersTab v-else-if="currentSubTab === 'shooters'" />
    <ChampsTeamRostersTab v-else-if="currentSubTab === 'rosters'" />
    <ChampsAwardsShowcaseTab v-else-if="currentSubTab === 'awards'" />
  </div>
</template>

<style scoped>
.season-dashboard {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  color: #f1f5f9;
}

.stats-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 0.75rem;
  overflow-x: auto;
}

.nav-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  padding: 0.4rem 0.85rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.nav-tab:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.nav-tab.active {
  background: #10b981;
  color: #022c22;
  border-color: #059669;
}

.awards-tab.active {
  background: #0284c7;
  color: #f0f9ff;
  border-color: #0369a1;
}
</style>
