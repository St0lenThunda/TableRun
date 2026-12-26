<script setup lang="ts">
/**
 * @file SwarmControlUtilityRow.vue
 * @description Secondary utility row for SwarmControlDeck: PRNG seed input,
 * variable table/player scale controls, Monte Carlo batch sweep, and Report/Debug modal trigger.
 */

import { ref, watch } from 'vue';
import { Shuffle, PlayCircle, FileBarChart } from 'lucide-vue-next';
import { useSwarmStore } from '../../stores/swarmStore';
import { createSimulationContext } from '../../engine/swarm/core/simulationContext';
import { createTableEntity } from '../../engine/swarm/environment/tableEntity';
import { createPlayerAgent } from '../../engine/swarm/agents';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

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

const emit = defineEmits<{
  (e: 'trigger-monte-carlo', iterations: number): void;
  (e: 'ensure-timeline', action: 'play' | 'step' | 'idle'): void;
  (e: 'open-report', tab: 'REPORT' | 'DEBUG'): void;
  (e: 'update-scale', payload: { tableCount: number; playerCount: number }): void;
}>();

const store = useSwarmStore();
const localTables = ref<number>(props.tableCount);
const localPlayers = ref<number>(props.playerCount);
const manualSeedInput = ref<number>(store.simulationSeed);
const mcIterations = ref<number>(100);

watch(() => props.tableCount, (v) => { localTables.value = v; });
watch(() => props.playerCount, (v) => { localPlayers.value = v; });
watch(() => store.simulationSeed, (newSeed) => { manualSeedInput.value = newSeed; });

function handleScaleChange(): void {
  const cleanTables = Math.max(1, Math.min(16, Number(localTables.value) || 4));
  const cleanPlayers = Math.max(4, Math.min(64, Number(localPlayers.value) || 8));
  localTables.value = cleanTables;
  localPlayers.value = cleanPlayers;
  emit('update-scale', { tableCount: cleanTables, playerCount: cleanPlayers });
}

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

function handleRandomSeed(): void {
  const rand = Math.floor(Math.random() * 900000) + 100000;
  manualSeedInput.value = rand;
  store.simulationSeed = rand;
  store.initSimulation({ seed: rand, format: store.simulationFormat });
  emit('ensure-timeline', 'idle');
}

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
  <div class="deck-utility-row">
    <!-- Seed Control Form -->
    <form class="deck-seed-group" @submit.prevent="handleSeedSubmit">
      <label for="deck-seed-input" class="deck-seed-label">{{ t('swarm.utility.seed') }}</label>
      <input
        id="deck-seed-input"
        v-model.number="manualSeedInput"
        type="number"
        min="1"
        step="1"
        class="deck-input deck-seed-input"
        :aria-label="t('swarm.utility.seedAria')"
        @blur="handleSeedSubmit"
      />
      <button
        type="button"
        class="deck-btn deck-btn--icon"
        :aria-label="t('swarm.utility.randomizeAria')"
        :title="t('swarm.utility.randomizeTitle')"
        @click="handleRandomSeed"
      >
        <Shuffle :size="16" />
      </button>
    </form>

    <!-- Variable Tables & Players Controls -->
    <div class="deck-seed-group" style="gap: 8px;">
      <label for="deck-tables-input" class="deck-seed-label">{{ t('swarm.utility.tables') }}</label>
      <input
        id="deck-tables-input"
        v-model.number="localTables"
        type="number"
        min="1"
        max="16"
        class="deck-input"
        style="width: 58px; min-height: 44px;"
        :aria-label="t('swarm.utility.tablesAria')"
        @change="handleScaleChange"
      />
      <label for="deck-players-input" class="deck-seed-label">{{ t('swarm.utility.players') }}</label>
      <select
        id="deck-players-input"
        v-model.number="localPlayers"
        class="deck-input"
        style="min-height: 44px; padding: 0 8px;"
        :aria-label="t('swarm.utility.playersAria')"
        @change="handleScaleChange"
      >
        <option :value="4">4</option>
        <option :value="8">8</option>
        <option :value="16">16</option>
        <option :value="32">32</option>
        <option :value="64">64</option>
      </select>
    </div>

    <!-- Monte Carlo Batch Sweep & Report/Debug Triggers -->
    <div class="deck-mc-group" style="display: flex; gap: 8px; flex-wrap: wrap;">
      <button
        type="button"
        class="deck-btn deck-btn--mc"
        :disabled="store.isLoading"
        :aria-label="t('swarm.utility.runBatchAria')"
        :title="t('swarm.utility.runBatchTitle')"
        @click="handleTriggerMonteCarlo"
      >
        <PlayCircle :size="16" class="btn-icon" />
        <span>{{ t('swarm.utility.runBatchLabel', { count: mcIterations }) }}</span>
      </button>
      <button
        type="button"
        class="deck-btn deck-btn--step"
        style="min-height: 44px; padding: 0 12px; gap: 6px;"
        :aria-label="t('swarm.utility.reportAria')"
        @click="emit('open-report', 'REPORT')"
      >
        <FileBarChart :size="16" />
        <span>{{ t('swarm.utility.reportLabel') }}</span>
      </button>
    </div>
  </div>
</template>
