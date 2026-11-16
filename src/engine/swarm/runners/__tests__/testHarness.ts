/**
 * @file testHarness.ts
 * @description Shared test harness and test factories for Swarm Simulation Runner tests.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { createSimulationContext } from '../../core/simulationContext';
import { createTableEntity } from '../../environment/tableEntity';
import { createPlayerAgent } from '../../agents';
import type { SimulationContext, SimulationEvent, PRNG } from '../../core/types';

/**
 * Creates a lightweight, deterministic simulation context seeded with test tables and players.
 *
 * @param seed - PRNG seed for reproducibility
 * @returns Fully populated SimulationContext
 */
export function createTestSimulationContext(seed: number = 42): SimulationContext {
  const ctx = createSimulationContext({ seed, startVirtualTime: 0, maxHistoryLength: 500 });

  const tbl1 = createTableEntity({ id: 'tbl-1', venueId: 'v-1', tableNumber: 1, size: '9ft' });
  const tbl2 = createTableEntity({ id: 'tbl-2', venueId: 'v-1', tableNumber: 2, size: '9ft' });
  ctx.registerTable(tbl1);
  ctx.registerTable(tbl2);

  const p1 = createPlayerAgent('p1', 'Player 1', { fargoRating: 700 });
  const p2 = createPlayerAgent('p2', 'Player 2', { fargoRating: 650 });
  const p3 = createPlayerAgent('p3', 'Player 3', { fargoRating: 600 });
  const p4 = createPlayerAgent('p4', 'Player 4', { fargoRating: 550 });
  ctx.registerAgent(p1);
  ctx.registerAgent(p2);
  ctx.registerAgent(p3);
  ctx.registerAgent(p4);

  return ctx;
}

/**
 * Enqueues N test events with staggered virtual timestamps.
 *
 * @param ctx - Target simulation context
 * @param count - Number of events to schedule
 * @param stepMs - Time step between consecutive events
 * @returns Array of scheduled events
 */
export function enqueueStaggeredEvents(
  ctx: SimulationContext,
  count: number,
  stepMs: number = 100
): SimulationEvent[] {
  const events: SimulationEvent[] = [];
  for (let i = 1; i <= count; i++) {
    const evt = ctx.scheduleAt(
      'SHOT_CLOCK_TICK',
      'tbl-1',
      i * stepMs,
      { tickIndex: i, testPayload: `data_${i}` },
      'p1'
    );
    events.push(evt);
  }
  return events;
}

/**
 * Creates a deterministic context setup hook for Monte Carlo batch testing.
 * Simulates a mini-tournament between p1 and p2 where outcome is determined by PRNG.
 */
export function createMonteCarloTestSetup(options: {
  chopAfter?: number;
  errorOnIteration?: number;
} = {}): (iterationIndex: number, seed: number, prng: PRNG) => SimulationContext {
  return (iterationIndex: number, seed: number, prng: PRNG) => {
    if (options.errorOnIteration !== undefined && iterationIndex === options.errorOnIteration) {
      throw new Error(`Synthetic error on iteration ${iterationIndex}`);
    }

    const ctx = createTestSimulationContext(seed);

    // Roll PRNG for winner: Fargo 700 vs 650 gives ~57% to p1
    const roll = prng.next();
    const winnerId = roll > 0.43 ? 'p1' : 'p2';
    const runnerUpId = winnerId === 'p1' ? 'p2' : 'p1';
    const isUpset = winnerId === 'p2'; // Underdog win

    // Schedule 3 racks and completion event
    for (let r = 1; r <= 3; r++) {
      ctx.scheduleAt('RACK_COMPLETED', 'tbl-1', r * 300000, { rackNumber: r }, winnerId);
    }

    const isChop = options.chopAfter !== undefined && iterationIndex >= options.chopAfter;
    if (isChop) {
      ctx.scheduleAt(
        'CHOP_ACCEPTED',
        'tbl-1',
        1000000,
        {
          chopType: 'ICM',
          payouts: { p1: 600, p2: 400 },
        },
        'director'
      );
    }

    ctx.scheduleAt(
      'TOURNAMENT_COMPLETED',
      'tbl-1',
      1200000,
      {
        winnerId,
        runnerUpId,
        isUpset,
        payouts: isChop ? { p1: 600, p2: 400 } : { [winnerId]: 700, [runnerUpId]: 300 },
      },
      'director'
    );

    return ctx;
  };
}
