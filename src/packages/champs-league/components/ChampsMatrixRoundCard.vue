<script setup lang="ts">
/**
 * @file ChampsMatrixRoundCard.vue
 * @description Single Round Grid Block for Champ's 8-Ball League Matrix.
 *
 * Renders the 3 scheduled rack matchups for a single round, with player names,
 * handicaps, touch-responsive ChampsScoreCell scoring slots, achievement badges
 * (10-0 shutout, ERO table run, 8-ball on break), handicap bonus tallies, and
 * round actions (lineup pairing adjustment and mid-match player substitution).
 */

import type { LeagueRound, LeagueTeam } from '../types';
import ChampsScoreCell from './ChampsScoreCell.vue';
import { Sliders, ArrowRightLeft } from 'lucide-vue-next';
import './champsMatrix.css';

/**
 * Type alias for compatibility with external references.
 */
export type ChampRound = LeagueRound;

/**
 * Props for ChampsMatrixRoundCard.
 */
export interface ChampsMatrixRoundCardProps {
  /** Round data model containing matchups, scores, and winner */
  round: LeagueRound;
  /** 0-indexed round index (0 to 3) */
  roundIndex: number;
  /** Home team definition */
  homeTeam: LeagueTeam;
  /** Away team definition */
  awayTeam: LeagueTeam;
  /** Read-only mode flag */
  readOnly?: boolean;
  /** Currently selected rack in store for keypad scoring */
  activeRackSelection?: { roundIndex: number; rackIndex: number } | null;
}

const props = withDefaults(defineProps<ChampsMatrixRoundCardProps>(), {
  readOnly: false,
  activeRackSelection: null,
});

/**
 * Emits for ChampsMatrixRoundCard.
 */
const emit = defineEmits<{
  /** Emitted when user selects a rack for live score editing */
  (e: 'select-rack', roundIndex: number, rackIndex: number): void;
  /** Emitted to open lineup pairing adjuster for this round */
  (e: 'adjust-lineup', roundNumber: number): void;
  /** Emitted to open mid-match player substitution modal */
  (e: 'sub-player', roundNumber: number, team: 'home' | 'away'): void;
}>();

/**
 * Resolves player information for a given team and roster index.
 *
 * @param team - 'home' | 'away'
 * @param index - Roster slot index (0, 1, or 2)
 */
function getPlayer(team: 'home' | 'away', index: number) {
  const target = team === 'home' ? props.homeTeam : props.awayTeam;
  return target.players[index] || { name: 'Player', handicap: 5 };
}

/**
 * Handles clicking a matchup row or score cell to activate keypad scoring.
 *
 * @param rackIndex - 0-indexed rack within this round
 */
function handleRackClick(rackIndex: number): void {
  if (props.readOnly) return;
  emit('select-rack', props.roundIndex, rackIndex);
}
</script>

