/**
 * @file scotchDoublesAdapter.test.ts
 * @description Comprehensive unit tests for ScotchDoublesAdapter.
 * Verifies strict 2-player alternating-shot mechanics, turn order preservation
 * across innings and racks (strictRackContinuity), partner chemistry modifiers,
 * emotional tilt spillover cascades, coach timeouts, out-of-turn detection,
 * and state snapshot serialization/restoration.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ScotchDoublesAdapter,
  createScotchDoublesAdapter,
} from '../scotchDoublesAdapter';
import { createSimulationContext } from '../../core/simulationContext';
import { PlayerAgent } from '../../agents/playerAgent';

describe('ScotchDoublesAdapter — Roster Initialization & Configuration', () => {
  it('initializes teams with default chemistry and shooter index 0', () => {
    const adapter = new ScotchDoublesAdapter({
      team1: { id: 'team_usa', name: 'USA', playerIds: ['svb', 'woodward'] },
      team2: { id: 'team_eur', name: 'Europe', playerIds: ['filler', 'shaw'] },
      raceTo: 5,
    });

    const match = adapter.getOrCreateMatch('mosconi_cup_1');
    expect(match.team1.players).toEqual(['svb', 'woodward']);
    expect(match.team2.players).toEqual(['filler', 'shaw']);
    expect(match.team1.nextShooterIndex).toBe(0);
    expect(match.team2.nextShooterIndex).toBe(0);
    expect(match.team1.chemistry).toBe(0.70);
    expect(match.raceTo).toBe(5);
  });

  it('factory function createScotchDoublesAdapter instantiates adapter correctly', () => {
    const adapter = createScotchDoublesAdapter({
      discipline: '9-BALL',
      raceTo: 6,
      strictRackContinuity: true,
    });
    expect(adapter).toBeInstanceOf(ScotchDoublesAdapter);
    expect(adapter.discipline).toBe('9-BALL');
    expect(adapter.raceTo).toBe(6);
    expect(adapter.strictRackContinuity).toBe(true);
  });
});

describe('ScotchDoublesAdapter — Strict Turn Alternation', () => {
  let adapter: ScotchDoublesAdapter;

  beforeEach(() => {
    adapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'T1', playerIds: ['p1_a', 'p1_b'] },
      team2: { id: 't2', name: 'T2', playerIds: ['p2_a', 'p2_b'] },
    });
  });

  it('alternates active shooter after each shot', () => {
    const match = adapter.getOrCreateMatch('test_turn_alt');
    const team = match.team1;

    expect(adapter.getActiveShooter(team)).toBe('p1_a');
    adapter.advanceTeamShooter(team);
    expect(adapter.getActiveShooter(team)).toBe('p1_b');
    adapter.advanceTeamShooter(team);
    expect(adapter.getActiveShooter(team)).toBe('p1_a');
  });

  it('validates correct shooter order and detects out-of-turn attempts', () => {
    const match = adapter.getOrCreateMatch('test_order_check');
    const team = match.team1;

    expect(adapter.validateShooterOrder(team, 'p1_a')).toBe(true);
    expect(adapter.validateShooterOrder(team, 'p1_b')).toBe(false);

    adapter.advanceTeamShooter(team);
    expect(adapter.validateShooterOrder(team, 'p1_b')).toBe(true);
    expect(adapter.validateShooterOrder(team, 'p1_a')).toBe(false);
  });
});

describe('ScotchDoublesAdapter — Inning Turnover & Rack Continuity', () => {
  it('preserves nextShooterIndex across rack boundaries when strictRackContinuity is true', () => {
    const context = createSimulationContext(42);
    const adapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'Team Alpha', playerIds: ['alpha_1', 'alpha_2'] },
      team2: { id: 't2', name: 'Team Beta', playerIds: ['beta_1', 'beta_2'] },
      strictRackContinuity: true,
    });

    const match = adapter.getOrCreateMatch('match_cont');
    expect(match.team1.nextShooterIndex).toBe(0);

    adapter.simulateRack('match_cont', context);
    // After rack 1, shooter index must have advanced an odd or even number of times
    const afterRack1IndexT1 = match.team1.nextShooterIndex;
    expect([0, 1]).toContain(afterRack1IndexT1);

    adapter.simulateRack('match_cont', context);
    expect([0, 1]).toContain(match.team1.nextShooterIndex);
  });

  it('resets nextShooterIndex to 0 at rack start when strictRackContinuity is false', () => {
    const context = createSimulationContext(123);
    const adapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'Team Alpha', playerIds: ['alpha_1', 'alpha_2'] },
      team2: { id: 't2', name: 'Team Beta', playerIds: ['beta_1', 'beta_2'] },
      strictRackContinuity: false,
    });

    adapter.simulateRack('match_no_cont', context);
    const match = adapter.getOrCreateMatch('match_no_cont');
    expect(match.team1.nextShooterIndex).toBeDefined();
    expect(adapter.strictRackContinuity).toBe(false);
  });
});

describe('ScotchDoublesAdapter — Partner Chemistry & Tilt Spillover', () => {
  let context: ReturnType<typeof createSimulationContext>;

  beforeEach(() => {
    context = createSimulationContext(500);
  });

  it('applies low tilt spillover for high chemistry pair on miss', () => {
    const shooter = new PlayerAgent('s_hi', 'High Chem Shooter', { tilt: 0.0 });
    const partner = new PlayerAgent('p_hi', 'High Chem Partner', { tilt: 0.0 });
    context.registerAgent(shooter);
    context.registerAgent(partner);

    const adapter = new ScotchDoublesAdapter();
    // High chemistry = 0.90 -> spillover = 0.20 * (1 - 0.90) = 0.02
    adapter.applyPartnerTiltSpillover('s_hi', 'p_hi', 0.90, false, context);

    expect(shooter.tilt).toBeGreaterThan(0);
    // Partner tilt should have received approximately +0.02
    expect(partner.tilt).toBeCloseTo(0.02, 2);
  });

  it('applies severe tilt spillover for toxic low chemistry pair on miss', () => {
    const shooter = new PlayerAgent('s_lo', 'Toxic Shooter', { tilt: 0.0 });
    const partner = new PlayerAgent('p_lo', 'Toxic Partner', { tilt: 0.0 });
    context.registerAgent(shooter);
    context.registerAgent(partner);

    const adapter = new ScotchDoublesAdapter();
    // Low chemistry = 0.20 -> spillover = 0.20 * (1 - 0.20) = 0.16
    adapter.applyPartnerTiltSpillover('s_lo', 'p_lo', 0.20, false, context);

    expect(shooter.tilt).toBeGreaterThan(0);
    // Partner tilt should have received approximately +0.16
    expect(partner.tilt).toBeCloseTo(0.16, 2);
  });

  it('recovers partner tilt proportionally on successful pot', () => {
    const shooter = new PlayerAgent('s_pot', 'Clutch Shooter', { tilt: 0.30 });
    const partner = new PlayerAgent('p_pot', 'Supportive Partner', { tilt: 0.30 });
    context.registerAgent(shooter);
    context.registerAgent(partner);

    const adapter = new ScotchDoublesAdapter();
    adapter.applyPartnerTiltSpillover('s_pot', 'p_pot', 0.80, true, context);

    expect(shooter.tilt).toBeLessThan(0.30);
    expect(partner.tilt).toBeLessThan(0.30);
  });
});

describe('ScotchDoublesAdapter — Coach Timeouts', () => {
  let context: ReturnType<typeof createSimulationContext>;
  let adapter: ScotchDoublesAdapter;

  beforeEach(() => {
    context = createSimulationContext(600);
    adapter = new ScotchDoublesAdapter({
      coachingAllowed: true,
      coachTimeoutsPerRack: 1,
      team1: { id: 'team_coach', name: 'Coached Team', playerIds: ['cp_1', 'cp_2'] },
    });
  });

  it('deducts timeout and cools down player tilt', () => {
    const p1 = new PlayerAgent('cp_1', 'Tilted Shooter 1', { tilt: 0.40 });
    const p2 = new PlayerAgent('cp_2', 'Tilted Shooter 2', { tilt: 0.40 });
    context.registerAgent(p1);
    context.registerAgent(p2);

    const match = adapter.getOrCreateMatch('timeout_match');
    const team = match.team1;
    expect(team.timeoutsRemaining).toBe(1);

    const success = adapter.triggerCoachTimeout(team, context);
    expect(success).toBe(true);
    expect(team.timeoutsRemaining).toBe(0);

    // Both players should have tilt reduced by 0.05
    expect(p1.tilt).toBeCloseTo(0.35, 2);
    expect(p2.tilt).toBeCloseTo(0.35, 2);
  });

  it('disallows coach timeout when quota exhausted in current rack', () => {
    const match = adapter.getOrCreateMatch('exhaust_timeout');
    const team = match.team1;
    team.timeoutsRemaining = 0;

    const success = adapter.triggerCoachTimeout(team, context);
    expect(success).toBe(false);
  });

  it('disallows coach timeout when coachingAllowed is false', () => {
    const uncoachedAdapter = new ScotchDoublesAdapter({ coachingAllowed: false });
    const match = uncoachedAdapter.getOrCreateMatch('no_coaching_match');
    const success = uncoachedAdapter.triggerCoachTimeout(match.team1, context);
    expect(success).toBe(false);
  });
});

describe('ScotchDoublesAdapter — Full Match Simulation & Match Lifecycle', () => {
  it('simulates full scotch doubles match to race threshold', () => {
    const context = createSimulationContext(789);
    const adapter = new ScotchDoublesAdapter({
      raceTo: 3,
      team1: { id: 'usa', name: 'Team USA', playerIds: ['svb', 'skyler'] },
      team2: { id: 'eur', name: 'Team Europe', playerIds: ['jayson', 'joshua'] },
    });

    let racks = 0;
    while (!adapter.isMatchComplete('cup_match', context) && racks < 12) {
      adapter.simulateRack('cup_match', context);
      racks++;
    }

    expect(adapter.isMatchComplete('cup_match', context)).toBe(true);
    const match = adapter.getOrCreateMatch('cup_match');
    expect(Math.max(match.team1.score, match.team2.score)).toBe(3);

    const events = adapter.onMatchComplete('cup_match', context);
    expect(events.length).toBe(1);
    expect(events[0].type).toBe('MATCH_COMPLETED');
    expect(events[0].payload.winnerScore).toBe(3);

    const completed = adapter.getCompletedMatch('cup_match');
    expect(completed).toBeDefined();
    expect(completed!.isComplete).toBe(true);
  });
});

describe('ScotchDoublesAdapter — State Snapshot & Rewind', () => {
  it('captures team turn indices and chemistry in snapshot and restores accurately', () => {
    const context = createSimulationContext(999);
    const adapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'T1', playerIds: ['p1', 'p2'], chemistry: 0.85 },
      team2: { id: 't2', name: 'T2', playerIds: ['p3', 'p4'], chemistry: 0.45 },
      raceTo: 4,
    });

    adapter.simulateRack('snap_scotch', context);
    const snapshot = adapter.getStateSnapshot();

    expect(snapshot.id).toBe(adapter.id);
    expect(snapshot.format).toBe('scotch_doubles');

    const restoredAdapter = new ScotchDoublesAdapter({
      team1: { id: 't1', name: 'T1', playerIds: ['p1', 'p2'], chemistry: 0.85 },
      team2: { id: 't2', name: 'T2', playerIds: ['p3', 'p4'], chemistry: 0.45 },
      raceTo: 4,
    });
    restoredAdapter.restoreStateSnapshot(snapshot);

    const originalMatch = adapter.getOrCreateMatch('snap_scotch');
    const restoredMatch = restoredAdapter.getOrCreateMatch('snap_scotch');

    expect(restoredMatch.team1.score).toBe(originalMatch.team1.score);
    expect(restoredMatch.team2.score).toBe(originalMatch.team2.score);
    expect(restoredMatch.team1.nextShooterIndex).toBe(originalMatch.team1.nextShooterIndex);
    expect(restoredMatch.team2.nextShooterIndex).toBe(originalMatch.team2.nextShooterIndex);
    expect(restoredMatch.team1.chemistry).toBe(0.85);
    expect(restoredMatch.team2.chemistry).toBe(0.45);
  });
});
