<script setup lang="ts">
/**
 * @file BracketTree.vue
 * @description Master interactive bracket tree container.
 * Renders horizontally scrollable round columns, connects bracket nodes with
 * dynamic SVG flow paths, displays champion hero banners, and orchestrates scoring modals.
 */

import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useBracketConnectors } from '../../composables/useBracketConnectors';
import BracketConnectors from './BracketConnectors.vue';
import RoundColumn from './RoundColumn.vue';
import MatchCard from './MatchCard.vue';
import MobileRoundNavigator from './MobileRoundNavigator.vue';
import SubBracketPills from './SubBracketPills.vue';
import DualBracketLanes, { type LaneFocus } from './DualBracketLanes.vue';
import { Trophy, Award, Flame, AlertCircle } from 'lucide-vue-next';

const bracketStore = useBracketStore();
const canvasRef = ref<HTMLElement | null>(null);
const currentLaneFocus = ref<LaneFocus>('BALANCED');

const activeMatches = computed(() => bracketStore.matches);
const { paths, svgWidth, svgHeight, updatePaths } = useBracketConnectors(
  canvasRef,
  activeMatches
);

/** The rounds to display based on the currently selected tab */
const displayRounds = computed(() => {
  if (bracketStore.activeTournament?.format === 'SINGLE_ELIMINATION') {
    return bracketStore.winnersRounds;
  }

  if (bracketStore.activeBracketTab === 'WINNERS') {
    return bracketStore.winnersRounds;
  } else if (bracketStore.activeBracketTab === 'LOSERS') {
    return bracketStore.losersRounds;
  } else if (bracketStore.activeBracketTab === 'BOTH') {
    return currentLaneFocus.value === 'LOSERS'
      ? bracketStore.losersRounds
      : bracketStore.winnersRounds;
  }
  return [];
});

onMounted(() => {
  updatePaths();
  window.addEventListener('resize', updatePaths);
});

onUnmounted(() => {
  window.removeEventListener('resize', updatePaths);
});

// Update lines whenever tab changes or match scores update
watch(
  () => [bracketStore.activeBracketTab, bracketStore.matches],
  () => {
    // Give DOM time to update dimensions before measuring rects
    setTimeout(updatePaths, 50);
  },
  { deep: true }
);

/** Updates the active lane focus spotlight and triggers SVG path recalculation */
function handleLaneFocus(lane: LaneFocus): void {
  currentLaneFocus.value = lane;
  setTimeout(updatePaths, 40);
  setTimeout(updatePaths, 380);
}

/** Smoothly scrolls the bracket canvas horizontally to bring the targeted round into view */
function scrollToRound(index: number) {
  const container = canvasRef.value;
  if (!container) return;
  const columns = container.querySelectorAll('.round-column');
  if (columns[index]) {
    columns[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  }
}
</script>

<template>
  <div class="bracket-viewport">
    <!-- Champion Celebration Banner -->
    <Transition name="banner-slide">
      <div v-if="bracketStore.champion" class="champion-banner">
        <div class="trophy-halo">
          <Trophy :size="32" class="trophy-gold" />
        </div>

        <div class="champion-text">
          <div class="champion-badge">
            <Award :size="14" />
            <span>TOURNAMENT CHAMPION</span>
          </div>

          <h1 class="champion-name">{{ bracketStore.champion.name }}</h1>

          <div class="champion-sub">
            <span v-if="bracketStore.champion.fargoRate" class="sub-fargo">
              FargoRate {{ bracketStore.champion.fargoRate }}
            </span>
            <span v-if="bracketStore.runnerUp" class="sub-runner-up">
              Defeated {{ bracketStore.runnerUp.name }} in Championship
            </span>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Mobile Sub-Bracket Pill Controller (Pinned top bar on mobile) -->
    <div
      v-if="bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION'"
      class="mobile-subtabs-dock"
    >
      <SubBracketPills />
    </div>

    <!-- Main Tree Columns View with SVG Connector Lines Overlay -->
    <div
      v-if="bracketStore.activeBracketTab !== 'FINALS' || bracketStore.activeTournament?.format === 'SINGLE_ELIMINATION'"
      ref="canvasRef"
      class="bracket-canvas"
      :class="{
        'dual-canvas-mode': bracketStore.activeBracketTab === 'BOTH',
        'focus-winners': currentLaneFocus === 'WINNERS',
        'focus-losers': currentLaneFocus === 'LOSERS',
      }"
      @scroll="updatePaths"
    >
      <!-- SVG Connecting Lines Layer -->
      <BracketConnectors
        :paths="paths"
        :width="svgWidth"
        :height="svgHeight"
      />

      <!-- Simultaneous Dual Bracket View (Winners & Losers together) -->
      <DualBracketLanes
        v-if="bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION' && bracketStore.activeBracketTab === 'BOTH'"
        @select-match="(m) => bracketStore.openScoreModal(m)"
        @update-focus="handleLaneFocus"
      />

      <!-- Standard Single Bracket View -->
      <template v-else>
        <div v-if="displayRounds.length === 0" class="empty-state">
          <AlertCircle :size="32" />
          <p>No matches generated yet. Click a preset above to seed the tournament.</p>
        </div>

        <RoundColumn
          v-for="round in displayRounds"
          :key="`${round.bracketType}-${round.round}`"
          :round="round"
          @select-match="(m) => bracketStore.openScoreModal(m)"
        />
      </template>
    </div>

    <!-- Grand Finals Dedicated Arena View (For Double Elimination) -->
    <div
      v-else-if="bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION' && bracketStore.activeBracketTab === 'FINALS'"
      class="finals-arena"
    >
      <div class="finals-header">
        <div class="finals-tag">
          <Flame :size="16" />
          <span>TRUE DOUBLE ELIMINATION CHAMPIONSHIP</span>
        </div>
        <h2>Grand Finals Arena</h2>
        <p class="finals-explanation">
          The Winners Bracket Champion faces the Losers Bracket Champion. If the Losers Champion wins Match 1,
          both players will have 1 loss, triggering the sudden-death Grand Finals Reset!
        </p>
      </div>

      <div class="finals-matches-grid">
        <div
          v-for="fMatch in bracketStore.finalsMatches"
          :key="fMatch.id"
          class="finals-match-box"
          :class="{ 'is-reset': fMatch.bracketType === 'FINALS_RESET' }"
        >
          <div class="finals-card-label">
            <span v-if="fMatch.bracketType === 'FINALS_RESET'" class="sudden-death-pill">
              🔥 SUDDEN DEATH RESET
            </span>
            <span v-else class="championship-pill">
              🏆 MATCH 1
            </span>
          </div>

          <MatchCard
            :match="fMatch"
            @select="(m) => bracketStore.openScoreModal(m)"
          />
        </div>
      </div>
    </div>

    <!-- Mobile Round Quick Navigator Pills (Visible on mobile/landscape when > 2 rounds) -->
    <MobileRoundNavigator
      v-if="bracketStore.activeBracketTab !== 'FINALS'"
      :rounds="displayRounds"
      @jump-to-round="scrollToRound"
    />
  </div>
