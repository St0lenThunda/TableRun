<script setup lang="ts">
/**
 * @file ChampsQuickScoreDrawer.vue
 * @description Mobile-first 1-handed rack scoring drawer.
 * Allows pool league captains at the table to quickly tap points (0-10),
 * toggle achievements (10-0, ERO, 8-Ball Break), and advance to the next rack.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  ChevronLeft,
  ChevronRight,
  Trophy,
  Zap,
  Target,
} from 'lucide-vue-next';
import { hapticKeyTap, hapticConfirm, hapticFeat } from '../../../utils/hapticFeedback';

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
  const awayCurrent = matchup.value.awayScore;
  store.updateRackScore(selection.value.roundIndex, selection.value.rackIndex, score, awayCurrent);
}

function selectAwayScore(score: number): void {
  if (!selection.value || !matchup.value) return;
  hapticKeyTap();
  const homeCurrent = matchup.value.homeScore;
  store.updateRackScore(selection.value.roundIndex, selection.value.rackIndex, homeCurrent, score);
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

<style scoped>
.quick-drawer {
  background: #090e17;
  border-top: 1px solid rgba(16, 185, 129, 0.3);
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.match-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.round-badge {
  background: #10b981;
  color: #022c22;
  font-weight: 800;
  font-size: 0.75rem;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  text-transform: uppercase;
}

.rack-badge {
  font-size: 0.8rem;
  color: #94a3b8;
  font-weight: 600;
}

.break-indicator {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
}

.break-indicator.home-break {
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.break-indicator.away-break {
  border: 1px solid rgba(59, 130, 246, 0.4);
  color: #60a5fa;
}

.done-btn {
  background: rgba(255, 255, 255, 0.1);
  color: #f8fafc;
  border: none;
  padding: 0.3rem 0.75rem;
  border-radius: 6px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.scoring-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.shooter-card {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.shooter-card.home {
  border-top: 3px solid #10b981;
}

.shooter-card.away {
  border-top: 3px solid #3b82f6;
}

.team-label {
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
}

.player-name {
  font-size: 1.1rem;
  font-weight: 800;
  color: #f8fafc;
  margin: 0.15rem 0;
}

.handicap-pill {
  font-size: 0.7rem;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.1);
  padding: 0.1rem 0.5rem;
  border-radius: 9999px;
  display: inline-block;
  margin-bottom: 0.5rem;
}

.score-display {
  display: flex;
  flex-direction: column;
  margin: 0.5rem 0;
}

.big-score {
  font-size: 2.25rem;
  font-weight: 900;
  color: #f8fafc;
  line-height: 1;
}

.score-label {
  font-size: 0.65rem;
  color: #64748b;
  text-transform: uppercase;
}

.win-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  width: 100%;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid #10b981;
  color: #34d399;
  font-weight: 700;
  font-size: 0.75rem;
  padding: 0.4rem;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 0.5rem;
}

.win-btn.away-win {
  background: rgba(59, 130, 246, 0.15);
  border: 1px solid #3b82f6;
  color: #60a5fa;
}

.keypad {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.3rem;
  width: 100%;
  margin-bottom: 0.6rem;
}

.key-btn {
  background: #1e293b;
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  font-weight: 700;
  font-size: 0.8rem;
  padding: 0.35rem 0;
  cursor: pointer;
}

.key-btn:hover {
  background: #334155;
}

.key-btn.active {
  background: #10b981;
  color: #022c22;
  font-weight: 900;
}

.away .key-btn.active {
  background: #3b82f6;
  color: #eff6ff;
}

.badge-row { display: flex; gap: 0.3rem; width: 100%; justify-content: center; }
.badge-chip {
  flex: 1; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
  color: #64748b; font-size: 0.65rem; font-weight: 700; padding: 0.25rem 0; border-radius: 4px; cursor: pointer;
}
.badge-chip.active { background: rgba(251, 191, 36, 0.2); border-color: #fbbf24; color: #fbbf24; }

.drawer-footer {
  display: flex;
  align-items: center;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.spacer { flex: 1; }

.nav-btn {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: transparent;
  color: #94a3b8;
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
}

.nav-btn.next {
  background: #1e293b;
  color: #f8fafc;
  border-color: rgba(255, 255, 255, 0.15);
}
</style>
