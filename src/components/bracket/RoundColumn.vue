<script setup lang="ts">
/**
 * @file RoundColumn.vue
 * @description Renders a vertical column representing a single round in the bracket tree.
 * Organizes matches sequentially with structured vertical alignment.
 */

import type { BracketRound, Match } from '../../types/bracket';
import MatchCard from './MatchCard.vue';

defineProps<{
  round: BracketRound;
}>();

const emit = defineEmits<{
  (e: 'select-match', match: Match): void;
}>();
</script>

<template>
  <div class="round-column">
    <!-- Round Header -->
    <div class="round-header">
      <h4 class="round-title">{{ round.name }}</h4>
      <span class="match-count">{{ round.matches.length }} matches</span>
    </div>

    <!-- Matches List -->
    <div class="matches-container">
      <div
        v-for="match in round.matches"
        :key="match.id"
        class="match-wrapper"
      >
        <MatchCard
          :match="match"
          @select="(m) => emit('select-match', m)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.round-column {
  display: flex;
  flex-direction: column;
  min-width: 260px;
  max-width: 270px;
  flex-shrink: 0;
}

.round-header {
  padding: 10px 14px;
  background: rgba(18, 24, 38, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 10px;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
  z-index: 5;
}

.round-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: #38bdf8;
}

.match-count {
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.matches-container {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 24px;
  flex: 1;
}

.match-wrapper {
  display: flex;
  justify-content: center;
  position: relative;
}

@media (max-width: 768px), (max-height: 500px) {
  .round-column {
    min-width: 195px;
    max-width: 205px;
  }
  .round-header {
    padding: 6px 10px;
    margin-bottom: 12px;
  }
  .round-title {
    font-size: 11px;
  }
  .matches-container {
    gap: 14px;
  }
}
</style>
