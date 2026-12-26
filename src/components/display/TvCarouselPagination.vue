<script setup lang="ts">
/**
 * @file TvCarouselPagination.vue
 * @description Overhead Bar TV carousel navigation bar for 2-Up Jumbo table view.
 * Displays current active page dots, countdown progress bar, pause status pill,
 * and layout mode switcher (2-Up vs Grid).
 */

import { useDisplayStore } from '../../stores/displayStore';
import { useAppI18n } from '../../i18n';
import { Play, Pause, ChevronLeft, ChevronRight, LayoutGrid, Columns } from 'lucide-vue-next';

defineProps<{
  currentPage: number;
  totalPages: number;
  tableRangeLabel: string;
  rotationProgress: number;
  isRotationActive: boolean;
}>();

const emit = defineEmits<{
  (e: 'next'): void;
  (e: 'prev'): void;
  (e: 'go-to', pageIndex: number): void;
}>();

const { t } = useAppI18n();
const displayStore = useDisplayStore();
</script>

<template>
  <div class="tv-carousel-pagination-bar">
    <!-- Left: Prev / Next Buttons & Page Range -->
    <div class="tv-carousel-left">
      <button
        v-if="totalPages > 1 && displayStore.tvTableLayout === 'PAGED_2'"
        type="button"
        class="tv-carousel-nav-btn"
        :title="t('display.previousTablesTitle')"
        :aria-label="t('display.previousTables')"
        @click="emit('prev')"
      >
        <ChevronLeft :size="16" />
      </button>

      <span class="tv-carousel-range-label">{{ tableRangeLabel }}</span>

      <button
        v-if="totalPages > 1 && displayStore.tvTableLayout === 'PAGED_2'"
        type="button"
        class="tv-carousel-nav-btn"
        :title="t('display.nextTablesTitle')"
        :aria-label="t('display.nextTables')"
        @click="emit('next')"
      >
        <ChevronRight :size="16" />
      </button>
    </div>

    <!-- Center: Page Dots & Countdown Progress -->
    <div v-if="displayStore.tvTableLayout === 'PAGED_2' && totalPages > 1" class="tv-carousel-center">
      <div class="tv-carousel-dots">
        <button
          v-for="pageIdx in totalPages"
          :key="pageIdx"
          type="button"
          class="tv-carousel-dot-btn"
          :class="{ active: currentPage === pageIdx - 1 }"
          :title="t('display.jumpToPage', { page: pageIdx })"
          :aria-label="t('display.jumpToPage', { page: pageIdx })"
          @click="emit('go-to', pageIdx - 1)"
        >
          <span class="tv-dot-indicator"></span>
        </button>
      </div>

      <!-- 7-Second Fluid Countdown Bar -->
      <div class="tv-carousel-progress-track">
        <div
          class="tv-carousel-progress-fill"
          :style="{ width: `${rotationProgress * 100}%` }"
        ></div>
      </div>
    </div>

    <!-- Right: Pause / Resume & Layout Mode Toggle -->
    <div class="tv-carousel-right">
      <!-- Pause / Resume Pill -->
      <button
        v-if="totalPages > 1 && displayStore.tvTableLayout === 'PAGED_2'"
        type="button"
        class="tv-carousel-pill-btn"
        :class="{ 'is-paused': displayStore.isTvRotationPaused }"
        :title="displayStore.isTvRotationPaused ? t('display.resumeRotationTitle') : t('display.pauseRotationTitle')"
        @click="displayStore.toggleTvRotationPause()"
      >
        <Play v-if="displayStore.isTvRotationPaused" :size="12" />
        <Pause v-else :size="12" />
        <span>{{ displayStore.isTvRotationPaused ? t('common.paused').toUpperCase() : t('display.rotationIntervalShort') }}</span>
      </button>

      <!-- Layout Mode Toggle (2-Up vs Grid) -->
      <button
        type="button"
        class="tv-carousel-pill-btn layout-btn"
        :title="displayStore.tvTableLayout === 'PAGED_2' ? t('display.switchLayoutToGrid') : t('display.switchLayoutToTwoUp')"
        @click="displayStore.toggleTvTableLayout()"
      >
        <Columns v-if="displayStore.tvTableLayout === 'PAGED_2'" :size="13" />
        <LayoutGrid v-else :size="13" />
        <span>{{ displayStore.tvTableLayout === 'PAGED_2' ? t('display.layoutTwoUp') : t('display.layoutGrid') }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.tv-carousel-pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 16px;
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-family: inherit;
  z-index: 20;
  gap: 12px;
}

.tv-carousel-left,
.tv-carousel-center,
.tv-carousel-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tv-carousel-nav-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tv-carousel-nav-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.tv-carousel-range-label {
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.tv-carousel-dots {
  display: flex;
  gap: 6px;
  align-items: center;
}

.tv-carousel-dot-btn {
  background: transparent;
  border: none;
  padding: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
}

.tv-dot-indicator {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.25);
  transition: all 0.2s ease;
}

.tv-carousel-dot-btn.active .tv-dot-indicator {
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
  transform: scale(1.25);
}

.tv-carousel-progress-track {
  width: 90px;
  height: 4px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 2px;
  overflow: hidden;
}

.tv-carousel-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #38bdf8, #818cf8);
  border-radius: 2px;
  transition: width 0.1s linear;
}

.tv-carousel-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 0 10px;
  border-radius: 6px;
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tv-carousel-pill-btn:hover {
  background: rgba(51, 65, 85, 0.9);
  color: #fff;
}

.tv-carousel-pill-btn.is-paused {
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(245, 158, 11, 0.5);
  color: #fbbf24;
}

.tv-carousel-pill-btn.layout-btn {
  background: rgba(59, 130, 246, 0.15);
  border-color: rgba(59, 130, 246, 0.35);
  color: #60a5fa;
}
</style>
