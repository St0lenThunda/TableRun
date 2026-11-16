/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/swarmFloorVisualizer.test.ts
 * Description: Unit & SSR test suite for SwarmFloorVisualizer 2D pool hall overhead visualizer.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useSwarmStore } from '../../../stores/swarmStore';
import SwarmFloorVisualizer from '../SwarmFloorVisualizer.vue';

describe('SwarmFloorVisualizer Architectural & Floorplan Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('Table Geometry & Footprints', () => {
    it('provides computed table list from swarmStore context', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 4 });

      expect(store.activeTables).toHaveLength(4);
      expect(store.activeTables[0].size).toBe('9ft');
      expect(store.activeTables[0].status).toBe('AVAILABLE');
    });

    it('exposes venue fleet with capacity and acoustic ambient noise', async () => {
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });

      expect(store.venueFleet.length).toBeGreaterThanOrEqual(1);
      const primaryVenue = store.venueFleet[0];
      expect(primaryVenue.ambientNoiseDb).toBeGreaterThanOrEqual(45);
      expect(primaryVenue.ambientNoiseDb).toBeLessThanOrEqual(105);
    });
  });

  describe('SSR Floorplan Markup Rendering', () => {
    it('renders pool hall overhead floorplan, ASTP badge, and clock chip', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 4 });

      const app = createSSRApp(SwarmFloorVisualizer);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('swarm-floor-visualizer');
      expect(html).toContain('Pool Hall Floorplan');
      expect(html).toContain('ASTP');
      expect(html).toContain('Another Stolen Thunda Product');
      expect(html).toContain('VIRTUAL CLOCK');
      expect(html).toContain('Room Capacity');
      expect(html).toContain('Ambient Acoustics');
    });

    it('renders 2D table geometries with 6 pocket cutouts and felt markings', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 2 });

      const app = createSSRApp(SwarmFloorVisualizer);
      app.use(pinia);
      const html = await renderToString(app);

      // 6 pocket cutouts
      expect(html).toContain('pocket pocket-tl');
      expect(html).toContain('pocket pocket-tc');
      expect(html).toContain('pocket pocket-tr');
      expect(html).toContain('pocket pocket-bl');
      expect(html).toContain('pocket pocket-bc');
      expect(html).toContain('pocket pocket-br');

      // Table felt markings
      expect(html).toContain('felt-markings');
      expect(html).toContain('head-string');
      expect(html).toContain('foot-spot');

      // Table inspection buttons
      expect(html).toContain('btn-inspect-table');
      expect(html).toContain('Inspect table details');
    });

    it('renders cloth wear degradation progress bar on table cards', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 1 });

      const app = createSSRApp(SwarmFloorVisualizer);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('cloth-wear-block');
      expect(html).toContain('Cloth Felt');
      expect(html).toContain('cloth-wear-track');
      expect(html).toContain('cloth-wear-fill');
    });

    it('renders empty state message when no tables registered in fleet', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      store.resetSimulation();

      const app = createSSRApp(SwarmFloorVisualizer);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('No active tables registered');
    });
  });
});
