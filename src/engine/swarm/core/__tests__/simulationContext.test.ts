/**
 * @file simulationContext.test.ts
 * @description Comprehensive unit and regression tests for SwarmSimulationContext.
 * Verifies clock monotonicity, cascade loop guards, PRNG stream pruning,
 * entity registry CRUD and cascading cleanup, duplicate guards, and observers.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SwarmSimulationContext, createSimulationContext } from '../simulationContext';
import { CascadeLoopDetectedError } from '../types';
import type {
  BaseAgent, SimulationEvent, VenueEnvironment, TableEntity, SimulationLeagueAdapter,
} from '../types';

describe('SwarmSimulationContext — Initialization & Time', () => {
  it('initializes with default zero clock and root PRNG', () => {
    const context = new SwarmSimulationContext({ seed: 42 });
    expect(context.currentTimestamp).toBe(0);
    expect(context.startTimestamp).toBe(0);
    expect(context.elapsedVirtualMs).toBe(0);
    expect(context.eventQueue.size()).toBe(0);
    expect(context.rootPrng).toBeDefined();
    expect(context.prng).toBe(context.rootPrng);
    expect(context.metrics.eventsProcessed).toBe(0);
  });

  it('formats virtual time correctly into HH:MM:SS.mmm', () => {
    const context = new SwarmSimulationContext({ seed: 1, startVirtualTime: 3661500 });
    expect(context.formatVirtualTime()).toBe('01:01:01.500');
  });

  it('factory function createSimulationContext works with number or config', () => {
    expect(createSimulationContext(77).currentTimestamp).toBe(0);
    expect(createSimulationContext({ seed: 88, startVirtualTime: 1000 }).currentTimestamp).toBe(1000);
  });
});

describe('SwarmSimulationContext — Event Scheduling & Cancellation', () => {
  let context: SwarmSimulationContext;
  beforeEach(() => { context = new SwarmSimulationContext({ seed: 42, startVirtualTime: 1000 }); });

  it('schedules relative events via schedule() and rejects negative delay', () => {
    const event = context.schedule('MATCH_START', 'm1', 500, { raceTo: 5 });
    expect(event.timestamp).toBe(1500);
    expect(() => context.schedule('MATCH_START', 'm1', -10)).toThrow(RangeError);
  });

  it('schedules absolute events and rejects past timestamps', () => {
    const event = context.scheduleAt('VENUE_DOORS_OPEN', 'v1', 2000, {});
    expect(event.timestamp).toBe(2000);
    expect(() => context.scheduleAt('MATCH_START', 'm1', 500)).toThrow(RangeError);
  });

  it('cancels scheduled events using predicate via cancelEvents()', () => {
    context.schedule('SHOT_CALL', 't1', 100);
    context.schedule('SHOT_CALL', 't2', 200);
    context.schedule('TIMEOUT', 't1', 300);
    expect(context.cancelEvents((e) => e.targetId === 't1')).toBe(2);
    expect(context.eventQueue.size()).toBe(1);
  });
});

describe('SwarmSimulationContext — Discrete Stepping & Execution', () => {
  let context: SwarmSimulationContext;
  beforeEach(() => { context = new SwarmSimulationContext({ seed: 42 }); });

  it('returns empty result when stepping on an empty queue', () => {
    const result = context.step();
    expect(result.event).toBeNull();
    expect(result.currentTimestamp).toBe(0);
  });

  it('advances virtual clock to event timestamp and increments metrics', () => {
    context.scheduleAt('SIM_START', 'sys', 250);
    context.scheduleAt('MATCH_START', 'm1', 500);
    expect(context.step().event?.type).toBe('SIM_START');
    expect(context.currentTimestamp).toBe(250);
    expect(context.step().event?.type).toBe('MATCH_START');
    expect(context.currentTimestamp).toBe(500);
    expect(context.metrics.eventsProcessed).toBe(2);
  });

  it('dispatches events to registered agents and enqueues spawned events', () => {
    const mockAgent: BaseAgent = {
      id: 'agent_player_1', role: 'PLAYER', name: 'Test Player',
      handleEvent: vi.fn((event: SimulationEvent, ctx: SwarmSimulationContext) => [{
        id: `resp_${event.id}`, timestamp: ctx.currentTimestamp + 100,
        type: 'PLAYER_CONFIRMED_ARRIVAL', targetId: 't1', sourceId: 'agent_player_1', payload: {},
      }]),
      getStateSnapshot: () => ({ id: 'agent_player_1', role: 'PLAYER', name: 'Test Player', status: 'ACTIVE', attributes: {} }),
    };
    context.registerAgent(mockAgent);
    context.scheduleAt('PLAYER_CALLED_TO_TABLE', 'agent_player_1', 100);
    const stepResult = context.step();
    expect(mockAgent.handleEvent).toHaveBeenCalledTimes(1);
    expect(stepResult.spawnedEvents[0]?.type).toBe('PLAYER_CONFIRMED_ARRIVAL');
    expect(context.eventQueue.peek()?.timestamp).toBe(200);
  });

  it('stepUntil advances until predicate matches', () => {
    context.scheduleAt('SHOT', 't1', 10);
    context.scheduleAt('SHOT', 't1', 20);
    context.scheduleAt('RACK_CONCLUDED', 'm1', 30);
    context.scheduleAt('SHOT', 't1', 40);
    const result = context.stepUntil((e) => e.type === 'RACK_CONCLUDED');
    expect(result.processedCount).toBe(3);
    expect(context.currentTimestamp).toBe(30);
  });

  it('records recent history in rolling buffer', () => {
    context.scheduleAt('E1', 'sys', 10);
    context.scheduleAt('E2', 'sys', 20);
    context.step(); context.step();
    expect(context.getRecentHistory(5).map((e) => e.type)).toEqual(['E1', 'E2']);
  });
});

describe('SwarmSimulationContext — Entity Registries & Cascade Table Cleanup', () => {
  let context: SwarmSimulationContext;
  beforeEach(() => { context = new SwarmSimulationContext({ seed: 42 }); });

  it('registers, queries, and guards against duplicate agents', () => {
    const player: BaseAgent = {
      id: 'p1', role: 'PLAYER', name: 'Player 1',
      handleEvent: () => [], getStateSnapshot: () => ({ id: 'p1', role: 'PLAYER', name: 'Player 1', status: 'ACTIVE', attributes: {} }),
    };
    context.registerAgent(player);
    expect(context.getAgent('p1')).toBe(player);
    expect(context.getAgentsByRole('PLAYER')).toEqual([player]);
    expect(() => context.registerAgent(player)).toThrowError(/already registered/);
    expect(context.unregisterAgent('p1')).toBe(true);
    expect(context.getAgent('p1')).toBeUndefined();
  });

  it('guards against duplicate league registration', () => {
    const league1: SimulationLeagueAdapter = {
      format: 'CHAMPS_8BALL', initialize: () => {}, simulateRack: () => ({}) as never,
      isMatchComplete: () => true, onMatchComplete: () => [],
    };
    const league2: SimulationLeagueAdapter = {
      format: 'APA_9BALL', initialize: () => {}, simulateRack: () => ({}) as never,
      isMatchComplete: () => true, onMatchComplete: () => [],
    };
    context.registerLeague('league_1', league1);
    expect(context.getLeague('league_1')).toBe(league1);
    expect(() => context.registerLeague('league_1', league2)).toThrowError(/League league_1 already registered/);
  });

  it('cascades table cleanup when unregistering a venue', () => {
    const table1: TableEntity = { id: 'tbl_1', venueId: 'v1', tableNumber: 1, size: '9ft', status: 'AVAILABLE', currentMatchId: null };
    const tableOther: TableEntity = { id: 'tbl_other', venueId: 'v_other', tableNumber: 1, size: '7ft', status: 'AVAILABLE', currentMatchId: null };
    const venue: VenueEnvironment = {
      id: 'v1', name: 'Shooters', tables: [table1], capacity: 50,
      getAvailableTables: () => [table1], occupyTable: vi.fn(), liberateTable: vi.fn(),
    };
    context.registerVenue(venue);
    context.registerTable(tableOther);
    expect(context.getTable('tbl_1')).toBe(table1);
    expect(context.getTablesByVenue('v1')).toHaveLength(1);

    expect(context.unregisterVenue('v1')).toBe(true);
    expect(context.getVenue('v1')).toBeUndefined();
    expect(context.getTable('tbl_1')).toBeUndefined();
    expect(context.getTable('tbl_other')).toBe(tableOther);
  });
});

describe('SwarmSimulationContext — Snapshot PRNG Pruning & Time-Travel', () => {
  it('prunes dynamically created streams not present in snapshot upon restore', () => {
    const context = new SwarmSimulationContext({ seed: 42 });
    context.getPrng('stream_alpha').next();
    const snapshot = context.createSnapshot();

    context.getPrng('stream_beta').next();
    const getStreams = () => (context as unknown as { streamPrngs: Map<string, unknown> }).streamPrngs;
    expect(getStreams().has('stream_beta')).toBe(true);

    context.restoreSnapshot(snapshot);
    expect(getStreams().has('stream_beta')).toBe(false);
    expect(getStreams().has('stream_alpha')).toBe(true);

    const freshBeta = context.getPrng('stream_beta').next();
    const baselineBeta = new SwarmSimulationContext({ seed: 42 });
    baselineBeta.getPrng('stream_alpha').next();
    expect(freshBeta).toBe(baselineBeta.getPrng('stream_beta').next());
  });

  it('guarantees bit-exact simulation replay determinism across rewind with dynamic streams', () => {
    const context = new SwarmSimulationContext({ seed: 999 });
    const s0 = context.createSnapshot();
    const runScenario = () => [
      context.rootPrng.next(), context.getPrngStream('table', 't1').next(),
      context.getPrngStream('player', 'p1').next(), context.rootPrng.next(),
    ];
    const initialTrace = runScenario();
    context.restoreSnapshot(s0);
    expect(runScenario()).toEqual(initialTrace);
  });
});

describe('SwarmSimulationContext — Clock Monotonicity & Cascade Guard', () => {
  let context: SwarmSimulationContext;
  beforeEach(() => { context = new SwarmSimulationContext({ seed: 42 }); });

  it('advanceTimeTo with maxEvents ceiling stops clock at last processed event without leap', () => {
    for (let i = 0; i < 5; i++) context.scheduleAt('BURST_A', 'sys', 20);
    for (let i = 0; i < 5; i++) context.scheduleAt('BURST_B', 'sys', 50);

    const res1 = context.advanceTimeTo(100, 3);
    expect(res1.processedCount).toBe(3);
    expect(res1.reachedTimestamp).toBe(20);
    expect(context.currentTimestamp).toBe(20);
    expect(context.eventQueue.peekTimestamp()).toBe(20);

    const step1 = context.step();
    expect(step1.event?.timestamp).toBe(20);
    expect(context.currentTimestamp).toBe(20);
  });

  it('chunked advanceTimeTo progresses monotonically without regressing', () => {
    for (const t of [10, 20, 30, 40, 50, 60]) context.scheduleAt('TICK', 'sys', t);
    const recorded: number[] = [context.currentTimestamp];
    while (context.currentTimestamp < 60) {
      context.advanceTimeTo(60, 2);
      recorded.push(context.currentTimestamp);
    }
    expect(context.currentTimestamp).toBe(60);
    for (let i = 1; i < recorded.length; i++) {
      expect(recorded[i]).toBeGreaterThanOrEqual(recorded[i - 1]!);
    }
  });

  it('intermediate scheduleAt succeeds during backpressure pause', () => {
    for (let i = 0; i < 5; i++) context.scheduleAt('BURST', 'sys', 50);
    context.advanceTimeTo(100, 2);
    expect(context.currentTimestamp).toBe(50);
    expect(() => context.scheduleAt('INTERMEDIATE', 'sys', 75)).not.toThrow();
    const finalRes = context.advanceTimeTo(100, 20);
    expect(finalRes.reachedTimestamp).toBe(100);
  });

  it('zero-delay self-spawning cascade loop is detected and terminated', () => {
    const customCtx = new SwarmSimulationContext({ seed: 42, maxCascadeDepth: 50 });
    const runawayAgent: BaseAgent = {
      id: 'agent_runaway', role: 'PLAYER', name: 'Runaway',
      handleEvent: (_e, ctx) => [{
        id: `evt_${Math.random()}`, timestamp: ctx.currentTimestamp,
        type: 'PING', targetId: 'agent_runaway', sourceId: 'agent_runaway', payload: {},
      }],
      getStateSnapshot: () => ({ id: 'agent_runaway', role: 'PLAYER', name: 'Runaway', status: 'ACTIVE', attributes: {} }),
    };
    customCtx.registerAgent(runawayAgent);
    customCtx.scheduleAt('PING', 'agent_runaway', 100);
    expect(() => customCtx.advanceTimeTo(500)).toThrow(CascadeLoopDetectedError);
    expect(customCtx.currentTimestamp).toBe(100);
  });

  it('snapshot restore resets cascade loop counter', () => {
    const customCtx = new SwarmSimulationContext({ seed: 42, maxCascadeDepth: 50 });
    for (let i = 0; i < 30; i++) customCtx.scheduleAt('STEP', 'sys', 0);
    for (let i = 0; i < 30; i++) customCtx.step();
    const snapshot = customCtx.createSnapshot();
    customCtx.restoreSnapshot(snapshot);
    for (let i = 0; i < 30; i++) customCtx.scheduleAt('STEP_AGAIN', 'sys', 0);
    expect(() => { for (let i = 0; i < 30; i++) customCtx.step(); }).not.toThrow();
  });

  it('invariant check prevents event in past from being executed', () => {
    context.scheduleAt('FUTURE', 'sys', 100);
    context.advanceTimeTo(100);
    (context.eventQueue as unknown as { push: (e: unknown) => void }).push({
      id: 'past_event', timestamp: 50, type: 'ROGUE', targetId: 'sys', sourceId: 'sys', payload: {},
    });
    expect(() => context.step()).toThrow(/Invariant violation/);
  });
});

describe('SwarmSimulationContext — Observability & Observers', () => {
  it('notifies subscribers of processed events with filter criteria and safe error isolation', () => {
    const context = new SwarmSimulationContext({ seed: 42 });
    const listenerAll = vi.fn();
    const listenerMatchOnly = vi.fn();
    const unsubAll = context.subscribe(listenerAll);
    context.subscribe(listenerMatchOnly, { type: 'MATCH_START' });
    context.subscribe(() => { throw new Error('Faulty observer'); });

    context.scheduleAt('SIM_START', 'sys', 10);
    context.scheduleAt('MATCH_START', 'm1', 20);
    context.step();
    expect(listenerAll).toHaveBeenCalledTimes(1);
    expect(listenerMatchOnly).not.toHaveBeenCalled();
    context.step();
    expect(listenerAll).toHaveBeenCalledTimes(2);
    expect(listenerMatchOnly).toHaveBeenCalledTimes(1);
    unsubAll();
  });
});
