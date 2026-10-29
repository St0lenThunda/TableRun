/**
 * @file useTvTableCarousel.ts
 * @description Composable governing the 2-table overhead Bar TV carousel rotation.
 * In 2-Up Jumbo layout mode, chunks venue tables into pairs and rotates them
 * on a 7-second interval with smooth CSS transitions, manual remote cycling,
 * and spacebar pause/resume functionality.
 */

import { ref, computed, watch, onMounted, onUnmounted, getCurrentInstance, type Ref, type ComputedRef } from 'vue';
import type { BilliardTable } from '../db';
import { useDisplayStore } from '../stores/displayStore';

export interface UseTvTableCarouselOptions {
  /** Number of tables visible simultaneously (default: 2) */
  pageSize?: number;
  /** Milliseconds between automatic table rotations (default: 7000ms) */
  rotationIntervalMs?: number;
}

export function useTvTableCarousel(
  tables: Ref<BilliardTable[]> | ComputedRef<BilliardTable[]>,
  options: UseTvTableCarouselOptions = {}
) {
  const displayStore = useDisplayStore();
  const pageSize = options.pageSize ?? 2;
  const rotationIntervalMs = options.rotationIntervalMs ?? 7000;

  const currentPage = ref<number>(0);
  const pageDirection = ref<'next' | 'prev'>('next');
  /** Progress through current 7s interval from 0.0 to 1.0 */
  const rotationProgress = ref<number>(0);

  let intervalTimer: ReturnType<typeof setInterval> | null = null;
  let progressTimer: ReturnType<typeof setInterval> | null = null;
  const PROGRESS_TICK_MS = 100;

  /**
   * Total number of 2-table pages.
   */
  const totalPages = computed<number>(() => {
    if (!tables.value || tables.value.length === 0) return 1;
    return Math.max(1, Math.ceil(tables.value.length / pageSize));
  });

  /**
   * Active pair of tables to display in 2-Up Jumbo mode.
   */
  const visibleTables = computed<BilliardTable[]>(() => {
    if (!tables.value || tables.value.length === 0) return [];
    // In GRID_ALL mode, return all tables
    if (displayStore.tvTableLayout === 'GRID_ALL') {
      return tables.value;
    }
    const start = currentPage.value * pageSize;
    return tables.value.slice(start, start + pageSize);
  });

  /**
   * Whether rotation is currently running.
   */
  const isRotationActive = computed<boolean>(() => {
    return (
      tables.value.length > pageSize &&
      displayStore.tvTableLayout === 'PAGED_2' &&
      !displayStore.isTvRotationPaused
    );
  });

  /**
   * Human-readable table range label (e.g. "Tables 1-2 of 6").
   */
  const tableRangeLabel = computed<string>(() => {
    if (tables.value.length === 0) return 'No Tables';
    if (displayStore.tvTableLayout === 'GRID_ALL') {
      return `All ${tables.value.length} Tables`;
    }
    const start = currentPage.value * pageSize + 1;
    const end = Math.min(tables.value.length, (currentPage.value + 1) * pageSize);
    return `Tables ${start}-${end} of ${tables.value.length}`;
  });

  /**
   * Advances to the next 2-table page.
   */
  function nextPage(): void {
    pageDirection.value = 'next';
    currentPage.value = (currentPage.value + 1) % totalPages.value;
    resetProgress();
  }

  /**
   * Returns to the previous 2-table page.
   */
  function prevPage(): void {
    pageDirection.value = 'prev';
    currentPage.value = (currentPage.value - 1 + totalPages.value) % totalPages.value;
    resetProgress();
  }

  /**
   * Jumps directly to a specific 2-table page index.
   */
  function goToPage(pageIndex: number): void {
    if (pageIndex < 0 || pageIndex >= totalPages.value) return;
    pageDirection.value = pageIndex >= currentPage.value ? 'next' : 'prev';
    currentPage.value = pageIndex;
    resetProgress();
  }

  /**
   * Resets the timer countdown progress back to 0.
   */
  function resetProgress(): void {
    rotationProgress.value = 0;
  }

  /**
   * Starts rotation timers.
   */
  function startTimers(): void {
    stopTimers();
    if (!isRotationActive.value) return;

    resetProgress();

    // Increment progress bar every 100ms
    progressTimer = setInterval(() => {
      if (!isRotationActive.value) return;
      const step = PROGRESS_TICK_MS / rotationIntervalMs;
      rotationProgress.value = Math.min(1, rotationProgress.value + step);
    }, PROGRESS_TICK_MS);

    // Advance page every 7000ms
    intervalTimer = setInterval(() => {
      if (isRotationActive.value) {
        nextPage();
      }
    }, rotationIntervalMs);
  }

  /**
   * Stops rotation timers.
   */
  function stopTimers(): void {
    if (intervalTimer !== null) {
      clearInterval(intervalTimer);
      intervalTimer = null;
    }
    if (progressTimer !== null) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
  }

  // Watch for active state or table length changes
  watch(
    () => [isRotationActive.value, totalPages.value],
    ([active, pages]) => {
      if (currentPage.value >= (pages as number)) {
        currentPage.value = 0;
      }
      if (active) {
        startTimers();
      } else {
        stopTimers();
      }
    },
    { immediate: true }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      if (isRotationActive.value) {
        startTimers();
      }
    });

    onUnmounted(() => {
      stopTimers();
    });
  }

  return {
    currentPage,
    totalPages,
    visibleTables,
    pageDirection,
    rotationProgress,
    isRotationActive,
    tableRangeLabel,
    nextPage,
    prevPage,
    goToPage,
    startTimers,
    stopTimers,
  };
}
