/**
 * @file swarmReportEngine.test.ts
 * @description Unit tests for swarmReportEngine.ts ending report builder and edge-case presets.
 */

import { describe, it, expect } from 'vitest';
import {
  buildSwarmEndingReport,
  formatVirtualDuration,
  EDGE_CASE_PRESETS,
} from '../swarmReportEngine';
import { createSimulationContext } from '../core/simulationContext';
import { createVenueEnvironment } from '../environment/venueEnvironment';

describe('swarmReportEngine', () => {
  it('formats virtual durations cleanly', () => {
    expect(formatVirtualDuration(0)).toBe('0s');
    expect(formatVirtualDuration(45_000)).toBe('45s');
    expect(formatVirtualDuration(125_000)).toBe('2m 5s');
    expect(formatVirtualDuration(3_665_000)).toBe('1h 1m 5s');
  });

  it('builds idle report when context is null and completed report after events execute', () => {
    const idle = buildSwarmEndingReport(null, 'single_elimination', 42, 'IDLE');
    expect(idle.status).toBe('IDLE');
    expect(idle.eventsProcessed).toBe(0);

    const ctx = createSimulationContext({ seed: 99 });
    const venue = createVenueEnvironment({ id: 'v1', name: 'Hall', tableCount: 1 });
    ctx.registerVenue(venue);
    ctx.scheduleAfter(1000, {
      id: 'e1',
      type: 'TABLE_MAINTENANCE_START',
      targetId: venue.tables[0].id,
      sourceId: 'edge-debugger',
      payload: { reason: 'Test' },
    });
    ctx.step();

    const report = buildSwarmEndingReport(ctx, 'double_elimination', 99, 'COMPLETED');
    expect(report.status).toBe('COMPLETED');
    expect(report.eventsProcessed).toBe(1);
    expect(report.maintenanceCount).toBe(1);
    expect(report.tableCount).toBe(1);
    expect(report.eventTypeCounts.TABLE_MAINTENANCE_START).toBe(1);
    expect(EDGE_CASE_PRESETS.length).toBeGreaterThanOrEqual(4);
  });
});
