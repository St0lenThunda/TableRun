<script setup lang="ts">
/**
 * @file RoundColumn.vue
 * @description Renders a vertical column representing a single round in the bracket tree.
 * Organizes matches sequentially with structured vertical alignment.
 */

import { computed } from 'vue';
import type { BracketRound, Match } from '../../types/bracket';
import { isWinnersPreFinalReached } from '../../engine/bracket';
import { useBracketStore } from '../../stores/bracketStore';
import { usePayoutStore } from '../../stores/payoutStore';
import MatchCard from './MatchCard.vue';
import { useAppI18n, formatRoundName } from '../../i18n';

const props = defineProps<{
  round: BracketRound;
}>();

const emit = defineEmits<{
  (e: 'select-match', match: Match): void;
}>();

const { t } = useAppI18n();

const bracketStore = useBracketStore();
const payoutStore = usePayoutStore();

const showWinnersPayoutsBtn = computed(
  () => props.round.name === 'Winners Finals' && isWinnersPreFinalReached(bracketStore.matches),
);

function handleOpenPayouts(): void {
  payoutStore.openModal('LEDGER');
}
</script>

<template>
  <div class="round-column">
    <!-- Round Header -->
    <div class="round-header" :class="{ 'is-losers': round.bracketType === 'LOSERS' }">
      <h4 class="round-title">{{ formatRoundName(round.name, t) }}</h4>
      <span class="match-count">{{ t('bracket.roundColumn.matchesCount', { count: round.matches.length }) }}</span>
    </div>
    <button
      v-if="showWinnersPayoutsBtn"
      type="button"
      class="round-payouts-btn"
      @click="handleOpenPayouts"
    >
      {{ t('bracket.roundColumn.payouts') }}
    </button>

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
  background: rgba(18, 26, 44, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.12);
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

.round-header.is-losers .round-title {
  color: #fbbf24;
}

.round-payouts-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 6px 14px;
  margin-top: 6px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(16, 185, 129, 0.45);
  color: #34d399;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
}

.round-payouts-btn:hover {
  background: rgba(16, 185, 129, 0.28);
}

.round-title {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: #38bdf8;
}

.match-count {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 600;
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