</template>

<style scoped>
.bracket-viewport {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at 50% 0%, rgba(6, 182, 212, 0.08), transparent 50%),
              radial-gradient(circle at 100% 100%, rgba(16, 185, 129, 0.05), transparent 40%),
              #090d16;
  min-height: calc(100vh - 52px);
  min-height: calc(100dvh - 52px);
  height: 100%;
}

.champion-banner {
  margin: 16px 24px 0;
  padding: 16px 24px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(217, 119, 6, 0.25));
  border: 1px solid rgba(245, 158, 11, 0.4);
  border-radius: 16px;
  box-shadow: 0 10px 30px -5px rgba(245, 158, 11, 0.25);
  display: flex;
  align-items: center;
  gap: 20px;
  backdrop-filter: blur(12px);
  position: relative;
  z-index: 5;
}

.trophy-halo {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(245, 158, 11, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.trophy-gold {
  color: #f59e0b;
}

.champion-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.champion-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #fbbf24;
}

.champion-name {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  color: #fff;
  letter-spacing: -0.5px;
}

.champion-sub {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}

.sub-fargo {
  background: rgba(245, 158, 11, 0.2);
  color: #fef3c7;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 700;
}

.sub-runner-up {
  color: #cbd5e1;
}

/* Mobile Sub-Bracket Pills Dock */
.mobile-subtabs-dock {
  display: none;
  align-items: center;
  justify-content: center;
  padding: 8px 12px 2px;
  flex-shrink: 0;
  z-index: 10;
}

@media (max-width: 768px), (max-height: 500px) {
  .mobile-subtabs-dock {
    display: flex;
  }
}

.bracket-canvas.dual-canvas-mode {
  flex-direction: column;
  gap: 20px;
}

.bracket-canvas {
  display: flex;
  gap: 40px;
  padding: 24px;
  overflow-x: auto;
  overflow-y: auto;
  flex: 1;
  align-items: stretch;
  position: relative;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scroll-behavior: smooth;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  color: #64748b;
  gap: 12px;
  font-size: 14px;
}

.finals-arena {
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  position: relative;
  z-index: 2;
}

.finals-header {
  text-align: center;
  max-width: 600px;
}

.finals-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #f59e0b;
  margin-bottom: 8px;
}

.finals-header h2 {
  margin: 0 0 8px;
  font-size: 26px;
  color: #f8fafc;
}

.finals-explanation {
  font-size: 13px;
  line-height: 1.6;
  color: #94a3b8;
  margin: 0;
}

.finals-matches-grid {
  display: flex;
  gap: 32px;
  align-items: flex-start;
  flex-wrap: wrap;
  justify-content: center;
}

.finals-match-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
}

.finals-card-label {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.championship-pill {
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.15);
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(6, 182, 212, 0.3);
}

.sudden-death-pill {
  color: #f87171;
  background: rgba(239, 68, 68, 0.15);
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.banner-slide-enter-active, .banner-slide-leave-active { transition: all 0.3s ease; }
.banner-slide-enter-from, .banner-slide-leave-to { opacity: 0; transform: translateY(-10px); }

/* Tablet Viewport Calibration (800px - 1080px): Balanced 3-Round View */
@media (min-width: 769px) and (max-width: 1080px) {
  .bracket-canvas {
    gap: 24px;
    padding: 16px 20px 48px;
  }
  .finals-arena {
    padding: 20px 16px;
    gap: 18px;
  }
}

@media (max-width: 768px), (max-height: 500px) {
  .bracket-canvas {
    gap: 20px;
    padding: 10px 14px 44px;
  }
  .champion-banner {
    margin: 8px 12px 0;
    padding: 8px 14px;
    gap: 12px;
    border-radius: 10px;
  }
  .trophy-halo {
    width: 40px;
    height: 40px;
  }
  .champion-name {
    font-size: 18px;
  }
  .finals-arena {
    padding: 14px 10px;
    gap: 14px;
  }
  .finals-header h2 {
    font-size: 18px;
    margin-bottom: 4px;
  }
  .finals-explanation {
    display: none;
  }
  .finals-matches-grid {
    gap: 16px;
  }
}
</style>
