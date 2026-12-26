/**
 * @file venueEnvironmentExtra.test.ts
 * @description Extra branch coverage for VenueEnvironmentImpl maintenance, relocation, and snapshot restore.
 */

import { describe, it, expect } from 'vitest';
import { VenueEnvironmentImpl } from '../venueEnvironment';
import type { SimulationContext } from '../../core/types';

describe('VenueEnvironmentImpl extra coverage', () => {
  it('handles maintenance needed, maintenance completed, relocation, and snapshot restoration', () => {
    const venue = new VenueEnvironmentImpl({
      id: 'venue-extra',
      name: 'Extra Test Hall',
      tableCount: 3,
    });
    const ctx = {} as unknown as SimulationContext;

    const tables = venue.tables;
    const t1 = tables[0];
    const t2 = tables[1];

    // Maintenance needed
    venue.handleEvent({
      id: 'e1',
      timestamp: 100,
      type: 'TABLE_MAINTENANCE_START',
      targetId: t1.id,
      sourceId: 'sim',
      payload: { tableId: t1.id },
    }, ctx);
    expect(venue.getTable(t1.id)?.state).toBe('MAINTENANCE');

    // Maintenance completed spawns TABLE_AVAILABLE
    const spawned = venue.handleEvent({
      id: 'e2',
      timestamp: 200,
      type: 'TABLE_MAINTENANCE_COMPLETED',
      targetId: t1.id,
      sourceId: 'sim',
      payload: { tableId: t1.id },
    }, ctx);
    expect(spawned).toHaveLength(1);
    expect(spawned[0].type).toBe('TABLE_AVAILABLE');
    expect(venue.getTable(t1.id)?.state).toBe('AVAILABLE');

    // Relocation moves match to target table and puts source in maintenance
    const snap = venue.getStateSnapshot();
    venue.handleEvent({
      id: 'e3',
      timestamp: 300,
      type: 'RELOCATION',
      targetId: venue.id,
      sourceId: 'sim',
      payload: { sourceTableId: t1.id, targetTableId: t2.id, matchId: 'm-99' },
    }, ctx);
    expect(venue.getTable(t1.id)?.state).toBe('MAINTENANCE');
    expect(venue.getTable(t2.id)?.currentMatchId).toBe('m-99');

    // Restore snapshot restores original state
    venue.restoreStateSnapshot(snap);
    expect(venue.getTable(t1.id)?.state).toBe('AVAILABLE');
    expect(venue.getTable(t2.id)?.currentMatchId).toBeNull();
  });
});
