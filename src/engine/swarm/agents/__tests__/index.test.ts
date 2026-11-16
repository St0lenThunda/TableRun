/**
 * @file index.test.ts
 * @description Unit tests verifying agents barrel index, factory functions,
 * runtime type guards, and polymorphic agent integration into SimulationContext.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  createPlayerAgent,
  createCaptainAgent,
  createDirectorAgent,
  createVenueOperatorAgent,
  createSpectatorAgent,
  isPlayerAgent,
  isCaptainAgent,
  isDirectorAgent,
  isVenueOperatorAgent,
  isSpectatorAgent,
} from '../index';
import { SwarmSimulationContext } from '../../core/simulationContext';

describe('Agents Barrel & Factory Architecture', () => {
  it('instantiates all agent archetypes via factory functions with correct roles', () => {
    const player = createPlayerAgent({ id: 'p1', name: 'Paul', fargoRate: 550 });
    const captain = createCaptainAgent({ id: 'c1', name: 'Cap', teamId: 'team_a' });
    const director = createDirectorAgent({ id: 'd1', name: 'Dan', tournamentId: 'tourney_1' });
    const venueOp = createVenueOperatorAgent({ id: 'v1', name: 'Val', venueId: 'venue_1' });
    const spectator = createSpectatorAgent({ id: 's1', name: 'Sam' });

    expect(player.role).toBe('PLAYER');
    expect(captain.role).toBe('CAPTAIN');
    expect(director.role).toBe('DIRECTOR');
    expect(venueOp.role).toBe('VENUE_OPERATOR');
    expect(spectator.role).toBe('SPECTATOR');
  });

  it('discriminates archetypes accurately with runtime type guards', () => {
    const player = createPlayerAgent({ id: 'p1', name: 'Paul', fargoRate: 550 });
    const captain = createCaptainAgent({ id: 'c1', name: 'Cap', teamId: 'team_a' });
    const director = createDirectorAgent({ id: 'd1', name: 'Dan', tournamentId: 'tourney_1' });
    const venueOp = createVenueOperatorAgent({ id: 'v1', name: 'Val', venueId: 'venue_1' });
    const spectator = createSpectatorAgent({ id: 's1', name: 'Sam' });

    expect(isPlayerAgent(player)).toBe(true);
    expect(isPlayerAgent(captain)).toBe(false);

    expect(isCaptainAgent(captain)).toBe(true);
    expect(isCaptainAgent(director)).toBe(false);

    expect(isDirectorAgent(director)).toBe(true);
    expect(isDirectorAgent(venueOp)).toBe(false);

    expect(isVenueOperatorAgent(venueOp)).toBe(true);
    expect(isVenueOperatorAgent(spectator)).toBe(false);

    expect(isSpectatorAgent(spectator)).toBe(true);
    expect(isSpectatorAgent(player)).toBe(false);

    expect(isPlayerAgent(null)).toBe(false);
    expect(isPlayerAgent(undefined)).toBe(false);
    expect(isPlayerAgent({})).toBe(false);
  });

  it('registers all agents into SwarmSimulationContext polymorphically', () => {
    const context = new SwarmSimulationContext({ seed: 42 });
    const player = createPlayerAgent({ id: 'p1', name: 'Paul', fargoRate: 550 });
    const captain = createCaptainAgent({ id: 'c1', name: 'Cap', teamId: 'team_a' });
    const director = createDirectorAgent({ id: 'd1', name: 'Dan', tournamentId: 'tourney_1' });
    const venueOp = createVenueOperatorAgent({ id: 'v1', name: 'Val', venueId: 'venue_1' });
    const spectator = createSpectatorAgent({ id: 's1', name: 'Sam' });

    context.registerAgent(player);
    context.registerAgent(captain);
    context.registerAgent(director);
    context.registerAgent(venueOp);
    context.registerAgent(spectator);

    expect(context.getAllAgents().length).toBe(5);
    expect(context.getAgentsByRole('PLAYER').length).toBe(1);
    expect(context.getAgentsByRole('CAPTAIN').length).toBe(1);
    expect(context.getAgentsByRole('DIRECTOR').length).toBe(1);
    expect(context.getAgentsByRole('VENUE_OPERATOR').length).toBe(1);
    expect(context.getAgentsByRole('SPECTATOR').length).toBe(1);
  });
});
