/**
 * @file venueOperatorAgent.test.ts
 * @description Comprehensive unit tests for VenueOperatorAgent.
 * Verifies table lifecycle state transitions, cloth speed wear degradation,
 * automatic re-felting cycles, room capacity tracking, and dynamic ambient acoustics.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  VenueOperatorAgent,
  createVenueOperatorAgent,
} from '../index';
import type { SimulationContext, SimulationEvent } from '../../core/types';

describe('VenueOperatorAgent — Table Maintenance State Machine', () => {
  let operator: VenueOperatorAgent;
  let mockContext: Partial<SimulationContext>;

  beforeEach(() => {
    mockContext = {
      currentTimestamp: 100,
      getTable: () => undefined,
      getVenue: () => undefined,
    };

    operator = createVenueOperatorAgent({
      id: 'op_1',
      name: 'Sal the Operator',
      venueId: 'v_cue_club',
      managedTableIds: ['t_1', 't_2'],
      clothWearPerRack: 0.05, // 5% per rack for fast test convergence
      clothWearThreshold: 0.30,
      reFeltDurationMs: 10000,
    });
  });

  it('initializes tables with fresh 1.0 cloth wear in AVAILABLE state', () => {
    expect(operator.getTableWear('t_1')).toBe(1.0);
    expect(operator.getTableState('t_1')).toBe('AVAILABLE');
  });

  it('transitions table to IN_MATCH upon MATCH_START event', () => {
    operator.handleEvent(
      {
        id: 'e1',
        timestamp: 100,
        type: 'MATCH_START',
        targetId: 'op_1',
        payload: { tableId: 't_1' },
      },
      mockContext as SimulationContext
    );

    expect(operator.getTableState('t_1')).toBe('IN_MATCH');
  });

  it('transitions table to WARMUP and back to AVAILABLE on warmup events', () => {
    operator.handleEvent(
      { id: 'w1', timestamp: 100, type: 'TABLE_WARMUP_START', targetId: 't_1', payload: { tableId: 't_1' } },
      mockContext as SimulationContext
    );
    expect(operator.getTableState('t_1')).toBe('WARMUP');

    operator.handleEvent(
      { id: 'w2', timestamp: 150, type: 'TABLE_WARMUP_END', targetId: 't_1', payload: { tableId: 't_1' } },
      mockContext as SimulationContext
    );
    expect(operator.getTableState('t_1')).toBe('AVAILABLE');
  });

  it('degrades cloth wear on RACK_COMPLETED: C_wear <- max(0.1, C_wear - Delta)', () => {
    operator.handleEvent(
      {
        id: 'e2',
        timestamp: 200,
        type: 'RACK_COMPLETED',
        targetId: 'op_1',
        payload: { tableId: 't_1' },
      },
      mockContext as SimulationContext
    );

    expect(operator.getTableWear('t_1')).toBeCloseTo(0.95);
  });

  it('clamps cloth wear to MIN_CLOTH_WEAR (0.10) under heavy usage', () => {
    for (let i = 0; i < 30; i++) {
      operator.handleEvent(
        {
          id: `rack_${i}`,
          timestamp: 1000 + i * 100,
          type: 'RACK_COMPLETED',
          targetId: 'op_1',
          payload: { tableId: 't_1' },
        },
        mockContext as SimulationContext
      );
    }
    expect(operator.getTableWear('t_1')).toBe(0.10);
  });

  it('defers re-felting maintenance while IN_MATCH, triggering immediately upon TABLE_LIBERATED', () => {
    operator.handleEvent(
      { id: 'e1', timestamp: 100, type: 'MATCH_START', targetId: 'op_1', payload: { tableId: 't_1' } },
      mockContext as SimulationContext
    );

    // Play 15 racks to drop wear from 1.0 to 0.25 (below 0.30 threshold)
    for (let i = 0; i < 15; i++) {
      operator.handleEvent(
        { id: `r_${i}`, timestamp: 200 + i * 10, type: 'RACK_COMPLETED', targetId: 'op_1', payload: { tableId: 't_1' } },
        mockContext as SimulationContext
      );
    }

    expect(operator.getTableState('t_1')).toBe('IN_MATCH');
    expect(operator.getTableRecord('t_1')?.pendingMaintenance).toBe(true);

    // Liberate table
    const spawned = operator.handleEvent(
      { id: 'e_lib', timestamp: 500, type: 'TABLE_LIBERATED', targetId: 'op_1', payload: { tableId: 't_1' } },
      mockContext as SimulationContext
    );

    expect(operator.getTableState('t_1')).toBe('MAINTENANCE');
    expect(spawned.some((e) => e.type === 'TABLE_MAINTENANCE_START')).toBe(true);
    expect(spawned.some((e) => e.type === 'TABLE_MAINTENANCE_COMPLETED')).toBe(true);
  });

  it('restores cloth wear to 1.0 and sets state to AVAILABLE on TABLE_MAINTENANCE_COMPLETED', () => {
    const spawned = operator.handleEvent(
      {
        id: 'e_done',
        timestamp: 15000,
        type: 'TABLE_MAINTENANCE_COMPLETED',
        targetId: 'op_1',
        payload: { tableId: 't_1' },
      },
      mockContext as SimulationContext
    );

    expect(operator.getTableWear('t_1')).toBe(1.0);
    expect(operator.getTableState('t_1')).toBe('AVAILABLE');
    expect(spawned.some((e) => e.type === 'TABLE_AVAILABLE')).toBe(true);
  });
});

describe('VenueOperatorAgent — Room Capacity & Dynamic Ambient Acoustics', () => {
  let operator: VenueOperatorAgent;
  let mockContext: Partial<SimulationContext>;

  beforeEach(() => {
    mockContext = {
      currentTimestamp: 100,
      getVenue: () => undefined,
      getTable: () => undefined,
    };

    operator = createVenueOperatorAgent({
      id: 'op_2',
      name: 'Sal Acoustic',
      venueId: 'v_1',
      maxCapacity: 10,
      baseNoiseDb: 40,
      peakNoiseDb: 80,
    });
  });

  it('tracks occupancy and emits VENUE_CAPACITY_LIMIT when reaching 95% capacity', () => {
    for (let i = 0; i < 9; i++) {
      operator.handleEvent(
        { id: `in_${i}`, timestamp: i * 10, type: 'PLAYER_ARRIVED', targetId: 'op_2', payload: {} },
        mockContext as SimulationContext
      );
    }
    expect(operator.getOccupancy()).toBe(9);

    const spawned = operator.handleEvent(
      { id: 'in_10', timestamp: 100, type: 'PLAYER_ARRIVED', targetId: 'op_2', payload: {} },
      mockContext as SimulationContext
    );
    expect(operator.getOccupancy()).toBe(10);
    expect(spawned.some((e) => e.type === 'VENUE_CAPACITY_LIMIT')).toBe(true);
  });

  it('scales ambient noise proportionally with occupancy', () => {
    expect(operator.getAmbientNoiseDb()).toBe(40);
    operator.setOccupancy(5);
    expect(operator.getAmbientNoiseDb()).toBeCloseTo(60);
    operator.setOccupancy(10);
    expect(operator.getAmbientNoiseDb()).toBeCloseTo(80);
  });

  it('spikes transient noise upon CROWD_CHEER and decays exponentially over virtual time', () => {
    operator.handleEvent(
      {
        id: 'cheer_1',
        timestamp: 1000,
        type: 'CROWD_CHEER',
        targetId: 'op_2',
        payload: { decibelBoost: 20 },
      },
      mockContext as SimulationContext
    );

    // Initial spike: 40 base + 20 transient = 60 dB
    expect(operator.getAmbientNoiseDb(1000)).toBe(60);

    // After 10s: transient decays by e^(-0.1 * 10) = e^(-1) ~ 0.3678
    const decayedNoise = operator.getAmbientNoiseDb(11000);
    expect(decayedNoise).toBeLessThan(60);
    expect(decayedNoise).toBeGreaterThan(40);
  });

  it('serializes and restores state snapshot accurately', () => {
    operator.registerTable('t_test', 0.85, 'AVAILABLE');
    operator.setOccupancy(7);

    const snap = operator.getStateSnapshot();

    const targetOp = createVenueOperatorAgent({
      id: 'op_2',
      name: 'Sal Acoustic',
      venueId: 'v_1',
    });
    targetOp.restoreStateSnapshot(snap);

    expect(targetOp.getOccupancy()).toBe(7);
    expect(targetOp.getTableWear('t_test')).toBeCloseTo(0.85);
  });

  it('drops actions and event responses when SUSPENDED', () => {
    operator.transitionTo('SUSPENDED', 'Licensing investigation');
    expect(operator.status).toBe('SUSPENDED');

    operator.injectTransientNoise(30, 2000);
    // Transient noise should not have been added
    expect(operator.getAmbientNoiseDb(2000)).toBe(40); // Base noise only

    const arrivalEvt: SimulationEvent = {
      id: 'arr_susp',
      timestamp: 3000,
      type: 'PERSON_ARRIVED',
      targetId: 'v_1',
      payload: {},
    };
    expect(operator.handleEvent(arrivalEvt)).toEqual([]);
  });
});
