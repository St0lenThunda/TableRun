/**
 * @file shotClockStore.ts
 * @description Pinia store coordinating global shot clock visibility, active match binding,
 * and referee timer launcher across the tournament director dashboard.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Match } from '../types/bracket';

export const useShotClockStore = defineStore('shotClock', () => {
  const isOpen = ref(false);
  const activeMatch = ref<Match | null>(null);
  const activeTableName = ref<string | null>(null);

  /**
   * Opens the shot clock overlay, optionally bound to an active match and venue table.
   */
  function openClock(match?: Match | null, tableName?: string | null): void {
    activeMatch.value = match ?? null;
    activeTableName.value = tableName ?? match?.tableName ?? null;
    isOpen.value = true;
  }

  /**
   * Closes the shot clock overlay.
   */
  function closeClock(): void {
    isOpen.value = false;
  }

  /**
   * Toggles shot clock visibility.
   */
  function toggleClock(match?: Match | null, tableName?: string | null): void {
    if (isOpen.value) {
      closeClock();
    } else {
      openClock(match, tableName);
    }
  }

  return {
    isOpen,
    activeMatch,
    activeTableName,
    openClock,
    closeClock,
    toggleClock,
  };
});
