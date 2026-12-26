<script setup lang="ts">
/**
 * @file ChampsLineupManager.vue
 * @description Tactile Lineup & Starters Manager for Home and Away teams.
 *
 * Employs the Combo B Unified Lineup Builder (ChampsLineupBuilder):
 * - Clean Home / Away / Both team switcher tabs.
 * - Starters Podium: Tonight's 3 Shooters with 1-tap Up/Down steppers.
 * - Bench Pool: Teammates & recognized subs with quick 1-tap slot assignment.
 * - Zero fragile HTML5 drag-and-drop.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import ChampsLineupBuilder from './ChampsLineupBuilder.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import { Users, ShieldAlert } from 'lucide-vue-next';
import './champsLineup.css';

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const sheet = computed(() => store.activeSheet);
const { sessionTeam, isCaptain } = useChampsSession();

// Lineup mutation authorization: only the claimed team captain can edit starting shooters
const canEditHome = computed(() => isCaptain.value && sessionTeam.value === 'home');
const canEditAway = computed(() => isCaptain.value && sessionTeam.value === 'away');

// Team tab selector: defaults to device's claimed captain team or 'home'
type TeamTab = 'home' | 'away' | 'both';
const activeTeamTab = ref<TeamTab>(sessionTeam.value === 'away' ? 'away' : 'home');

const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);
const activeModalTeam = ref<'home' | 'away'>('home');

function openMidMatchSub(team: 'home' | 'away'): void {
  activeModalTeam.value = team;
  isMidMatchSubOpen.value = true;
}

function openPromoteSub(team: 'home' | 'away'): void {
  activeModalTeam.value = team;
  isPromoteSubOpen.value = true;
}
</script>

<template>
  <div class="lineup-manager-section" role="region" :aria-label="t('league.champs.lineupManager.regionAria')">
    <!-- Top Header Bar with Dual Captain Rule Hint -->
    <div class="lineup-header-bar">
      <div class="lineup-title-wrap">
        <Users class="lineup-title-icon" :size="16" />
        <h3 class="lineup-title">{{ t('league.champs.lineupManager.title') }}</h3>
      </div>

      <div class="header-right-tools">
        <div class="lineup-rule-badge" :title="t('league.champs.lineupManager.dualApprovalTitle')">
          <ShieldAlert :size="13" />
          <span>{{ t('league.champs.lineupManager.dualApproval') }}</span>
        </div>
      </div>
    </div>

    <!-- Team Switcher Tabs: Home / Away / Both -->
    <div class="lineup-team-tabs" role="tablist" :aria-label="t('league.champs.lineupManager.selectTeamAria')">
      <button
        type="button"
        role="tab"
        :aria-selected="activeTeamTab === 'home'"
        class="lineup-team-tab home"
        :class="{ active: activeTeamTab === 'home' }"
        @click="activeTeamTab = 'home'"
      >
        <span class="tab-side-tag">{{ t('league.champs.roles.homeUpper') }}</span>
        <span class="tab-team-name">{{ sheet.homeTeam.name }}</span>
        <span class="tab-hdcp-chip">{{ t('league.champs.lineupManager.totalLabel', { total: sheet.homeTotalHandicap }) }}</span>
      </button>

      <button
        type="button"
        role="tab"
        :aria-selected="activeTeamTab === 'away'"
        class="lineup-team-tab away"
        :class="{ active: activeTeamTab === 'away' }"
        @click="activeTeamTab = 'away'"
      >
        <span class="tab-side-tag">{{ t('league.champs.roles.awayUpper') }}</span>
        <span class="tab-team-name">{{ sheet.awayTeam.name }}</span>
        <span class="tab-hdcp-chip">{{ t('league.champs.lineupManager.totalLabel', { total: sheet.awayTotalHandicap }) }}</span>
      </button>

      <button
        type="button"
        role="tab"
        :aria-selected="activeTeamTab === 'both'"
        class="lineup-team-tab both"
        :class="{ active: activeTeamTab === 'both' }"
        @click="activeTeamTab = 'both'"
      >
        <span>{{ t('league.champs.lineupManager.bothTeams') }}</span>
      </button>
    </div>

    <!-- Lineup Builder Views (Unified Active / Bench Feed) -->
    <div class="lineup-builder-panes-stack">
      <!-- Home Lineup Builder -->
      <div v-if="activeTeamTab === 'home' || activeTeamTab === 'both'" class="team-builder-pane">
        <ChampsLineupBuilder
          team-side="home"
          :team-name="sheet.homeTeam.name"
          :read-only="!canEditHome"
          @open-mid-match-sub="openMidMatchSub('home')"
          @open-promote-sub="openPromoteSub('home')"
        />
      </div>

      <!-- Away Lineup Builder -->
      <div v-if="activeTeamTab === 'away' || activeTeamTab === 'both'" class="team-builder-pane">
        <ChampsLineupBuilder
          team-side="away"
          :team-name="sheet.awayTeam.name"
          :read-only="!canEditAway"
          @open-mid-match-sub="openMidMatchSub('away')"
          @open-promote-sub="openPromoteSub('away')"
        />
      </div>
    </div>

    <!-- Mid-Match Substitution Modal -->
    <ChampsMidMatchSubModal
      :is-open="isMidMatchSubOpen"
      :team-side="activeModalTeam"
      :team-name="activeModalTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name"
      @close="isMidMatchSubOpen = false"
    />

    <!-- Promote Sub to Roster Modal -->
    <ChampsPromoteSubModal
      :is-open="isPromoteSubOpen"
      :team-name="activeModalTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name"
      @close="isPromoteSubOpen = false"
    />
  </div>
</template>
