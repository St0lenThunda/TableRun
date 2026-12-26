<script setup lang="ts">
/**
 * @file MobileRoundNavigator.vue
 * @description Floating pill-bar for mobile touch devices to quickly glide between tournament rounds.
 * Prevents tedious multi-screen swiping in large 16, 32, and 64 player brackets.
 */

import type { BracketRound } from '../../types/bracket';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

defineProps<{
  rounds: BracketRound[];
}>();

defineEmits<{
  (e: 'jumpToRound', index: number): void;
}>();

/**
 * Condenses verbose round titles into sleek mobile pill abbreviations.
 * E.g. "Round 1" -> "R1", "Winners Round 3" -> "W3", "Losers Round 4" -> "L4"
 */
function formatRoundLabel(name: string): string {
  const w = t('bracket.mobileNav.winnersShort');
  const l = t('bracket.mobileNav.losersShort');
  const r = t('bracket.mobileNav.roundShort');
  return name
    .replace(/Winners\s*Round\s*/i, w)
    .replace(/Losers\s*Round\s*/i, l)
    .replace(/Round\s*/i, r)
    .replace(/Winners\s*/i, `${w} `)
    .replace(/Losers\s*/i, `${l} `);
}
</script>

<template>
  <div
    v-if="rounds.length > 2"
    class="mobile-round-bar"
    role="navigation"
    :aria-label="t('bracket.mobileNav.ariaLabel')"
  >
    <button
      v-for="(round, idx) in rounds"
      :key="`nav-${round.bracketType}-${round.round}`"
      type="button"
      class="round-nav-pill"
      @click="$emit('jumpToRound', idx)"
    >
      {{ formatRoundLabel(round.name) }}
    </button>
  </div>
</template>

<style scoped>
.mobile-round-bar {
  display: none;
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(10, 15, 26, 0.9);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  padding: 3px 6px;
  gap: 4px;
  z-index: 25;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.6);
  max-width: calc(100vw - 32px);
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.round-nav-pill {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.round-nav-pill:hover,
.round-nav-pill:active {
  background: rgba(6, 182, 212, 0.2);
  color: #38bdf8;
}

@media (max-width: 768px), (max-height: 500px) {
  .mobile-round-bar {
    display: flex;
  }
}
</style>
