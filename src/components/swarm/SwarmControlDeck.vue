<script setup lang="ts">
/**
 * @file SwarmControlDeck.vue
 * @description Floating poolside glassmorphic control deck for TableRun's role-based swarm simulation.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (Target < 300 lines via companion stylesheet)
 * - Zero Component Math (100% reactive Pinia store bindings to useSwarmStore)
 * - Poolside Touch Ergonomics (All interactive hit targets >= 44x44px WCAG 2.5.5)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 * - No Native Dialogs (Inline two-tap confirmation for simulation reset)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Play, Pause, StepForward, RotateCcw, Zap, Clock } from 'lucide-vue-next';
import { useSwarmStore } from '../../stores/swarmStore';
import { VALID_SPEED_MULTIPLIERS, type ValidSpeedMultiplier } from '../../engine/swarm/runners';
import { useAppI18n } from '../../i18n';
import SwarmControlUtilityRow from './SwarmControlUtilityRow.vue';

const props = withDefaults(
  defineProps<{
    tableCount?: number;
    playerCount?: number;
  }>(),
  {
    tableCount: 4,
    playerCount: 8,
  },
);

/** Emitted component events for parent container coordination */
const emit = defineEmits<{
  (e: 'trigger-monte-carlo', iterations: number): void;
  (e: 'select-format', format: string): void;
  (e: 'ensure-timeline', action: 'play' | 'step' | 'idle'): void;
  (e: 'open-report', tab: 'REPORT' | 'DEBUG'): void;
  (e: 'update-scale', payload: { tableCount: number; playerCount: number }): void;
  (e: 'reset'): void;
}>();

const confirmingReset = ref<boolean>(false);
let resetTimer: ReturnType<typeof setTimeout> | null = null;

/** Presentation-only execution frame rate tracker */
const executionFps = ref<number>(60);
let frameCounter = 0;
let lastFpsCheckTime = performance.now();
let fpsIntervalId: ReturnType<typeof setInterval> | null = null;
let rafHandle: number | null = null;

/**
 * Continuous presentation rAF loop to gauge browser refresh fluidity.
 * Does not perform simulation math; purely tracks UI rendering smoothness.
 */
function measureFrame(): void {
  frameCounter++;
  rafHandle = requestAnimationFrame(measureFrame);
}

onMounted(async () => {
  if (!store.context) {
    await store.initSimulation({ seed: store.simulationSeed || 42, format: store.simulationFormat || 'single_elimination' });
  }
  lastFpsCheckTime = performance.now();
  rafHandle = requestAnimationFrame(measureFrame);
  fpsIntervalId = setInterval(() => {
    const now = performance.now();
    const deltaMs = now - lastFpsCheckTime;
    if (deltaMs > 0) executionFps.value = Math.min(120, Math.round((frameCounter * 1000) / deltaMs));
    frameCounter = 0;
    lastFpsCheckTime = now;
  }, 500);
});

onBeforeUnmount(() => {
  if (fpsIntervalId) clearInterval(fpsIntervalId);
  if (rafHandle) cancelAnimationFrame(rafHandle);
  if (resetTimer) clearTimeout(resetTimer);
});

const { t } = useAppI18n();

const swarmFormats = computed(() => [
  { id: 'single_elimination', label: t('swarm.deck.formats.singleLabel'), title: t('swarm.deck.formats.singleTitle') },
  { id: 'double_elimination', label: t('swarm.deck.formats.doubleLabel'), title: t('swarm.deck.formats.doubleTitle') },
  { id: 'champs_8ball', label: t('swarm.deck.formats.champsLabel'), title: t('swarm.deck.formats.champsTitle', { eightBall: t('glossary.eightBall') }) },
  { id: 'rotation_9ball', label: t('swarm.deck.formats.nineBallLabel', { nineBall: t('glossary.nineBall') }), title: t('swarm.deck.formats.nineBallTitle', { nineBall: t('glossary.nineBall') }) },
  { id: 'rotation_10ball', label: t('swarm.deck.formats.tenBallLabel', { tenBall: t('glossary.tenBall') }), title: t('swarm.deck.formats.tenBallTitle', { tenBall: t('glossary.tenBall') }) },
  { id: 'scotch_doubles', label: t('swarm.deck.formats.scotchLabel'), title: t('swarm.deck.formats.scotchTitle') },
  { id: 'calcutta', label: t('swarm.deck.formats.calcuttaLabel', { calcutta: t('glossary.calcutta') }), title: t('swarm.deck.formats.calcuttaTitle', { calcutta: t('glossary.calcutta') }) },
]);

const store = useSwarmStore();

