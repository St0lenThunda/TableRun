<script setup lang="ts">
/**
 * @file BracketConnectors.vue
 * @description SVG overlay component that renders connecting lines between bracket match cards.
 * Displays glowing paths for advanced winners, animated dashed lines for active matches,
 * and subtle connectors for pending rounds.
 */

import type { BracketPath } from '../../composables/useBracketConnectors';

defineProps<{
  paths: BracketPath[];
  width: number;
  height: number;
}>();
</script>

<template>
  <svg
    class="bracket-connectors-overlay"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    aria-hidden="true"
  >
    <defs>
      <!-- Glow filter for advanced winner paths -->
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <!-- Advanced linear gradient for triumphant lines -->
      <linearGradient id="advancedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#06b6d4" />
        <stop offset="100%" stop-color="#38bdf8" />
      </linearGradient>

      <!-- Advanced linear gradient for Losers bracket paths -->
      <linearGradient id="losersGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#d97706" />
        <stop offset="100%" stop-color="#fbbf24" />
      </linearGradient>

      <!-- Live match gradient -->
      <linearGradient id="liveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#10b981" />
        <stop offset="100%" stop-color="#06b6d4" />
      </linearGradient>
    </defs>

    <!-- Path Elements -->
    <path
      v-for="p in paths"
      :key="p.id"
      :d="p.pathD"
      class="bracket-path"
      :class="{
        'is-advanced': p.isAdvanced,
        'is-live': p.isInProgress,
        'is-pending': !p.isAdvanced && !p.isInProgress,
        'path-winners': p.bracketType === 'WINNERS',
        'path-losers': p.bracketType === 'LOSERS',
      }"
      fill="none"
    />
  </svg>
</template>

<style scoped>
.bracket-connectors-overlay {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 3;
}

.bracket-path {
  transition: stroke 0.3s ease, stroke-width 0.3s ease, opacity 0.3s ease;
}

/* Pending match paths: crisp and clearly visible */
.bracket-path.is-pending {
  stroke: rgba(255, 255, 255, 0.25);
  stroke-width: 2px;
}

/* Advanced winner paths: glowing cyan */
.bracket-path.is-advanced {
  stroke: url(#advancedGrad);
  stroke-width: 2.5px;
  filter: url(#glow);
  opacity: 0.95;
}

/* Advanced Losers paths: glowing amber */
.bracket-path.path-losers.is-advanced {
  stroke: url(#losersGrad);
}

/* Dual-bracket focus paths: keep clearly visible */
:global(.focus-winners) .bracket-path.path-losers {
  opacity: 0.65;
}

:global(.focus-losers) .bracket-path.path-winners {
  opacity: 0.65;
}

/* In-progress match paths: animated flowing dashed stroke */
.bracket-path.is-live {
  stroke: url(#liveGrad);
  stroke-width: 2.5px;
  stroke-dasharray: 6, 4;
  animation: dashFlow 1.2s linear infinite;
  filter: url(#glow);
}

@keyframes dashFlow {
  from {
    stroke-dashoffset: 20;
  }
  to {
    stroke-dashoffset: 0;
  }
}
</style>
