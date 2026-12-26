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
import { usePinchZoom } from '../../composables/usePinchZoom';
import BracketConnectors from './BracketConnectors.vue';
import BracketZoomControls from './BracketZoomControls.vue';
import RoundColumn from './RoundColumn.vue';
import MatchCard from './MatchCard.vue';
import MobileRoundNavigator from './MobileRoundNavigator.vue';
import SubBracketPills from './SubBracketPills.vue';
import DualBracketLanes, { type LaneFocus } from './DualBracketLanes.vue';
import { Trophy, Award, Flame, AlertCircle } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const canvasRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const currentLaneFocus = ref<LaneFocus>('BALANCED');

const { scale, naturalWidth, naturalHeight, zoomIn, zoomOut, resetZoom, fitToView, measureStage } =
  usePinchZoom(canvasRef, stageRef, {
    onScaleChange: () => setTimeout(updatePaths, 30),
  });

const activeMatches = computed(() => bracketStore.matches);
const { paths, svgWidth, svgHeight, updatePaths } = useBracketConnectors(
  canvasRef,
  activeMatches,
  scale,
  stageRef,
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
    setTimeout(() => {
      measureStage();
      updatePaths();
    }, 50);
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
            <span>{{ t('bracket.tree.championBanner') }}</span>
          </div>

          <h1 class="champion-name">{{ bracketStore.champion.name }}</h1>

          <div class="champion-sub">
            <span v-if="bracketStore.champion.fargoRate" class="sub-fargo">
              {{ t('bracket.tree.fargoLabel', { rate: bracketStore.champion.fargoRate }) }}
            </span>
            <span v-if="bracketStore.runnerUp" class="sub-runner-up">
              {{ t('bracket.tree.defeatedRunnerUp', { name: bracketStore.runnerUp.name }) }}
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
      <div
        class="bracket-zoom-sizer"
        :style="
          naturalWidth && naturalHeight
            ? { width: `${naturalWidth * scale}px`, height: `${naturalHeight * scale}px` }
            : undefined
        "
      >
        <div
          ref="stageRef"
          class="bracket-zoom-stage"
          :class="{ 'dual-canvas-mode': bracketStore.activeBracketTab === 'BOTH' }"
          :style="{ transform: `scale(${scale})`, transformOrigin: '0 0' }"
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
              <p>{{ t('bracket.tree.emptyState') }}</p>
            </div>

            <RoundColumn
              v-for="round in displayRounds"
              :key="`${round.bracketType}-${round.round}`"
              :round="round"
              @select-match="(m) => bracketStore.openScoreModal(m)"
            />
          </template>
        </div>
      </div>
    </div>

    <!-- Grand Finals Dedicated Arena View (For Double Elimination) -->
    <div
      v-else-if="bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION' && bracketStore.activeBracketTab === 'FINALS'"
      class="finals-arena"
    >
      <div class="finals-header">
        <div class="finals-tag">
          <Flame :size="16" />
          <span>{{ t('bracket.tree.finalsHeaderTag') }}</span>
        </div>
        <h2>{{ t('bracket.tree.finalsHeading') }}</h2>
        <p class="finals-explanation">
          {{ t('bracket.tree.finalsExplanation') }}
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
              {{ t('bracket.tree.suddenDeathReset') }}
            </span>
            <span v-else class="championship-pill">
              {{ t('bracket.tree.match1') }}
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

    <!-- Poolside Pinch/Zoom Controls -->
    <BracketZoomControls
      v-if="bracketStore.activeBracketTab !== 'FINALS' || bracketStore.activeTournament?.format === 'SINGLE_ELIMINATION'"
      :scale="scale"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @reset="resetZoom"
      @fit="fitToView"
    />
  </div>
</template>

<style scoped src="./bracketTree.css"></style>