/** Human-readable format badge label translated from internal format slug. */
const humanReadableFormat = computed<string>(() => {
  const fmt = store.simulationFormat;
  return swarmFormats.value.find((f) => f.id === fmt)?.title ?? fmt.replace(/_/g, ' ').toUpperCase();
});

/**
 * Toggles between real-time wall-clock playback and pause.
 * Invokes store actions directly without component math.
 */
function handlePlayPause(): void {
  if (store.playbackState === 'RUNNING') {
    store.pause();
    return;
  }
  if (!store.context || store.context.eventQueue.size() <= 1 || store.playbackState === 'COMPLETED') {
    emit('ensure-timeline', 'play');
    return;
  }
  store.startRealtime();
}

/**
 * Advances simulation context by one discrete event step.
 */
function handleStepForward(): void {
  if (!store.context || store.context.eventQueue.size() <= 1 || store.playbackState === 'COMPLETED') {
    emit('ensure-timeline', 'step');
    return;
  }
  store.step(1);
}

/**
 * Switches the active tournament/league variation format.
 */
function handleSelectFormat(fmtId: string): void {
  store.simulationFormat = fmtId;
  emit('select-format', fmtId);
}

/**
 * Two-tap inline confirmation to prevent accidental resets without native dialogs.
 * Tap 1 enters confirmation state with 3.5s auto-revert timer.
 * Tap 2 executes simulation reset and re-initializes world state.
 */
function handleRewindReset(): void {
  if (!confirmingReset.value) {
    confirmingReset.value = true;
    resetTimer = setTimeout(() => {
      confirmingReset.value = false;
    }, 3500);
    return;
  }

  if (resetTimer) clearTimeout(resetTimer);
  confirmingReset.value = false;
  const currentSeed = store.simulationSeed;
  const currentFormat = store.simulationFormat;
  store.resetSimulation();
  store.initSimulation({
    seed: currentSeed,
    format: currentFormat,
  });
  emit('reset');
}

/**
 * Updates simulation playback speed multiplier (0.25x to 100x).
 *
 * @param multiplier - Target validated speed multiplier
 */
function handleSpeedChange(multiplier: ValidSpeedMultiplier): void {
  store.setSpeed(multiplier);
}
</script>

