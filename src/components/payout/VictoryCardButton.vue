<script setup lang="ts">
/**
 * @file VictoryCardButton.vue
 * @description Poolside action button that opens the Victory Card Poster preview modal
 * for completed tournaments and late-night pot splits.
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { usePayoutStore } from '../../stores/payoutStore';
import { buildTournamentVictorySummary } from '../../engine/payout/victorySummary';
import VictoryCardPreviewModal from './VictoryCardPreviewModal.vue';
import { Share2 } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

const bracketStore = useBracketStore();
const payoutStore = usePayoutStore();
const isPreviewOpen = ref(false);

const summary = computed(() =>
  buildTournamentVictorySummary({
    tournament: bracketStore.activeTournament,
    matches: bracketStore.matches,
    players: bracketStore.players,
    payoutSummary: payoutStore.summary,
  }),
);
</script>

<template>
  <template v-if="summary.isCompleted || summary.isChop">
    <button
      type="button"
      class="btn-victory-card"
      @click="isPreviewOpen = true"
    >
      <Share2 :size="16" />
      <span>{{ t('payout.victory.previewShareBtn') }}</span>
    </button>

    <VictoryCardPreviewModal
      :is-open="isPreviewOpen"
      :summary="summary"
      @close="isPreviewOpen = false"
    />
  </template>
</template>

<style scoped>
.btn-victory-card {
  min-width: 44px;
  min-height: 44px;
  padding: 0.55rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(250, 204, 21, 0.55);
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.2), rgba(234, 179, 8, 0.1));
  color: #fde047;
  font-weight: 800;
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  cursor: pointer;
}
</style>
