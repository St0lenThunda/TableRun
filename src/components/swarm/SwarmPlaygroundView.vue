<!--
  ⚡ ASTP • Another Stolen Thunda Product
  File: src/components/swarm/SwarmPlaygroundView.vue
  Description: Dedicated view container uniting Swarm Control Deck, Per-Venue Floor Visualizer,
  Live Bracket/League UI Split View, Bar TV Live Feed, Activity Ticker, and Stats Inspector.
  Adheres strictly to Anti-God Component Rule (< 400 lines), Zero Component Math, and Touch Ergonomics (>=44x44px).
-->
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useSwarmStore } from '../../stores/swarmStore';
import { useLiveVenueSwarm } from '../../composables/useLiveVenueSwarm';
import SwarmControlDeck from './SwarmControlDeck.vue';
import SwarmFloorVisualizer from './SwarmFloorVisualizer.vue';
import SwarmStatsInspector from './SwarmStatsInspector.vue';
import BracketTree from '../bracket/BracketTree.vue';
import ChampsMatrixView from '../../packages/champs-league/components/ChampsMatrixView.vue';
import BarTvDisplay from '../display/BarTvDisplay.vue';
import { ArrowLeft, Sparkles, LayoutGrid, Columns, Tv, Radio } from 'lucide-vue-next';
import './swarmPlaygroundView.css';

const emit = defineEmits<{
  (e: 'exit'): void;
}>();

const store = useSwarmStore();
const { startWatchableSimulation } = useLiveVenueSwarm();

type WatchMode = 'FLOOR' | 'SPLIT' | 'TV';
const watchMode = ref<WatchMode>('FLOOR');
const isLeagueFormat = computed(() => store.simulationFormat === 'champs_8ball');
const recentLogs = computed(() => store.liveActivityLog.slice(0, 4));

onMounted(async () => {
  if (!store.context || store.context.eventQueue.size() <= 1) {
    await startWatchableSimulation({
      seed: store.simulationSeed || 42,
      format: store.simulationFormat || 'single_elimination',
      name: 'Autonomous Pool Hall Simulation',
    });
  }
});

onBeforeUnmount(() => {
  if (store.playbackState === 'RUNNING') {
    store.pause();
  }
});

/** Opens drill-down table inspection from the 2D floor visualizer. */
function handleInspectTable(tableId: string): void {
  store.openInspector('TABLE', tableId);
}

/** Switches tournament/league format and rebuilds a fresh watchable simulation. */
async function handleSelectFormat(format: string): Promise<void> {
  await startWatchableSimulation({
    format,
    seed: store.simulationSeed || 42,
  });
}

/** Rebuilds watchable timeline upon reset or seed change. */
async function handleResetOrSeed(): Promise<void> {
  await startWatchableSimulation({
    format: store.simulationFormat,
    seed: store.simulationSeed || 42,
  });
}

/** Ensures a full multi-event timeline is loaded before Play or Step executes. */
async function handleEnsureTimeline(action: 'play' | 'step' | 'idle'): Promise<void> {
  await startWatchableSimulation({
    format: store.simulationFormat,
    seed: store.simulationSeed || 42,
  });
  if (action === 'play') {
    store.startRealtime();
  } else if (action === 'step') {
    store.step(1);
  }
}
</script>

<template>
  <div class="swarm-playground">
    <!-- Top Poolside Header Bar -->
    <header class="swarm-top-bar">
      <div class="top-bar-left">
        <button
          type="button"
          class="swarm-exit-btn"
          aria-label="Exit Simulator"
          @click="emit('exit')"
        >
          <ArrowLeft :size="18" />
          <span>Back to Tournament</span>
        </button>
        <div class="swarm-title-group">
          <span class="swarm-brand-badge"><Sparkles :size="12" /> Swarm Simulator</span>
          <h1 class="swarm-heading">{{ store.simulationName }}</h1>
        </div>
      </div>

      <div class="top-bar-right">
        <!-- Watch Mode Segmented Switcher (>=44x44px hit targets) -->
        <nav class="watch-mode-tabs" aria-label="Swarm Watch Mode">
          <button
            type="button"
            class="watch-mode-btn"
            :class="{ 'is-active': watchMode === 'FLOOR' }"
            @click="watchMode = 'FLOOR'"
          >
            <LayoutGrid :size="14" />
            <span>2D Floorplan</span>
          </button>
          <button
            type="button"
            class="watch-mode-btn"
            :class="{ 'is-active': watchMode === 'SPLIT' }"
            @click="watchMode = 'SPLIT'"
          >
            <Columns :size="14" />
            <span>Split: Floor + Live UI</span>
          </button>
          <button
            type="button"
            class="watch-mode-btn"
            :class="{ 'is-active': watchMode === 'TV' }"
            @click="watchMode = 'TV'"
          >
            <Tv :size="14" />
            <span>Live Bar TV</span>
          </button>
        </nav>

        <span class="format-pill">{{ store.simulationFormat.toUpperCase() }}</span>
      </div>
    </header>

    <!-- Live Play-By-Play Activity Ticker -->
    <div v-if="recentLogs.length > 0" class="swarm-ticker-strip" aria-live="polite">
      <span class="ticker-lead"><Radio :size="12" class="text-cyan" /> LIVE FEED</span>
      <div class="ticker-items">
        <span v-for="item in recentLogs" :key="item.id" class="ticker-pill">
          <strong class="ticker-time">{{ item.time }}</strong> {{ item.text }}
        </span>
      </div>
    </div>

    <!-- Main Watch Viewport -->
    <main class="swarm-viewport">
      <!-- Mode 1: Full Per-Venue 2D Floorplan -->
      <SwarmFloorVisualizer
        v-if="watchMode === 'FLOOR'"
        :model-value="store.selectedEntityId"
        @inspect-table="handleInspectTable"
        @select-table="(id) => (store.selectedEntityId = id)"
      />

      <!-- Mode 2: Split Side-by-Side (Floorplan + Live TableRun Bracket or League Scorecard) -->
      <div v-else-if="watchMode === 'SPLIT'" class="swarm-split-layout">
        <div class="split-pane split-floor-pane">
          <SwarmFloorVisualizer
            :model-value="store.selectedEntityId"
            @inspect-table="handleInspectTable"
            @select-table="(id) => (store.selectedEntityId = id)"
          />
        </div>
        <div class="split-pane split-live-ui-pane">
          <ChampsMatrixView v-if="isLeagueFormat" :read-only="false" />
          <BracketTree v-else />
        </div>
      </div>

      <!-- Mode 3: Overhead Bar TV Display Live Mirror -->
      <div v-else class="swarm-tv-pane">
        <BarTvDisplay />
      </div>
    </main>

    <!-- Floating Glassmorphic Control Deck -->
    <SwarmControlDeck
      @select-format="handleSelectFormat"
      @reset="handleResetOrSeed"
      @ensure-timeline="handleEnsureTimeline"
    />

    <!-- Slide-Up / Modal Stats Inspector -->
    <SwarmStatsInspector />

    <!-- ASTP Provenance Footer -->
    <footer class="swarm-footer">
      <span>⚡ ASTP • Another Stolen Thunda Product</span>
    </footer>
  </div>
</template>
