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

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import {
  Play, Pause, StepForward, RotateCcw, Zap, Clock, Shuffle, PlayCircle,
} from 'lucide-vue-next';
import { useSwarmStore } from '../../stores/swarmStore';
import { VALID_SPEED_MULTIPLIERS, type ValidSpeedMultiplier } from '../../engine/swarm/runners';
import { createSimulationContext } from '../../engine/swarm/core/simulationContext';
import { createTableEntity } from '../../engine/swarm/environment/tableEntity';
import { createPlayerAgent } from '../../engine/swarm/agents';

/** Emitted component events for parent container coordination */
const emit = defineEmits<{
  (e: 'trigger-monte-carlo', iterations: number): void;
  (e: 'select-format', format: string): void;
  (e: 'ensure-timeline', action: 'play' | 'step' | 'idle'): void;
  (e: 'reset'): void;
}>();

const SWARM_FORMATS = [
  { id: 'single_elimination', label: 'Single', title: 'Single Knockout' },
  { id: 'double_elimination', label: 'Double', title: 'Double Knockout' },
  { id: 'champs_8ball', label: 'League', title: "Champ's 8-Ball" },
  { id: 'rotation_9ball', label: '9-Ball', title: '9-Ball Rotation' },
  { id: 'rotation_10ball', label: '10-Ball', title: '10-Ball Rotation' },
  { id: 'scotch_doubles', label: 'Scotch', title: 'Scotch Doubles' },
  { id: 'calcutta', label: 'Calcutta', title: 'Calcutta Auction' },
] as const;

const store = useSwarmStore();

/** Inline confirmation state for non-native two-tap reset */
const confirmingReset = ref<boolean>(false);
let resetTimer: ReturnType<typeof setTimeout> | null = null;

/** PRNG seed input binding */
const manualSeedInput = ref<number>(store.simulationSeed);

/** Keep local manualSeedInput synchronized with store's simulationSeed */
watch(() => store.simulationSeed, (newSeed) => { manualSeedInput.value = newSeed; });

/** Default iteration count for Monte Carlo batch triggers */
const mcIterations = ref<number>(100);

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
  manualSeedInput.value = store.simulationSeed;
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

