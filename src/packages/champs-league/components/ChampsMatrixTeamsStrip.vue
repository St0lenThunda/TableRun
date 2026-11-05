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

import type { LeagueTeam } from '../types';
import { Users } from 'lucide-vue-next';
import './champsMatrix.css';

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
</script>

<template>
  <div class="teams-strip">
    <!-- Home Team Meta -->
    <div class="team-meta home">
      <input
        v-model="homeTeam.name"
        class="team-name-input"
        placeholder="Home Team Name"
        :disabled="readOnly"
        aria-label="Home Team Name"
      />
      <div class="handicap-total-box">
        <span class="label">Team Total Handicap:</span>
        <span class="value">{{ homeTotalHandicap }}</span>
      </div>
    </div>

    <!-- Center VS Divider with Lineup Drawer Button & Handicap Callout -->
    <div class="vs-divider">
      <span>VS</span>
      <button
        v-if="!readOnly"
        type="button"
        class="btn-lineup-toggle"
        :class="{ active: isLineupManagerOpen }"
        title="Toggle Team Lineup Manager"
        @click="emit('toggle-lineups')"
      >
        <Users :size="12" />
        <span>{{ isLineupManagerOpen ? 'Close Lineups' : 'Lineups' }}</span>
      </button>

      <div v-if="awayHandicapPoints > 0" class="hdcp-diff-callout away">
        Away receives +{{ awayHandicapPoints }} / round
      </div>
      <div v-else-if="homeHandicapPoints > 0" class="hdcp-diff-callout home">
        Home receives +{{ homeHandicapPoints }} / round
      </div>
    </div>

    <!-- Away Team Meta -->
    <div class="team-meta away">
      <input
        v-model="awayTeam.name"
        class="team-name-input"
        placeholder="Away Team Name"
        :disabled="readOnly"
        aria-label="Away Team Name"
      />
      <div class="handicap-total-box">
        <span class="label">Team Total Handicap:</span>
        <span class="value">{{ awayTotalHandicap }}</span>
      </div>
    </div>
  </div>
</template>