<template>
  <aside class="swarm-control-deck" :aria-label="t('swarm.deck.ariaLabel')">
    <!-- Top HUD Strip: ASTP Badge, Format, Virtual Clock, Status & FPS -->
    <header class="deck-hud-strip">
      <div class="deck-hud-left">
        <!-- ASTP Provenance Badge -->
        <div class="astp-badge" :title="t('swarm.deck.astpTitle')">
          <Zap :size="12" class="astp-bolt" aria-hidden="true" />
          <span class="astp-code">{{ t('swarm.deck.astpCode') }}</span>
          <span class="astp-divider" aria-hidden="true">•</span>
          <span class="astp-label">{{ t('swarm.deck.astpLabel') }}</span>
        </div>

        <!-- Format Tag -->
        <div class="deck-format-badge">
          <span class="deck-format-label">{{ humanReadableFormat }}</span>
          <span class="deck-table-count">{{ t('swarm.deck.tableCountShort', { count: store.activeTables.length }) }}</span>
        </div>
      </div>

      <div class="deck-hud-right">
        <!-- Virtual Simulation Clock -->
        <div class="deck-clock-display" :class="{ 'clock-running': store.isSimulating }">
          <Clock :size="13" class="deck-clock-icon" aria-hidden="true" />
          <span class="deck-clock-text">{{ store.formattedVirtualClock }}</span>
        </div>

        <!-- Runner Status & FPS Badge -->
        <div class="deck-status-badge" :data-status="store.playbackState.toLowerCase()">
          <span class="status-pulse-dot" aria-hidden="true" />
          <span class="status-name">{{ store.playbackState }}</span>
          <span class="status-fps-sep" aria-hidden="true">|</span>
          <span class="status-fps">{{ t('swarm.deck.fps', { fps: executionFps }) }}</span>
        </div>
      </div>
    </header>

    <!-- Main Controls Deck: Play/Pause, Step, Rewind/Reset, Speed Chips -->
    <div style="font-size: 11px; color: #94a3b8; margin-bottom: 6px; padding: 0 2px;">
      {{ t('swarm.deck.instructionPre') }} <strong style="color: #e2e8f0;">{{ t('swarm.deck.instructionPlay') }}</strong>
      {{ t('swarm.deck.instructionMid') }} <strong style="color: #e2e8f0;">{{ t('swarm.deck.instructionStep') }}</strong>
      {{ t('swarm.deck.instructionPost') }} <strong style="color: #7dd3fc;">{{ t('swarm.deck.instructionReport') }}</strong>.
    </div>
    <div class="deck-main-row">
      <div class="deck-playback-group">
        <!-- Play / Pause (Min 50x50px hit target) -->
        <button
          type="button"
          class="deck-btn deck-btn--primary"
          :class="{ 'is-running': store.playbackState === 'RUNNING' }"
          :aria-label="store.playbackState === 'RUNNING' ? t('swarm.deck.pauseAria') : t('swarm.deck.playAria')"
          :disabled="store.isLoading"
          style="gap: 6px; padding: 0 14px;"
          @click="handlePlayPause"
        >
          <Pause v-if="store.playbackState === 'RUNNING'" :size="18" class="btn-icon" />
          <Play v-else :size="18" class="btn-icon" />
          <span style="font-size: 12px; font-weight: 700;">{{ store.playbackState === 'RUNNING' ? t('swarm.deck.pauseLabel') : t('swarm.deck.playLabel') }}</span>
        </button>

        <!-- Step Forward (Min 44x44px hit target) -->
        <button
          type="button"
          class="deck-btn deck-btn--step"
          :aria-label="t('swarm.deck.stepAria')"
          :disabled="store.playbackState === 'RUNNING' || store.isLoading"
          style="gap: 5px; padding: 0 12px;"
          @click="handleStepForward"
        >
          <StepForward :size="16" class="btn-icon" />
          <span style="font-size: 12px; font-weight: 700;">{{ t('swarm.deck.stepLabel') }}</span>
        </button>

        <!-- Rewind / Reset with Two-Tap Inline Confirmation (Min 44x44px) -->
        <button
          type="button"
          class="deck-btn deck-btn--reset"
          :class="{ 'is-confirming': confirmingReset }"
          :aria-label="confirmingReset ? t('swarm.deck.confirmResetAria') : t('swarm.deck.resetAria')"
          style="gap: 5px; padding: 0 12px;"
          @click="handleRewindReset"
        >
          <RotateCcw :size="16" class="btn-icon" />
          <span style="font-size: 12px; font-weight: 700;">{{ confirmingReset ? t('swarm.deck.confirmLabel') : t('swarm.deck.resetLabel') }}</span>
        </button>
      </div>

      <!-- Playback Speed Multipliers (All >=44x44px WCAG 2.5.5) -->
      <nav class="deck-speed-strip" :aria-label="t('swarm.deck.speedAria')">
        <button
          v-for="mult in VALID_SPEED_MULTIPLIERS"
          :key="mult"
          type="button"
          class="deck-speed-chip"
          :class="{ 'is-active': store.speedMultiplier === mult }"
          :aria-pressed="store.speedMultiplier === mult"
          @click="handleSpeedChange(mult)"
        >
          {{ mult }}x
        </button>
      </nav>
    </div>

    <!-- Secondary Utilities Row: Seed Picker, Scale Controls, Monte Carlo & Report/Debug -->
    <SwarmControlUtilityRow
      :table-count="props.tableCount"
      :player-count="props.playerCount"
      @trigger-monte-carlo="(n) => emit('trigger-monte-carlo', n)"
      @ensure-timeline="(a) => emit('ensure-timeline', a)"
      @open-report="(t) => emit('open-report', t)"
      @update-scale="(p) => emit('update-scale', p)"
    />

    <!-- Variation Format Switcher Strip (>=44x44px hit targets) -->
    <nav class="deck-format-strip" :aria-label="t('swarm.deck.formatsAria')">
      <button
        v-for="fmt in swarmFormats"
        :key="fmt.id"
        type="button"
        class="deck-format-chip"
        :class="{ 'is-active': store.simulationFormat === fmt.id }"
        :aria-pressed="store.simulationFormat === fmt.id"
        @click="handleSelectFormat(fmt.id)"
      >
        {{ fmt.label }}
      </button>
    </nav>

    <!-- Monte Carlo Progress Banner (Conditional) -->
    <Transition name="deck-slide">
      <div
        v-if="store.monteCarloProgress"
        class="deck-mc-progress-bar"
        role="progressbar"
        :aria-valuenow="store.monteCarloProgress.percent"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${store.monteCarloProgress.percent}%` }" />
        </div>
        <div class="progress-meta">
          <span>{{ t('swarm.deck.batchSweep', { completed: store.monteCarloProgress.completedIterations, total: store.monteCarloProgress.totalIterations, percent: store.monteCarloProgress.percent }) }}</span>
          <span v-if="store.monteCarloProgress.estimatedTimeRemainingMs > 0">{{ t('swarm.deck.eta', { seconds: Math.round(store.monteCarloProgress.estimatedTimeRemainingMs / 1000) }) }}</span>
        </div>
      </div>
    </Transition>
  </aside>
</template>

<style src="./swarmControlDeck.css"></style>
