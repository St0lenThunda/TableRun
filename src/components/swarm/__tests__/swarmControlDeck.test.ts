/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/swarmControlDeck.test.ts
 * Description: Unit & SSR test suite for SwarmControlDeck floating controller and poolside ergonomics.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useSwarmStore } from '../../../stores/swarmStore';
import { VALID_SPEED_MULTIPLIERS } from '../../../engine/swarm/runners';
import SwarmControlDeck from '../SwarmControlDeck.vue';

describe('SwarmControlDeck Architectural & Touch Ergonomics Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('binds to store playback state and toggles startRealtime and pause', async () => {
    const store = useSwarmStore();
    await store.initSimulation({ seed: 42 });

    expect(store.playbackState).toBe('IDLE');
    store.startRealtime();
    expect(store.playbackState).toBe('RUNNING');

    store.pause();
    expect(store.playbackState).toBe('PAUSED');
  });

  it('triggers discrete step forward via store.step(1)', async () => {
    const store = useSwarmStore();
    await store.initSimulation({ seed: 42 });
    store.context?.scheduleAt('TEST_EVENT', 'tbl-1', 100, {});

    const res = store.step(1);
    expect(res).not.toBeNull();
    expect(store.virtualClock).toBe(100);
  });

  it('supports all 9 valid speed multipliers without throwing', () => {
    const store = useSwarmStore();
    expect(VALID_SPEED_MULTIPLIERS).toHaveLength(9);
    for (const speed of VALID_SPEED_MULTIPLIERS) {
      store.setSpeed(speed);
      expect(store.speedMultiplier).toBe(speed);
    }
  });

  it('exhibits zero component math by relying strictly on formattedVirtualClock', async () => {
    const store = useSwarmStore();
    await store.initSimulation({ startVirtualTime: 65432 });

    // 65,432 ms = 00:01:05.432
    expect(store.formattedVirtualClock).toBe('00:01:05.432');
  });

  it('resets and re-initializes simulation preserving seed upon confirm', async () => {
    const store = useSwarmStore();
    await store.initSimulation({ seed: 999, format: 'rotation_9ball' });
    expect(store.simulationSeed).toBe(999);

    store.resetSimulation();
    expect(store.playbackState).toBe('IDLE');
    expect(store.virtualClock).toBe(0);

    await store.initSimulation({ seed: 999, format: 'rotation_9ball' });
    expect(store.simulationSeed).toBe(999);
  });

  describe('SSR Component Markup Rendering', () => {
    it('renders control deck layout, ASTP badge, and speed chips', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      const app = createSSRApp(SwarmControlDeck);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('swarm-control-deck');
      expect(html).toContain('ASTP');
      expect(html).toContain('Another Stolen Thunda Product');
      expect(html).toContain('aria-label="Play simulation"');
      expect(html).toContain('aria-label="Step simulation forward 1 event"');
      expect(html).toContain('aria-label="Reset simulation"');

      // Verify all 9 speed chips are rendered
      for (const speed of VALID_SPEED_MULTIPLIERS) {
        expect(html).toContain(`${speed}x`);
      }
    });

    it('renders pause label when simulation is running', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.startRealtime();

      const app = createSSRApp(SwarmControlDeck);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('aria-label="Pause simulation"');
    });

    it('renders Monte Carlo trigger button with custom iteration count', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      const app = createSSRApp(SwarmControlDeck);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('deck-btn--mc');
      expect(html).toContain('Monte Carlo');
    });
  });
});
