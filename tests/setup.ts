/**
 * @file tests/setup.ts
 * @description Global Vitest setup providing an in-memory IndexedDB polyfill via fake-indexeddb
 * and resetting Dexie tables after tests when real timers are active.
 */
import 'fake-indexeddb/auto';
import { afterEach, vi } from 'vitest';
import { db } from '../src/db';

afterEach(async () => {
  if (vi.isFakeTimers()) return;
  try {
    if (db.isOpen()) {
      await Promise.all(db.tables.map((t) => t.clear()));
    }
  } catch {
    // Ignore if a test intentionally mocks or closes Dexie
  }
});
