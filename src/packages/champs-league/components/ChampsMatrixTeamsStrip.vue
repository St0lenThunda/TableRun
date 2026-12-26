<script setup lang="ts">
/**
 * @file ChampsMatrixTeamsStrip.vue
 * @description Team Names, Total Team Handicaps, VS Divider, and Lineup Drawer Toggle Strip.
 *
 * In Champ's 8-Ball League, the teams strip provides high-contrast identification of both
 * competing teams, their aggregate roster handicap ratings, and any handicap differential
 * bonus points awarded per round. Also provides one-tap touch access to toggle the
 * starting lineup manager drawer.
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import type { LeagueTeam } from '../types';
import { Users } from 'lucide-vue-next';
import './champsMatrix.css';

const { t } = useAppI18n();

/**
 * Props for ChampsMatrixTeamsStrip.
 */
export interface ChampsMatrixTeamsStripProps {
  /** Home team entity containing name and roster players */
  homeTeam: LeagueTeam;
  /** Away team entity containing name and roster players */
  awayTeam: LeagueTeam;
  /** Aggregate team handicap for Home */
  homeTotalHandicap: number;
  /** Aggregate team handicap for Away */
  awayTotalHandicap: number;
  /** Handicap differential bonus points awarded to Home per round */
  homeHandicapPoints: number;
  /** Handicap differential bonus points awarded to Away per round */
  awayHandicapPoints: number;
  /** Read-only mode flag (disables team name editing and lineup toggle) */
  readOnly?: boolean;
  /** Whether the lineup manager drawer is currently open */
  isLineupManagerOpen?: boolean;
}

withDefaults(defineProps<ChampsMatrixTeamsStripProps>(), {
  readOnly: false,
  isLineupManagerOpen: false,
});

/**
 * Emits for ChampsMatrixTeamsStrip.
 */
const emit = defineEmits<{
  /** Toggles open/closed state of the Lineup Manager drawer */
  (e: 'toggle-lineups'): void;
}>();

const isExpanded = ref(false);

function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
}
</script>

<template>
  <div class="teams-strip" :class="{ 'is-collapsed': !isExpanded }">
    <button
      type="button"
      class="teams-strip-collapsed-toggle"
      :aria-expanded="isExpanded"
      @click="toggleExpanded"
    >
      <span class="teams-strip-collapsed-summary">
        <span class="team-summary-name home">{{ homeTeam.name || t('league.champs.roles.home') }} ({{ homeTotalHandicap }})</span>
        <span class="vs-mini">{{ t('common.vs').toLowerCase() }}</span>
        <span class="team-summary-name away">{{ awayTeam.name || t('league.champs.roles.away') }} ({{ awayTotalHandicap }})</span>
      </span>
      <span class="teams-strip-collapsed-right">
        <span v-if="awayHandicapPoints > 0" class="hdcp-mini-pill away">{{ t('league.champs.roles.away') }} +{{ awayHandicapPoints }}{{ t('league.champs.matrix.perRoundShort') }}</span>
        <span v-else-if="homeHandicapPoints > 0" class="hdcp-mini-pill home">{{ t('league.champs.roles.home') }} +{{ homeHandicapPoints }}{{ t('league.champs.matrix.perRoundShort') }}</span>
        <span class="banner-chevron" aria-hidden="true">{{ isExpanded ? '▼' : '▶' }}</span>
      </span>
    </button>

    <div v-show="isExpanded" class="teams-strip-expanded-grid">
      <!-- Home Team Meta -->
    <div class="team-meta home">
      <input
        v-model="homeTeam.name"
        class="team-name-input"
        :placeholder="t('league.champs.matrix.homePlaceholder')"
        :disabled="readOnly"
        :aria-label="t('league.champs.matrix.homeNameAria')"
      />
      <div class="handicap-total-box">
        <span class="label">{{ t('league.champs.matrix.teamTotalHdcp') }}</span>
        <span class="value">{{ homeTotalHandicap }}</span>
      </div>
    </div>

    <!-- Center VS Divider with Lineup Drawer Button & Handicap Callout -->
    <div class="vs-divider">
      <span>{{ t('common.vs') }}</span>
      <button
        v-if="!readOnly"
        type="button"
        class="btn-lineup-toggle"
        :class="{ active: isLineupManagerOpen }"
        :title="t('league.champs.matrix.toggleLineupsTitle')"
        @click="emit('toggle-lineups')"
      >
        <Users :size="12" />
        <span>{{ isLineupManagerOpen ? t('league.champs.matrix.closeLineups') : t('league.champs.matrix.lineups') }}</span>
      </button>

      <div v-if="awayHandicapPoints > 0" class="hdcp-diff-callout away">
        {{ t('league.champs.matrix.awayReceives', { pts: awayHandicapPoints }) }}
      </div>
      <div v-else-if="homeHandicapPoints > 0" class="hdcp-diff-callout home">
        {{ t('league.champs.matrix.homeReceives', { pts: homeHandicapPoints }) }}
      </div>
    </div>

    <!-- Away Team Meta -->
    <div class="team-meta away">
      <input
        v-model="awayTeam.name"
        class="team-name-input"
        :placeholder="t('league.champs.matrix.awayPlaceholder')"
        :disabled="readOnly"
        :aria-label="t('league.champs.matrix.awayNameAria')"
      />
      <div class="handicap-total-box">
        <span class="label">{{ t('league.champs.matrix.teamTotalHdcp') }}</span>
        <span class="value">{{ awayTotalHandicap }}</span>
      </div>
    </div>
    </div>
  </div>
</template>
