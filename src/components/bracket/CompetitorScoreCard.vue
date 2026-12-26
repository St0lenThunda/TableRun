<script setup lang="ts">
/**
 * @file CompetitorScoreCard.vue
 * @description Tactile rack counter card for an individual competitor inside the ScoreModal.
 * Extracted to uphold the Spectral Suite Anti-God Component rule (<500 lines).
 */

import type { Player } from '../../types/bracket';
import { Minus, Plus, Trophy } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

defineProps<{
  player: Player | null;
  slotNumber: 1 | 2;
  score: number;
  raceTo: number;
  isLeading: boolean;
  isVictor: boolean;
}>();

const emit = defineEmits<{
  (e: 'increment'): void;
  (e: 'decrement'): void;
  (e: 'quick-win'): void;
}>();
</script>

<template>
  <div
    class="competitor-card"
    :class="{ leading: isLeading, victor: isVictor }"
  >
    <div class="player-heading">
      <span v-if="player?.seed" class="seed-tag">
        #{{ player.seed }}
      </span>
      <h4 class="player-name">{{ player?.name ?? t('bracket.scoreModal.playerFallback', { slot: slotNumber }) }}</h4>
    </div>

    <div v-if="player?.fargoRate" class="rating-sub">
      {{ t('bracket.scoreModal.fargoRate', { rate: player.fargoRate }) }}
    </div>

    <!-- Rack Score Counter Controls -->
    <div class="rack-counter">
      <button
        type="button"
        class="counter-btn"
        :disabled="score <= 0"
        :aria-label="t('bracket.scoreModal.subRackAria')"
        @click="emit('decrement')"
      >
        <Minus :size="18" />
      </button>

      <span class="score-display">{{ score }}</span>

      <button
        type="button"
        class="counter-btn"
        :aria-label="t('bracket.scoreModal.addRackAria')"
        @click="emit('increment')"
      >
        <Plus :size="18" />
      </button>
    </div>

    <!-- Quick Win Button -->
    <button
      type="button"
      class="btn-quick-win"
      @click="emit('quick-win')"
    >
      <Trophy :size="14" />
      <span>{{ t('bracket.scoreModal.declareWinner') }}</span>
    </button>
  </div>
</template>

<style scoped>
.competitor-card {
  background: rgba(10, 14, 24, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  transition: all 0.2s;
}

.competitor-card.leading {
  border-color: rgba(6, 182, 212, 0.4);
  background: rgba(6, 182, 212, 0.05);
}

.competitor-card.victor {
  border-color: rgba(16, 185, 129, 0.6);
  background: rgba(16, 185, 129, 0.08);
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.2);
}

.player-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.seed-tag {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
}

.player-name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #f1f5f9;
}

.rating-sub {
  font-size: 11px;
  color: #f59e0b;
  margin-bottom: 14px;
}

.rack-counter {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.counter-btn {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.counter-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(6, 182, 212, 0.5);
}

.counter-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.score-display {
  font-family: var(--mono);
  font-size: 38px;
  font-weight: 800;
  min-width: 50px;
  color: #fff;
}

.btn-quick-win {
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(245, 158, 11, 0.3);
  background: rgba(245, 158, 11, 0.1);
  color: #fbbf24;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-quick-win:hover {
  background: rgba(245, 158, 11, 0.2);
}
</style>
