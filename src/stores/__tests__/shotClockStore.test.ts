/**
 * @file shotClockStore.test.ts
 * @description Unit tests for useShotClockStore overlay and match binding actions.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useShotClockStore } from '../shotClockStore';
import type { Match } from '../../types/bracket';

describe('useShotClockStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('opens, closes, and toggles clock with optional match and table binding', () => {
    const store = useShotClockStore();
    expect(store.isOpen).toBe(false);
    expect(store.activeMatch).toBeNull();
    expect(store.activeTableName).toBeNull();

    const match = { id: 'm1', tableName: 'Table 4' } as unknown as Match;
    store.openClock(match);
    expect(store.isOpen).toBe(true);
    expect(store.activeMatch?.id).toBe('m1');
    expect(store.activeTableName).toBe('Table 4');

    store.toggleClock();
    expect(store.isOpen).toBe(false);

    store.toggleClock(null, 'TV Table 1');
    expect(store.isOpen).toBe(true);
    expect(store.activeTableName).toBe('TV Table 1');

    store.closeClock();
    expect(store.isOpen).toBe(false);
  });
});