<template>
  <div class="round-block">
    <!-- Round Action & Break Indicator Header Bar -->
    <div class="round-block-bar">
      <div class="round-num-title">
        <span class="round-label">Round {{ round.roundNumber }}</span>
        <span class="break-notice">
          {{ round.homeBreaks ? `${homeTeam.name} Breaks` : `${awayTeam.name} Breaks` }}
        </span>
      </div>
      <div class="round-actions-group">
        <button
          v-if="!readOnly"
          type="button"
          class="btn-round-adjust-lineup"
          :title="`Adjust player pairings for Round ${round.roundNumber} with dual captain approval`"
          @click="emit('adjust-lineup', round.roundNumber)"
        >
          <Sliders :size="13" />
          <span>Pairings</span>
        </button>
        <button
          v-if="!readOnly"
          type="button"
          class="btn-round-adjust-lineup btn-sub-action"
          :title="`Mid-match player substitution starting Round ${round.roundNumber} forward (e.g. late arrival or emergency)`"
          @click="emit('sub-player', round.roundNumber, 'home')"
        >
          <ArrowRightLeft :size="13" />
          <span>Sub Player</span>
        </button>
      </div>
    </div>

    <!-- Home Half Table -->
    <div class="round-half home-half">
      <div class="half-header">
        <span class="role-tag">{{ round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
        <span class="col-hdcp">Handicap</span>
        <span class="col-pts">Points</span>
        <span class="col-badges">10-0 · ERO · 8OB</span>
      </div>

      <div
        v-for="(matchup, mIdx) in round.matchups"
        :key="`home-${roundIndex}-${mIdx}`"
        class="matchup-row"
        :class="{ active: activeRackSelection?.roundIndex === roundIndex && activeRackSelection?.rackIndex === mIdx }"
        @click="handleRackClick(mIdx)"
      >
        <div class="player-col">
          <span class="player-name">{{ getPlayer('home', matchup.homePlayerIndex).name }}</span>
        </div>
        <div class="hdcp-col">
          {{ getPlayer('home', matchup.homePlayerIndex).handicap }}
        </div>
        <div class="score-col">
          <ChampsScoreCell
            :score="matchup.homeScore"
            team="home"
            :read-only="readOnly"
            :is-active="activeRackSelection?.roundIndex === roundIndex && activeRackSelection?.rackIndex === mIdx"
            @click="handleRackClick(mIdx)"
          />
        </div>
        <div class="badges-col">
          <span v-if="matchup.homeBadges.isTenZero" class="mini-badge ten">10-0</span>
          <span v-if="matchup.homeBadges.isERO" class="mini-badge ero">ERO</span>
          <span v-if="matchup.homeBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
        </div>
      </div>

      <!-- Round Footer -->
      <div class="round-footer home-footer">
        <div class="hdcp-bonus" v-if="round.homeHandicapPoints > 0">
          +{{ round.homeHandicapPoints }} Handicap
        </div>
        <div class="round-points-tally">
          <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
          <span class="tally-score" :class="{ winner: round.winner === 'home' }">
            {{ round.homeTotalRoundPoints }}
          </span>
        </div>
      </div>
    </div>

    <!-- Away Half Table -->
    <div class="round-half away-half">
      <div class="half-header">
        <span class="role-tag">{{ !round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
        <span class="col-hdcp">Handicap</span>
        <span class="col-pts">Points</span>
        <span class="col-badges">10-0 · ERO · 8OB</span>
      </div>

      <div
        v-for="(matchup, mIdx) in round.matchups"
        :key="`away-${roundIndex}-${mIdx}`"
        class="matchup-row"
        :class="{ active: activeRackSelection?.roundIndex === roundIndex && activeRackSelection?.rackIndex === mIdx }"
        @click="handleRackClick(mIdx)"
      >
        <div class="player-col">
          <span class="player-name">{{ getPlayer('away', matchup.awayPlayerIndex).name }}</span>
        </div>
        <div class="hdcp-col">
          {{ getPlayer('away', matchup.awayPlayerIndex).handicap }}
        </div>
        <div class="score-col">
          <ChampsScoreCell
            :score="matchup.awayScore"
            team="away"
            :read-only="readOnly"
            :is-active="activeRackSelection?.roundIndex === roundIndex && activeRackSelection?.rackIndex === mIdx"
            @click="handleRackClick(mIdx)"
          />
        </div>
        <div class="badges-col">
          <span v-if="matchup.awayBadges.isTenZero" class="mini-badge ten">10-0</span>
          <span v-if="matchup.awayBadges.isERO" class="mini-badge ero">ERO</span>
          <span v-if="matchup.awayBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
        </div>
      </div>

      <!-- Round Footer -->
      <div class="round-footer away-footer">
        <div class="hdcp-bonus" v-if="round.awayHandicapPoints > 0">
          +{{ round.awayHandicapPoints }} Handicap
        </div>
        <div class="round-points-tally">
          <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
          <span class="tally-score" :class="{ winner: round.winner === 'away' }">
            {{ round.awayTotalRoundPoints }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
