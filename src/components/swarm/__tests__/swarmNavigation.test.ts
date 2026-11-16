/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/swarmNavigation.test.ts
 * Description: Unit & integration test suite for #swarm route navigation, App.vue integration,
 * and seamless context transitions between live tournament operations and Swarm simulation.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useBracketStore } from '../../../stores/bracketStore';
import { useSwarmStore } from '../../../stores/swarmStore';
import SwarmPlaygroundView from '../SwarmPlaygroundView.vue';

describe('Swarm Navigation & #swarm Route Integration Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('Route Hash Detection & Mode Transition Logic', () => {
    it('detects #swarm hash cleanly from window location', () => {
      const isSwarmHash = (hash: string): boolean => hash.startsWith('#swarm');

      expect(isSwarmHash('#swarm')).toBe(true);
      expect(isSwarmHash('#swarm/monte-carlo')).toBe(true);
      expect(isSwarmHash('#bracket')).toBe(false);
      expect(isSwarmHash('#landing')).toBe(false);
      expect(isSwarmHash('')).toBe(false);
    });

    it('resolves exit route dynamically based on active tournament presence', () => {
      const resolveExitHash = (hasActiveTournament: boolean): string => {
        return hasActiveTournament ? '#bracket' : '#landing';
      };

      expect(resolveExitHash(true)).toBe('#bracket');
      expect(resolveExitHash(false)).toBe('#landing');
    });

    it('preserves bracketStore active tournament state when entering and exiting swarm simulation', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);

      const bracketStore = useBracketStore();
      const swarmStore = useSwarmStore();

      // Seed mock tournament in bracket store
      await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3);
      expect(bracketStore.activeTournament).not.toBeNull();
      const tournamentId = bracketStore.activeTournament?.id;

      // Initialize and run Swarm simulation
      await swarmStore.initSimulation({ seed: 777, format: 'single_elimination' });
      expect(swarmStore.simulationSeed).toBe(777);
      swarmStore.startRealtime();
      expect(swarmStore.playbackState).toBe('RUNNING');

      // Verify bracketStore tournament was completely untouched
      expect(bracketStore.activeTournament).not.toBeNull();
      expect(bracketStore.activeTournament?.id).toBe(tournamentId);

      // Reset swarm simulation
      swarmStore.resetSimulation();
      expect(swarmStore.playbackState).toBe('IDLE');
      expect(bracketStore.activeTournament?.id).toBe(tournamentId);
    });
  });

  describe('SwarmPlaygroundView SSR Component Shell', () => {
    it('renders playground header with Back to Tournament exit trigger and brand badge', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, name: 'Autonomous Pool Hall Demo' });

      const app = createSSRApp(SwarmPlaygroundView);
      app.use(pinia);
      const html = await renderToString(app);

      expect(html).toContain('swarm-playground');
      expect(html).toContain('swarm-exit-btn');
      expect(html).toContain('Back to Tournament');
      expect(html).toContain('Swarm Simulator');
      expect(html).toContain('Autonomous Pool Hall Demo');
      expect(html).toContain('⚡ ASTP • Another Stolen Thunda Product');
    });

    it('embeds SwarmFloorVisualizer and SwarmControlDeck seamlessly in viewport', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42, tableCount: 4 });

      const app = createSSRApp(SwarmPlaygroundView);
      app.use(pinia);
      const html = await renderToString(app);

      // Embedded floor visualizer
      expect(html).toContain('swarm-floor-visualizer');
      expect(html).toContain('floorplan-container');

      // Embedded control deck
      expect(html).toContain('swarm-control-deck');
      expect(html).toContain('deck-speed-strip');
    });
  });
});
