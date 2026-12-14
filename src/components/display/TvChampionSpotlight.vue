<script setup lang="ts">
/**
 * @file TvChampionSpotlight.vue
 * @description Neon Arena celebration takeover on overhead Bar TVs (#display)
 * featuring a 2-1-3 cylindrical black & metallic winners podium (or twin
 * championship pedestals for pot splits).
 */

import { computed } from 'vue';
import type { TournamentVictorySummary, VictoryHonoree } from '../../engine/payout/victorySummary';
import OrnateFiligreeFrame from '../common/OrnateFiligreeFrame.vue';
import { Sparkles, DollarSign, LayoutGrid } from 'lucide-vue-next';
import './tvChampionSpotlight.css';

const props = defineProps<{
  summary: TournamentVictorySummary;
}>();

const emit = defineEmits<{
  (e: 'dismiss'): void;
}>();

interface PodiumSlot {
  rank: 1 | 2 | 3;
  honoree: VictoryHonoree;
  topTone: 'gold' | 'silver' | 'bronze';
}

const podiumSlots = computed<PodiumSlot[]>(() => {
  if (props.summary.isChop) return [];
  const first = props.summary.honorees[0];
  const second = props.summary.honorees[1];
  const third = props.summary.honorees[2];
  const ordered: PodiumSlot[] = [];
  if (second) ordered.push({ rank: 2, honoree: second, topTone: 'silver' });
  if (first) ordered.push({ rank: 1, honoree: first, topTone: 'gold' });
  if (third) ordered.push({ rank: 3, honoree: third, topTone: 'bronze' });
  return ordered;
});
</script>

<template>
  <section class="tv-spotlight-overlay" aria-label="Tournament Champion Spotlight">
    <div class="spotlight-confetti" aria-hidden="true">
      <span v-for="n in 14" :key="n" class="confetti-piece" :style="{ '--i': n }" />
    </div>

    <div class="spotlight-card">
      <OrnateFiligreeFrame />

      <div class="spotlight-brand-pill">
        <Sparkles :size="16" />
        <span>TABLERUN OFFICIAL RESULT</span>
        <Sparkles :size="16" />
      </div>

      <h1 class="spotlight-headline">{{ summary.headline }}</h1>
      <p class="spotlight-tourney-meta">
        {{ summary.tournamentName }} • {{ summary.disciplineLabel }} • {{ summary.playerCount }} Players
      </p>

      <div class="spotlight-pills-row">
        <div v-if="summary.finalScoreline" class="spotlight-scoreline-pill">
          <span>{{ summary.finalScoreline }}</span>
        </div>
        <div v-if="summary.netPrizePurse > 0" class="spotlight-purse-pill">
          <DollarSign :size="18" />
          <span>${{ summary.netPrizePurse.toLocaleString() }} Total Prize Purse</span>
        </div>
      </div>

      <!-- 2-1-3 Cylindrical Metallic Winners Podium -->
      <div v-if="!summary.isChop && podiumSlots.length > 0" class="podium-stage">
        <article
          v-for="(slot, idx) in podiumSlots"
          :key="`podium-${slot.rank}`"
          class="podium-column"
          :class="[`rank-${slot.rank}`, `tone-${slot.topTone}`]"
          :style="{ '--delay': `${idx * 110}ms` }"
        >
          <div class="podium-player-header">
            <div v-if="typeof slot.honoree.seed === 'number'" class="podium-seed-pill">
              #{{ slot.honoree.seed }}
            </div>
            <div class="podium-player-name">{{ slot.honoree.playerName }}</div>
            <div v-if="slot.honoree.amount !== null && slot.honoree.amount > 0" class="podium-player-payout">
              ${{ slot.honoree.amount.toLocaleString() }}
            </div>
          </div>

          <div class="podium-cylinder">
            <div class="podium-top-disc" />
            <div class="podium-body">
              <svg
                v-if="slot.rank === 1"
                class="podium-laurel-svg"
                viewBox="0 0 120 100"
                aria-hidden="true"
              >
                <path
                  d="M36 82 C16 68, 16 32, 34 14 M28 72 C20 66, 18 58, 24 52 M24 54 C16 48, 16 38, 24 32 M28 34 C22 28, 24 20, 32 16"
                  fill="none"
                  stroke="#facc15"
                  stroke-width="3.5"
                  stroke-linecap="round"
                />
                <path
                  d="M84 82 C104 68, 104 32, 86 14 M92 72 C100 66, 102 58, 96 52 M96 54 C104 48, 104 38, 96 32 M92 34 C98 28, 96 20, 88 16"
                  fill="none"
                  stroke="#facc15"
                  stroke-width="3.5"
                  stroke-linecap="round"
                />
              </svg>
              <span class="podium-rank-num">{{ slot.rank }}</span>
            </div>
            <div class="podium-base-curve" />
          </div>
        </article>
      </div>

      <!-- Co-Champions Split Pedestals -->
      <div v-else class="spotlight-honorees is-chop">
        <article
          v-for="(h, idx) in summary.honorees"
          :key="`${h.roleLabel}-${h.playerName}`"
          class="honoree-card"
          :class="`tone-${h.tone}`"
          :style="{ '--delay': `${idx * 110}ms` }"
        >
          <div class="honoree-role">
            <span v-if="typeof h.seed === 'number'" class="honoree-seed">#{{ h.seed }}</span>
            <span>{{ h.roleLabel }}</span>
          </div>
          <div class="honoree-name">{{ h.playerName }}</div>
          <div v-if="h.amount !== null && h.amount > 0" class="honoree-amount">
            ${{ h.amount.toLocaleString() }}
          </div>
        </article>
      </div>

      <div class="spotlight-footer">
        <span class="fomo-cta">See you at the next tournament! Scan the QR code to join.</span>
        <button type="button" class="btn-dismiss-spotlight" @click="emit('dismiss')">
          <LayoutGrid :size="16" />
          <span>View Tables</span>
        </button>
      </div>
    </div>
  </section>
</template>
