/**
 * @file swarmSimulation.test.ts
 * @description Master Barrel and Turnkey Swarm Simulation Factory integration tests.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  createSwarmSimulation,
  SwarmCore,
  SwarmAgents,
  SwarmEnvironment,
  SwarmAdapters,
  SwarmRunners,
  createMonteCarloRunner,
  createStepRunner,
  createRealtimeRunner,
} from '../index';

describe('Swarm Master Barrel & Simulation Factory Suite', () => {
  describe('Two-Tier Subsystem Namespaces & Root Re-exports', () => {
    it('exposes all 5 subsystem namespaces', () => {
      expect(SwarmCore).toBeDefined();
      expect(SwarmAgents).toBeDefined();
      expect(SwarmEnvironment).toBeDefined();
      expect(SwarmAdapters).toBeDefined();
      expect(SwarmRunners).toBeDefined();
    });

    it('exposes runner factory helpers at root tier', () => {
      expect(typeof createMonteCarloRunner).toBe('function');
      expect(typeof createStepRunner).toBe('function');
      expect(typeof createRealtimeRunner).toBe('function');
    });
  });

  describe('createSwarmSimulation Turnkey Factory', () => {
    it('creates a coherent default simulation instance with default fleet and players', () => {
      const sim = createSwarmSimulation({ seed: 42 });

      expect(sim.context).toBeDefined();
      expect(sim.context.currentTimestamp).toBe(0);

      // Verify physical environment
      expect(sim.venues.size).toBe(1);
      const champsVenue = sim.venues.get('venue-champs');
      expect(champsVenue).toBeDefined();
      expect(sim.context.tables.size).toBe(4);

      // Verify agents
      expect(sim.agents.size).toBeGreaterThanOrEqual(10); // 1 director + 1 operator + 8 players
      expect(sim.context.getAgent('agent-director-1')).toBeDefined();
      expect(sim.context.getAgent('agent-operator-1')).toBeDefined();
      expect(sim.context.getAgent('p1')).toBeDefined();

      // Verify adapter
      expect(sim.adapter).toBeDefined();
      expect(sim.adapter.format).toBe('single_elimination');

      // Verify snapshot timeline baseline
      expect(sim.timeline.list.length).toBe(1);

      // Verify bound runner shortcuts
      const stepRunner = sim.createStepRunner();
      expect(stepRunner).toBeDefined();
      expect(stepRunner.context).toBe(sim.context);

      const realtimeRunner = sim.createRealtimeRunner();
      expect(realtimeRunner).toBeDefined();
      expect(realtimeRunner.context).toBe(sim.context);

      const mcRunner = sim.createMonteCarloRunner({ rootSeed: 100 });
      expect(mcRunner).toBeDefined();
      expect(mcRunner.defaultSeed).toBe(100);

      // Test reset
      sim.context.currentTimestamp = 5000;
      sim.reset();
      expect(sim.context.currentTimestamp).toBe(0);
    });

    it('configures custom format, spectators, captains, and venues', () => {
      const sim = createSwarmSimulation({
        seed: 123,
        format: 'rotation_9ball',
        venues: [
          { id: 'v-north', name: 'North Lounge', tableCount: 2, tableSize: '7ft' },
          { id: 'v-south', name: 'South Hall', tableCount: 2, tableSize: '9ft' },
        ],
        players: [
          { id: 'custom-1', name: 'Custom Player 1', attributes: { fargoRating: 680 } },
          { id: 'custom-2', name: 'Custom Player 2', attributes: { fargoRating: 620 } },
        ],
        captains: [
          { id: 'cap-1', name: 'Captain 1', teamId: 'team-a' },
        ],
        spectatorCount: 3,
      });

      expect(sim.venues.size).toBe(2);
      expect(sim.context.tables.size).toBe(4);
      expect(sim.context.getAgent('custom-1')).toBeDefined();
      expect(sim.context.getAgent('cap-1')).toBeDefined();
      expect(sim.context.getAgent('spectator_1')).toBeDefined();
      expect(sim.context.getAgent('spectator_3')).toBeDefined();
      expect(sim.adapter.format).toBe('rotation_9ball');
    });
  });
});
