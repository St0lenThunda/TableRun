/**
 * @file simulationRegistryExtra.test.ts
 * @description Unit tests for SimulationEntityRegistry query, unregister, snapshot, and restore methods.
 */

import { describe, it, expect } from 'vitest';
import { SimulationEntityRegistry } from '../simulationRegistry';
import type { BaseAgent, TableEntity, VenueEnvironment, SimulationLeagueAdapter } from '../types';

describe('SimulationEntityRegistry extra coverage', () => {
  it('registers, queries, snapshots, restores, and unregisters agents, venues, tables, and leagues', () => {
    const reg = new SimulationEntityRegistry();

    const agent = { id: 'a1', role: 'PLAYER', name: 'Alice' } as unknown as BaseAgent;
    reg.registerAgent(agent);
    expect(reg.getAgent('a1')).toBe(agent);
    expect(reg.getAllAgents()).toHaveLength(1);
    expect(reg.getAgentsByRole('PLAYER')).toHaveLength(1);

    const table = { id: 't1', venueId: 'v1', tableNumber: 1, size: '9ft', status: 'AVAILABLE' } as unknown as TableEntity;
    const venue = { id: 'v1', name: 'Hall', slug: 'hall', tables: [table] } as unknown as VenueEnvironment;
    reg.registerVenue(venue);
    expect(reg.getVenue('v1')).toBe(venue);
    expect(reg.getAllVenues()).toHaveLength(1);
    expect(reg.getTable('t1')).toBe(table);
    expect(reg.getAvailableTables('v1')).toHaveLength(1);

    const league = { id: 'l1' } as unknown as SimulationLeagueAdapter;
    reg.registerLeague('l1', league);
    expect(reg.getLeague('l1')).toBe(league);
    expect(reg.getAllLeagues()).toHaveLength(1);

    const snap = reg.createSnapshot();
    expect(snap.agents.a1).toBeDefined();
    expect(snap.venues.v1).toBeDefined();
    expect(snap.tables.t1).toBeDefined();

    reg.restoreSnapshot(snap);

    expect(reg.unregisterLeague('l1')).toBe(true);
    expect(reg.unregisterTable('t1')).toBe(true);
    expect(reg.unregisterVenue('v1')).toBe(true);
    expect(reg.unregisterAgent('a1')).toBe(true);
  });
});
