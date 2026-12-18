<script setup lang="ts">
/**
 * @file BracketZoomControls.vue
 * @description Floating poolside zoom dock for the bracket canvas (`-`, `100%`, `+`, `Fit`).
 * All interactive buttons meet the 44x44px minimum touch target standard.
 */

import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-vue-next';

defineProps<{
  scale: number;
}>();

const emit = defineEmits<{
  (e: 'zoom-in'): void;
  (e: 'zoom-out'): void;
  (e: 'reset'): void;
  (e: 'fit'): void;
}>();
</script>

<template>
  <div class="bracket-zoom-dock" role="group" aria-label="Bracket Zoom Controls">
    <button
      type="button"
      class="zoom-btn"
      title="Zoom Out"
      aria-label="Zoom Out"
      @click="emit('zoom-out')"
    >
      <ZoomOut :size="16" />
    </button>

    <button
      type="button"
      class="zoom-btn zoom-readout"
      title="Reset Zoom to 100%"
      @click="emit('reset')"
    >
      {{ Math.round(scale * 100) }}%
    </button>

    <button
      type="button"
      class="zoom-btn"
      title="Zoom In"
      aria-label="Zoom In"
      @click="emit('zoom-in')"
    >
      <ZoomIn :size="16" />
    </button>

    <button
      type="button"
      class="zoom-btn"
      title="Fit Bracket to Screen"
      aria-label="Fit Bracket to Screen"
      @click="emit('fit')"
    >
      <Maximize2 :size="15" />
    </button>
  </div>
</template>

<style scoped>
.bracket-zoom-dock {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 25;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.35);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.zoom-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.zoom-btn:hover {
  background: rgba(56, 189, 248, 0.16);
  color: #ffffff;
}

.zoom-readout {
  min-width: 50px;
  color: #38bdf8;
}
</style>
