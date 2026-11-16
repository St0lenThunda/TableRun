/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/swarmStatsInspector.test.ts
 * Description: Unit & SSR test suite for SwarmStatsInspector component and data bindings.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useSwarmStore } from '../../../stores/swarmStore';
import SwarmStatsInspector from '../SwarmStatsInspector.vue';
import {
  formatFargoTier,
  formatUsd,
  formatDurationMs,
  formatPercentage,
  formatStaminaStatus,
  formatTiltStatus,
} from '../swarmFormatting';

describe('SwarmStatsInspector Component & Telemetry Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('Pure Presentation Formatting (Zero Component Math)', () => {
    it('resolves Fargo tiers correctly across rating spectrum', () => {
      expect(formatFargoTier(800)).toBe('Grandmaster');
      expect(formatFargoTier(750)).toBe('Grandmaster');
      expect(formatFargoTier(700)).toBe('Master');
      expect(formatFargoTier(600)).toBe('Advanced');
      expect(formatFargoTier(500)).toBe('Intermediate');
      expect(formatFargoTier(400)).toBe('Novice');
    });

    it('formats USD currency with dollar sign and commas', () => {
      expect(formatUsd(1500)).toBe('$1,500');
      expect(formatUsd(0)).toBe('$0');
      expect(formatUsd(250000)).toBe('$250,000');
    });

    it('formats millisecond durations into human readable strings', () => {
      expect(formatDurationMs(65000)).toBe('1m 5s');
      expect(formatDurationMs(0)).toBe('0m 0s');
      expect(formatDurationMs(3600000)).toBe('60m 0s');
    });

    it('formats percentages correctly', () => {
      expect(formatPercentage(0.75)).toBe('75%');
      expect(formatPercentage(1.0)).toBe('100%');
      expect(formatPercentage(0.0)).toBe('0%');
    });

    it('formats stamina fatigue statuses', () => {
      expect(formatStaminaStatus(0.2)).toContain('Fatigue Impairment');
      expect(formatStaminaStatus(0.5)).toContain('Mild Fatigue');
      expect(formatStaminaStatus(0.9)).toContain('Peak Energy');
    });

    it('formats psychological tilt statuses', () => {
      expect(formatTiltStatus(0.8)).toContain('ON TILT');
      expect(formatTiltStatus(0.4)).toContain('Pressurized');
      expect(formatTiltStatus(0.1)).toContain('Composed');
    });
  });

  describe('Inspector Reactive State Management', () => {
    it('manages open/close state and tab selection via swarmStore', () => {
      const store = useSwarmStore();
      expect(store.isInspectorOpen).toBe(false);

      store.openInspector('TABLE', 'tbl-1');
      expect(store.isInspectorOpen).toBe(true);
      expect(store.selectedInspectorTab).toBe('TABLE');
      expect(store.selectedEntityId).toBe('tbl-1');

      store.closeInspector();
      expect(store.isInspectorOpen).toBe(false);
    });

    it('switches between all 4 supported tabs', () => {
      const store = useSwarmStore();
      store.openInspector('AGENT');
      expect(store.selectedInspectorTab).toBe('AGENT');

      store.selectedInspectorTab = 'TABLE';
      expect(store.selectedInspectorTab).toBe('TABLE');

      store.selectedInspectorTab = 'FORMAT';
      expect(store.selectedInspectorTab).toBe('FORMAT');

      store.selectedInspectorTab = 'MONTE_CARLO';
      expect(store.selectedInspectorTab).toBe('MONTE_CARLO');
    });
  });

  describe('SSR Component Markup Rendering', () => {
    it('renders empty when inspector is closed', async () => {
      const store = useSwarmStore();
      store.isInspectorOpen = false;

      const app = createSSRApp(SwarmStatsInspector);
      app.use(createPinia());
      const html = await renderToString(app);

      // In SSR without Teleport target, or when v-if is false, nothing is rendered
      expect(html).not.toContain('Simulation Entity Telemetry');
    });

    it('renders dialog markup with ASTP badge and tabs when inspector is open', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.openInspector('AGENT');

      const app = createSSRApp(SwarmStatsInspector);
      app.use(pinia);
      const ctx: { teleports?: Record<string, string> } = {};
      const html = await renderToString(app, ctx);
      const bodyHtml = (ctx.teleports?.body ?? '') + html;

      expect(bodyHtml).toContain('role="dialog"');
      expect(bodyHtml).toContain('aria-label="Swarm Stats Inspector"');
      expect(bodyHtml).toContain('⚡ ASTP • Swarm Inspector');
      expect(bodyHtml).toContain('⚡ ASTP • Another Stolen Thunda Product');
      expect(bodyHtml).toContain('role="tablist"');
      expect(bodyHtml).toContain('Agent');
      expect(bodyHtml).toContain('Table');
      expect(bodyHtml).toContain('Format');
      expect(bodyHtml).toContain('Monte Carlo');
    });

    it('renders agent Fargo and stamina meter when open on AGENT tab', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.openInspector('AGENT');

      const app = createSSRApp(SwarmStatsInspector);
      app.use(pinia);
      const ctx: { teleports?: Record<string, string> } = {};
      const html = await renderToString(app, ctx);
      const bodyHtml = (ctx.teleports?.body ?? '') + html;

      expect(bodyHtml).toContain('FargoRate Rating');
      expect(bodyHtml).toContain('Stamina Meter');
      expect(bodyHtml).toContain('Psychological Tilt Gauge');
      expect(bodyHtml).toContain('Player 1');
    });

    it('renders table details when open on TABLE tab', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.openInspector('TABLE', 'tbl-1');

      const app = createSSRApp(SwarmStatsInspector);
      app.use(pinia);
      const ctx: { teleports?: Record<string, string> } = {};
      const html = await renderToString(app, ctx);
      const bodyHtml = (ctx.teleports?.body ?? '') + html;

      expect(bodyHtml).toContain('Table 1');
      expect(bodyHtml).toContain('Cloth Degradation');
      expect(bodyHtml).toContain('Active Fixture');
    });

    it('renders Monte Carlo trigger buttons when no sweep executed yet', async () => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const store = useSwarmStore();
      await store.initSimulation({ seed: 42 });
      store.openInspector('MONTE_CARLO');

      const app = createSSRApp(SwarmStatsInspector);
      app.use(pinia);
      const ctx: { teleports?: Record<string, string> } = {};
      const html = await renderToString(app, ctx);
      const bodyHtml = (ctx.teleports?.body ?? '') + html;

      expect(bodyHtml).toContain('No Monte Carlo Sweep Executed');
      expect(bodyHtml).toContain('Run 100 Iterations');
      expect(bodyHtml).toContain('Run 1,000 Iterations');
    });
  });
});

