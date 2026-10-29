/**
 * @file useTvTableCarousel.test.ts
 * @description Unit tests for the 2-table Bar TV carousel composable.
 * Validates 2-table paging, 7-second rotation cycles, manual remote navigation,
 * spacebar pause toggling, and GRID_ALL fallback modes.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ref } from 'vue';
import { setActivePinia, createPinia } from 'pinia';
import { useTvTableCarousel } from '../useTvTableCarousel';
import { useDisplayStore } from '../../stores/displayStore';
import type { BilliardTable } from '../../db';

describe('useTvTableCarousel Composable', () => {
  const mockTables: BilliardTable[] = [
    { id: 'tbl-1', name: 'Table 1', tableNumber: 1, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-2', name: 'Table 2', tableNumber: 2, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-3', name: 'Table 3', tableNumber: 3, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-4', name: 'Table 4', tableNumber: 4, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-5', name: 'Table 5', tableNumber: 5, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
    { id: 'tbl-6', name: 'Table 6', tableNumber: 6, size: '9ft', status: 'AVAILABLE', currentMatchId: null },
  ];

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('chunks 6 tables into 3 pages of 2 tables each', () => {
    const tablesRef = ref(mockTables);
    const { totalPages, visibleTables, tableRangeLabel } = useTvTableCarousel(tablesRef);

    expect(totalPages.value).toBe(3);
    expect(visibleTables.value.length).toBe(2);
    expect(visibleTables.value[0].id).toBe('tbl-1');
    expect(visibleTables.value[1].id).toBe('tbl-2');
    expect(tableRangeLabel.value).toBe('Tables 1-2 of 6');
  });

  it('cycles through pages manually with nextPage and prevPage', () => {
    const tablesRef = ref(mockTables);
    const { currentPage, nextPage, prevPage, visibleTables, tableRangeLabel } = useTvTableCarousel(tablesRef);

    expect(currentPage.value).toBe(0);
    nextPage();
    expect(currentPage.value).toBe(1);
    expect(visibleTables.value[0].id).toBe('tbl-3');
    expect(visibleTables.value[1].id).toBe('tbl-4');
    expect(tableRangeLabel.value).toBe('Tables 3-4 of 6');

    nextPage();
    expect(currentPage.value).toBe(2);
    expect(visibleTables.value[0].id).toBe('tbl-5');
    expect(visibleTables.value[1].id).toBe('tbl-6');
    expect(tableRangeLabel.value).toBe('Tables 5-6 of 6');

    // Wrap around
    nextPage();
    expect(currentPage.value).toBe(0);

    // Prev wrap around
    prevPage();
    expect(currentPage.value).toBe(2);
  });

  it('automatically advances page after 7000ms when rotation is active', () => {
    const tablesRef = ref(mockTables);
    const { currentPage } = useTvTableCarousel(tablesRef, { rotationIntervalMs: 7000 });

    expect(currentPage.value).toBe(0);
    vi.advanceTimersByTime(7000);
    expect(currentPage.value).toBe(1);

    vi.advanceTimersByTime(7000);
    expect(currentPage.value).toBe(2);

    vi.advanceTimersByTime(7000);
    expect(currentPage.value).toBe(0);
  });

  it('halts rotation if tables count is <= 2', () => {
    const tablesRef = ref(mockTables.slice(0, 2));
    const { isRotationActive, currentPage } = useTvTableCarousel(tablesRef);

    expect(isRotationActive.value).toBe(false);
    vi.advanceTimersByTime(14000);
    expect(currentPage.value).toBe(0); // Never rotates
  });

  it('halts rotation when isTvRotationPaused is true (Spacebar pause)', () => {
    const displayStore = useDisplayStore();
    const tablesRef = ref(mockTables);
    const { isRotationActive, currentPage } = useTvTableCarousel(tablesRef);

    expect(isRotationActive.value).toBe(true);
    displayStore.toggleTvRotationPause(true);
    expect(isRotationActive.value).toBe(false);

    vi.advanceTimersByTime(14000);
    expect(currentPage.value).toBe(0); // Paused!

    displayStore.toggleTvRotationPause(false);
    expect(isRotationActive.value).toBe(true);
    vi.advanceTimersByTime(7000);
    expect(currentPage.value).toBe(1);
  });

  it('returns all tables when layout mode is GRID_ALL', () => {
    const displayStore = useDisplayStore();
    const tablesRef = ref(mockTables);
    const { visibleTables, isRotationActive, tableRangeLabel } = useTvTableCarousel(tablesRef);

    displayStore.setTvTableLayout('GRID_ALL');
    expect(isRotationActive.value).toBe(false);
    expect(visibleTables.value.length).toBe(6);
    expect(tableRangeLabel.value).toBe('All 6 Tables');
  });
});