/** Human-readable format badge label translated from internal format slug. */
const humanReadableFormat = computed<string>(() => {
  const fmt = store.simulationFormat;
  return SWARM_FORMATS.find((f) => f.id === fmt)?.title ?? fmt.replace(/_/g, ' ').toUpperCase();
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

/**
 * Validates and commits manual PRNG seed input.
 */
function handleSeedSubmit(): void {
  const parsed = parseInt(String(manualSeedInput.value), 10);
  if (!isNaN(parsed) && parsed > 0) {
    store.simulationSeed = parsed;
    store.initSimulation({ seed: parsed, format: store.simulationFormat });
    emit('ensure-timeline', 'idle');
  } else {
    manualSeedInput.value = store.simulationSeed;
  }
}

/** Generates a new random PRNG seed (100,000–999,999) and re-initializes. */
function handleRandomSeed(): void {
  const rand = Math.floor(Math.random() * 900000) + 100000;
  manualSeedInput.value = rand;
  store.simulationSeed = rand;
  store.initSimulation({ seed: rand, format: store.simulationFormat });
  emit('ensure-timeline', 'idle');
}

/**
 * Triggers Monte Carlo statistical batch sweep.
 * Emits event for external orchestrator and executes turnkey fallback sweep.
 */
async function handleTriggerMonteCarlo(): Promise<void> {
  if (store.isLoading) return;
  emit('trigger-monte-carlo', mcIterations.value);

  await store.runMonteCarlo({
    iterations: mcIterations.value,
    rootSeed: store.simulationSeed,
    setupContext: (iterationIndex, iterationSeed) => {
      const ctx = createSimulationContext({ seed: iterationSeed, instanceId: `mc_${iterationIndex}` });
      ctx.registerTable(createTableEntity({ id: 'tbl-1', venueId: 'v1', tableNumber: 1, size: '9ft' }));
      ctx.registerAgent(createPlayerAgent('p1', 'Player 1', { fargoRate: 700 }));
      ctx.registerAgent(createPlayerAgent('p2', 'Player 2', { fargoRate: 650 }));
      ctx.scheduleAt('MATCH_START', 'tbl-1', 100, { iterationIndex });
      return ctx;
    },
  });
}
</script>

<template>
  <aside class="swarm-control-deck" aria-label="Swarm Simulation Control Deck">
    <!-- Top HUD Strip: ASTP Badge, Format, Virtual Clock, Status & FPS -->
    <header class="deck-hud-strip">
      <div class="deck-hud-left">
        <!-- ASTP Provenance Badge -->
        <div class="astp-badge" title="ASTP — Another Stolen Thunda Product">
          <Zap :size="12" class="astp-bolt" aria-hidden="true" />
          <span class="astp-code">ASTP</span>
          <span class="astp-divider" aria-hidden="true">•</span>
          <span class="astp-label">Another Stolen Thunda Product</span>
        </div>

        <!-- Format Tag -->
        <div class="deck-format-badge">
          <span class="deck-format-label">{{ humanReadableFormat }}</span>
          <span class="deck-table-count">{{ store.activeTables.length }}T</span>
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
          <span class="status-fps">{{ executionFps }} FPS</span>
        </div>
      </div>
    </header>

    <!-- Main Controls Deck: Play/Pause, Step, Rewind/Reset, Speed Chips -->
    <div class="deck-main-row">
      <div class="deck-playback-group">
        <!-- Play / Pause (Min 50x50px hit target) -->
        <button
          type="button"
          class="deck-btn deck-btn--primary"
          :class="{ 'is-running': store.playbackState === 'RUNNING' }"
          :aria-label="store.playbackState === 'RUNNING' ? 'Pause simulation' : 'Play simulation'"
          :disabled="store.isLoading"
          @click="handlePlayPause"
        >
          <Pause v-if="store.playbackState === 'RUNNING'" :size="20" class="btn-icon" />
          <Play v-else :size="20" class="btn-icon" />
        </button>

        <!-- Step Forward (Min 44x44px hit target) -->
        <button
          type="button"
          class="deck-btn deck-btn--step"
          aria-label="Step simulation forward 1 event"
          :disabled="store.playbackState === 'RUNNING' || store.isLoading"
          @click="handleStepForward"
        >
          <StepForward :size="18" class="btn-icon" />
        </button>

        <!-- Rewind / Reset with Two-Tap Inline Confirmation (Min 44x44px) -->
        <button
          type="button"
          class="deck-btn deck-btn--reset"
          :class="{ 'is-confirming': confirmingReset }"
          :aria-label="confirmingReset ? 'Confirm reset simulation' : 'Reset simulation'"
          @click="handleRewindReset"
        >
          <RotateCcw :size="18" class="btn-icon" />
          <span v-if="confirmingReset" class="reset-confirm-text">Confirm?</span>
        </button>
      </div>

      <!-- Playback Speed Multipliers (All >=44x44px WCAG 2.5.5) -->
      <nav class="deck-speed-strip" aria-label="Playback speed multipliers">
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

    <!-- Secondary Utilities Row: Seed Picker & Monte Carlo Trigger -->
    <div class="deck-utility-row">
      <!-- Seed Control Form -->
      <form class="deck-seed-group" @submit.prevent="handleSeedSubmit">
        <label for="deck-seed-input" class="deck-seed-label">Seed</label>
        <input
          id="deck-seed-input"
          v-model.number="manualSeedInput"
          type="number"
          min="1"
          step="1"
          class="deck-input deck-seed-input"
          aria-label="Simulation PRNG seed"
          @blur="handleSeedSubmit"
        />
        <button
          type="button"
          class="deck-btn deck-btn--icon"
          aria-label="Randomize PRNG seed"
          title="Roll Random Seed"
          @click="handleRandomSeed"
        >
          <Shuffle :size="16" />
        </button>
      </form>

      <!-- Monte Carlo Batch Sweep Trigger -->
      <div class="deck-mc-group">
        <button
          type="button"
          class="deck-btn deck-btn--mc"
          :disabled="store.isLoading"
          aria-label="Trigger Monte Carlo statistical batch sweep"
          @click="handleTriggerMonteCarlo"
        >
          <PlayCircle :size="16" class="btn-icon" />
          <span>Monte Carlo ({{ mcIterations }})</span>
        </button>
      </div>
    </div>

    <!-- Variation Format Switcher Strip (>=44x44px hit targets) -->
    <nav class="deck-format-strip" aria-label="Simulation format variations">
      <button
        v-for="fmt in SWARM_FORMATS"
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
          <span>Batch Sweep: {{ store.monteCarloProgress.completedIterations }} / {{ store.monteCarloProgress.totalIterations }} ({{ store.monteCarloProgress.percent }}%)</span>
          <span v-if="store.monteCarloProgress.estimatedTimeRemainingMs > 0">ETA: {{ Math.round(store.monteCarloProgress.estimatedTimeRemainingMs / 1000) }}s</span>
        </div>
      </div>
    </Transition>
  </aside>
</template>

<style src="./swarmControlDeck.css"></style>
