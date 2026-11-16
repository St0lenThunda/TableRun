<script setup lang="ts">
/**
 * @file ChampsQuickScoreDrawer.vue
 * @description Mobile-first 1-handed rack scoring drawer.
 * Allows pool league captains at the table to quickly tap points (0-10),
 * toggle achievements (10-0, ERO, 8-Ball Break), and advance to the next rack.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { inferOpponentRackScore } from '../engine/champsLeagueEngine';
import {
  ChevronLeft,
  ChevronRight,
  Trophy,
  Zap,
  Target,
} from 'lucide-vue-next';
import { hapticKeyTap, hapticConfirm, hapticFeat } from '../../../utils/hapticFeedback';

import './champsQuickScoreDrawer.css';

const store = useChampsLeagueStore();

const matchup = computed(() => store.currentMatchup);
const selection = computed(() => store.activeRackSelection);

const homePlayer = computed(() => {
  if (!matchup.value) return null;
  return store.activeSheet.homeTeam.players[matchup.value.homePlayerIndex] || null;
});

const awayPlayer = computed(() => {
  if (!matchup.value) return null;
  return store.activeSheet.awayTeam.players[matchup.value.awayPlayerIndex] || null;
});

const pointButtons = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function selectHomeScore(score: number): void {
  if (!selection.value || !matchup.value) return;
  hapticKeyTap();
  const inferredAway = inferOpponentRackScore(score, matchup.value.awayScore);
  store.updateRackScore(selection.value.roundIndex, selection.value.rackIndex, score, inferredAway);
}

function selectAwayScore(score: number): void {
  if (!selection.value || !matchup.value) return;
  hapticKeyTap();
  const inferredHome = inferOpponentRackScore(score, matchup.value.homeScore);
  store.updateRackScore(selection.value.roundIndex, selection.value.rackIndex, inferredHome, score);
}

function handleToggleBadge(team: 'home' | 'away', badge: 'isTenZero' | 'isERO' | 'isEightBallBreak'): void {
  if (!selection.value) return;
  hapticFeat();
  store.toggleBadge(selection.value.roundIndex, selection.value.rackIndex, team, badge);
}

function quickWin(team: 'home' | 'away'): void {
  if (!selection.value || !matchup.value) return;
  hapticConfirm();
  if (team === 'home') {
    store.updateRackScore(
      selection.value.roundIndex,
      selection.value.rackIndex,
      10,
      matchup.value.awayScore ?? 5,
    );
  } else {
    store.updateRackScore(
      selection.value.roundIndex,
      selection.value.rackIndex,
      matchup.value.homeScore ?? 5,
      10,
    );
  }
}

function nextRack(): void {
  if (!selection.value) return;
  hapticConfirm();
  const { roundIndex, rackIndex } = selection.value;
  if (rackIndex < 2) {
    store.selectRack(roundIndex, rackIndex + 1);
  } else if (roundIndex < 3) {
    store.selectRack(roundIndex + 1, 0);
  } else {
    store.closeDrawer();
  }
}

function prevRack(): void {
  if (!selection.value) return;
  hapticKeyTap();
  const { roundIndex, rackIndex } = selection.value;
  if (rackIndex > 0) {
    store.selectRack(roundIndex, rackIndex - 1);
  } else if (roundIndex > 0) {
    store.selectRack(roundIndex - 1, 2);
  }
}
</script>

<template>
  <div v-if="matchup && homePlayer && awayPlayer && selection" class="quick-drawer">
    <!-- Tactile Mobile Grab Handle -->
    <div class="sheet-grab-bar" />

    <!-- Drawer Top Banner -->
    <div class="drawer-header">
      <div class="match-indicator">
        <span class="round-badge">Round {{ selection.roundIndex + 1 }}</span>
        <span class="rack-badge">Game {{ selection.rackIndex + 1 }} of 3</span>
      </div>
      <div class="break-indicator" :class="matchup.homeBreaks ? 'home-break' : 'away-break'">
        <span>{{ matchup.homeBreaks ? `${homePlayer.name} Breaks` : `${awayPlayer.name} Breaks` }}</span>
      </div>
      <button class="done-btn" @click="store.closeDrawer">
        Done
      </button>
    </div>

    <!-- Active Matchup Scoring Container -->
    <div class="scoring-grid">
      <!-- Home Shooter Column -->
      <div class="shooter-card home">
        <div class="shooter-meta">
          <div class="team-label">Home · {{ store.activeSheet.homeTeam.name }}</div>
          <div class="player-name">{{ homePlayer.name }}</div>
          <div class="handicap-pill">Handicap {{ homePlayer.handicap }}</div>
        </div>

        <div class="score-display">
          <span class="big-score">{{ matchup.homeScore ?? '-' }}</span>
          <span class="score-label">Points</span>
        </div>

        <button class="win-btn" @click="quickWin('home')">
          <Trophy class="w-4 h-4" />
          <span>Winner (10 pts)</span>
        </button>

        <div class="keypad">
          <button
            v-for="pt in pointButtons"
            :key="`home-${pt}`"
            class="key-btn"
            :class="{ active: matchup.homeScore === pt }"
            @click="selectHomeScore(pt)"
          >
            {{ pt }}
          </button>
        </div>

        <!-- Badges -->
        <div class="badge-row">
          <button
            class="badge-chip"
            :class="{ active: matchup.homeBadges.isTenZero }"
            @click="handleToggleBadge('home', 'isTenZero')"
          >
            10-0
          </button>
          <button
            class="badge-chip"
            :class="{ active: matchup.homeBadges.isERO }"
            @click="handleToggleBadge('home', 'isERO')"
          >
            <Zap class="w-3 h-3 inline mr-1" />ERO
          </button>
          <button
            class="badge-chip"
            :class="{ active: matchup.homeBadges.isEightBallBreak }"
            @click="handleToggleBadge('home', 'isEightBallBreak')"
          >
            <Target class="w-3 h-3 inline mr-1" />8-Break
          </button>
        </div>
      </div>

      <!-- Away Shooter Column -->
      <div class="shooter-card away">
        <div class="shooter-meta">
          <div class="team-label">Away · {{ store.activeSheet.awayTeam.name }}</div>
          <div class="player-name">{{ awayPlayer.name }}</div>
          <div class="handicap-pill">Handicap {{ awayPlayer.handicap }}</div>
        </div>

        <div class="score-display">
          <span class="big-score">{{ matchup.awayScore ?? '-' }}</span>
          <span class="score-label">Points</span>
        </div>

        <button class="win-btn away-win" @click="quickWin('away')">
          <Trophy class="w-4 h-4" />
          <span>Winner (10 pts)</span>
        </button>

        <div class="keypad">
          <button
            v-for="pt in pointButtons"
            :key="`away-${pt}`"
            class="key-btn"
            :class="{ active: matchup.awayScore === pt }"
            @click="selectAwayScore(pt)"
          >
            {{ pt }}
          </button>
        </div>

        <!-- Badges -->
        <div class="badge-row">
          <button
            class="badge-chip"
            :class="{ active: matchup.awayBadges.isTenZero }"
            @click="handleToggleBadge('away', 'isTenZero')"
          >
            10-0
          </button>
          <button
            class="badge-chip"
            :class="{ active: matchup.awayBadges.isERO }"
            @click="handleToggleBadge('away', 'isERO')"
          >
            <Zap class="w-3 h-3 inline mr-1" />ERO
          </button>
          <button
            class="badge-chip"
            :class="{ active: matchup.awayBadges.isEightBallBreak }"
            @click="handleToggleBadge('away', 'isEightBallBreak')"
          >
            <Target class="w-3 h-3 inline mr-1" />8-Break
          </button>
        </div>
      </div>
    </div>

    <!-- Bottom Navigation Bar -->
    <div class="drawer-footer">
      <button class="nav-btn" @click="prevRack">
        <ChevronLeft class="w-4 h-4" />
        <span>Previous Game</span>
      </button>
      <div class="spacer" />
      <button class="nav-btn next" @click="nextRack">
        <span>Next Game</span>
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>

