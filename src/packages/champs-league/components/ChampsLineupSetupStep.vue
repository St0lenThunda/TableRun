<script setup lang="ts">
/**
 * @file ChampsLineupSetupStep.vue
 * @description Side-by-Side Lineup Builder Step ("Who's Playing Tonight?").
 *
 * In Champ's 8-Ball League pre-match setup, captains configure their 3 starting shooters
 * from the roster and substitute pool, review the per-round handicap differential bonus,
 * and finalize lineups to officially initiate the match.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import type { LeagueTeam } from '../types';
import { useChampsCaptains } from '../composables/useChampsCaptains';
import ChampsLineupBuilder from './ChampsLineupBuilder.vue';
import { ArrowLeft, Check } from 'lucide-vue-next';
import './champsCaptains.css';
import './champsLineup.css';

const { t } = useAppI18n();

/**
 * Props for ChampsLineupSetupStep.
 */
export interface ChampsLineupSetupStepProps {
  /** Home team definition with players and team metadata */
  homeTeam: LeagueTeam;
  /** Away team definition with players and team metadata */
  awayTeam: LeagueTeam;
  /** Initial selected team side to configure ('home' | 'away') */
  initialTeamSide?: 'home' | 'away' | null;
}

const props = withDefaults(defineProps<ChampsLineupSetupStepProps>(), {
  initialTeamSide: 'home',
});

/**
 * Emits for lineup setup actions.
 */
const emit = defineEmits<{
  /** Emitted when user clicks Back to Player Picker */
  (e: 'back'): void;
  /** Emitted when captain finalizes tonight's starters and starts match */
  (e: 'finalize', targetTeam: 'home' | 'away'): void;
  /** Emitted to open mid-match substitute modal */
  (e: 'open-mid-match-sub'): void;
  /** Emitted to open substitute dues promotion modal */
  (e: 'open-promote-sub'): void;
}>();

// Active tab for configuring Home or Away starters
const builderTargetTeam = ref<'home' | 'away'>(props.initialTeamSide || 'home');
const { homeCaptain, awayCaptain } = useChampsCaptains();

// Name of the currently selected team in the builder
const builderTargetTeamName = computed<string>(() => {
  return builderTargetTeam.value === 'home' ? props.homeTeam.name : props.awayTeam.name;
});

// Aggregate handicaps for both teams
const homeTotalHandicap = computed<number>(() => {
  return props.homeTeam.players.reduce((sum, p) => sum + p.handicap, 0);
});

const awayTotalHandicap = computed<number>(() => {
  return props.awayTeam.players.reduce((sum, p) => sum + p.handicap, 0);
});

// Human-readable summary of per-round handicap bonus points
const handicapDifferentialText = computed<string>(() => {
  const diff = Math.abs(homeTotalHandicap.value - awayTotalHandicap.value);
  if (diff === 0) return t('league.champs.lineupSetup.evenMatchup');
  if (homeTotalHandicap.value < awayTotalHandicap.value) {
    return t('league.champs.lineupSetup.receivesPtsRound', { team: props.homeTeam.name, diff });
  }
  return t('league.champs.lineupSetup.receivesPtsRound', { team: props.awayTeam.name, diff });
});
</script>

<template>
  <div class="lineup-builder-body">
    <!-- Top Nav Strip with Back Button & Dual-Team Switcher Pills -->
    <div class="builder-nav-strip">
      <button type="button" class="btn-back-link" @click="emit('back')">
        <ArrowLeft :size="13" />
        <span>{{ t('league.champs.lineupSetup.backToPlayerPicker') }}</span>
      </button>

      <!-- Dual-Team Pre-Match Switcher Pills -->
      <div class="builder-team-switcher-pills" role="tablist" :aria-label="t('league.champs.lineupSetup.selectTeamAria')">
        <button
          type="button"
          role="tab"
          :aria-selected="builderTargetTeam === 'home'"
          class="builder-team-pill home"
          :class="{ active: builderTargetTeam === 'home' }"
          @click="builderTargetTeam = 'home'"
        >
          <span class="pill-side-tag">{{ t('league.champs.roles.homeUpper') }}</span>
          <span class="pill-name">{{ homeTeam.name }}</span>
          <span class="pill-hdcp">{{ t('league.champs.lineupSetup.totalHdcp', { total: homeTotalHandicap }) }}</span>
          <span class="pill-hdcp">{{ homeCaptain ? `🛡️ ${homeCaptain.name}` : t('league.champs.roles.captainOpen') }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="builderTargetTeam === 'away'"
          class="builder-team-pill away"
          :class="{ active: builderTargetTeam === 'away' }"
          @click="builderTargetTeam = 'away'"
        >
          <span class="pill-side-tag">{{ t('league.champs.roles.awayUpper') }}</span>
          <span class="pill-name">{{ awayTeam.name }}</span>
          <span class="pill-hdcp">{{ t('league.champs.lineupSetup.totalHdcp', { total: awayTotalHandicap }) }}</span>
          <span class="pill-hdcp">{{ awayCaptain ? `🛡️ ${awayCaptain.name}` : t('league.champs.roles.captainOpen') }}</span>
        </button>
      </div>
    </div>

    <!-- Interactive Lineup Drag/Drop/Tap Builder -->
    <ChampsLineupBuilder
      :team-side="builderTargetTeam"
      :team-name="builderTargetTeamName"
      @open-mid-match-sub="emit('open-mid-match-sub')"
      @open-promote-sub="emit('open-promote-sub')"
    />

    <!-- Bottom Action Bar to Lock Lineup and Start Match -->
    <div class="lineup-lock-footer">
      <div class="lineup-diff-summary" :title="t('league.champs.lineupSetup.bonusTitle')">
        <span class="summary-label">{{ t('league.champs.lineupSetup.bonusLabel') }}</span>
        <span class="summary-val">{{ handicapDifferentialText }}</span>
      </div>

      <button
        type="button"
        class="btn-lock-lineup-start"
        @click="emit('finalize', builderTargetTeam)"
      >
        <Check :size="18" />
        <span>{{ t('league.champs.lineupSetup.lockStartBtn') }}</span>
      </button>
    </div>
  </div>
</template>
