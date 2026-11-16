/**
 * @file tableEntity.test.ts
 * @description Comprehensive unit test suite for TableEntityImpl, table dimensions,
 * operational lifecycle FSM, continuous cloth degradation physics, and snapshot rewind.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  TableEntityImpl,
  createTableEntity,
  TABLE_DIMENSIONS,
  FRESH_CLOTH_WEAR,
  MIN_CLOTH_WEAR,
  PRISTINE_CLOTH_SPEED,
  WORN_CLOTH_SPEED,
  TableError,
  IllegalTableStateTransitionError,
} from '../tableEntity';

describe('TableEntity Subsystem (Milestone 3)', () => {
  describe('1. Construction & Dimension Geometry Registry', () => {
    it('1.1 initializes with default configuration (9ft Tournament Regulation)', () => {
      const table = createTableEntity({
        id: 't_default',
        venueId: 'v1',
        tableNumber: 1,
      });

      expect(table.id).toBe('t_default');
      expect(table.venueId).toBe('v1');
      expect(table.tableNumber).toBe(1);
      expect(table.size).toBe('9ft');
      expect(table.state).toBe('AVAILABLE');
      expect(table.status).toBe('AVAILABLE');
      expect(table.currentMatchId).toBeNull();
      expect(table.clothWear).toBe(FRESH_CLOTH_WEAR);
      expect(table.clothSpeed).toBe(PRISTINE_CLOTH_SPEED);
      expect(table.racksPlayedCount).toBe(0);
      expect(table.totalRacksLifetime).toBe(0);
      expect(table.clothCondition).toBe('PRISTINE');
      expect(table.needsMaintenance).toBe(false);
      expect(table.isAvailable).toBe(true);
    });

    it('1.2 accurately registers dimensions across all 4 physical table formats', () => {
      const sizes = ['7ft', '8ft', '9ft', '10ft'] as const;
      for (const size of sizes) {
        const dim = TABLE_DIMENSIONS[size];
        expect(dim).toBeDefined();
        expect(dim.size).toBe(size);
        // Billiard physical invariant: Length to Width aspect ratio is exactly 2.0:1
        expect(dim.lengthInches / dim.widthInches).toBeCloseTo(2.0, 5);
        expect(dim.surfaceAreaSqMeters).toBeGreaterThan(1.5);
      }

      // Exact physical parameters
      expect(TABLE_DIMENSIONS['7ft'].name).toBe('Bar Box');
      expect(TABLE_DIMENSIONS['7ft'].shotDistanceFactor).toBe(0.78);
      expect(TABLE_DIMENSIONS['8ft'].name).toBe('Pro-8');
      expect(TABLE_DIMENSIONS['8ft'].shotDistanceFactor).toBe(0.89);
      expect(TABLE_DIMENSIONS['9ft'].name).toBe('Tournament Regulation');
      expect(TABLE_DIMENSIONS['9ft'].shotDistanceFactor).toBe(1.00);
      expect(TABLE_DIMENSIONS['10ft'].name).toBe('Big Foot');
      expect(TABLE_DIMENSIONS['10ft'].shotDistanceFactor).toBe(1.12);
    });

    it('1.3 accepts custom configuration options on creation', () => {
      const table = new TableEntityImpl({
        id: 'custom_t2',
        venueId: 'dive_bar',
        tableNumber: 2,
        size: '7ft',
        initialState: 'RESERVED',
        initialWear: 0.50,
        wearPerRack: 0.010,
        maintenanceThreshold: 0.25,
      });

      expect(table.size).toBe('7ft');
      expect(table.state).toBe('RESERVED');
      expect(table.clothWear).toBe(0.50);
      expect(table.wearPerRack).toBe(0.010);
      expect(table.maintenanceThreshold).toBe(0.25);
      expect(table.dimensions.name).toBe('Bar Box');
    });
  });

  describe('2. Lifecycle Finite State Machine (FSM) & Synchronization', () => {
    it('2.1 maintains synchronized state and status properties', () => {
      const table = createTableEntity({ id: 't1', venueId: 'v1', tableNumber: 1 });
      expect(table.state).toBe('AVAILABLE');
      expect(table.status).toBe('AVAILABLE');

      table.state = 'IN_MATCH';
      expect(table.state).toBe('IN_MATCH');
      expect(table.status).toBe('IN_MATCH');

      table.status = 'WARMUP';
      expect(table.state).toBe('WARMUP');
      expect(table.status).toBe('WARMUP');
    });

    it('2.2 executes valid operational state transitions', () => {
      const table = createTableEntity({ id: 't1', venueId: 'v1', tableNumber: 1 });

      // AVAILABLE -> IN_MATCH
      table.occupy('match_100');
      expect(table.state).toBe('IN_MATCH');
      expect(table.currentMatchId).toBe('match_100');
      expect(table.isAvailable).toBe(false);

      // IN_MATCH -> AVAILABLE
      table.liberate();
      expect(table.state).toBe('AVAILABLE');
      expect(table.currentMatchId).toBeNull();
      expect(table.isAvailable).toBe(true);

      // AVAILABLE -> RESERVED
      table.reserve('match_200');
      expect(table.state).toBe('RESERVED');
      expect(table.currentMatchId).toBe('match_200');

      // RESERVED -> AVAILABLE
      table.cancelReservation();
      expect(table.state).toBe('AVAILABLE');
      expect(table.currentMatchId).toBeNull();

      // AVAILABLE -> WARMUP
      table.startWarmup('match_300');
      expect(table.state).toBe('WARMUP');
      expect(table.currentMatchId).toBe('match_300');

      // WARMUP -> IN_MATCH
      table.occupy('match_300');
      expect(table.state).toBe('IN_MATCH');

      // Emergency mid-match: IN_MATCH -> MAINTENANCE
      table.flagMaintenance('Cloth tear during jump shot');
      expect(table.state).toBe('MAINTENANCE');
      expect(table.currentMatchId).toBeNull();

      // MAINTENANCE -> AVAILABLE
      table.completeMaintenance();
      expect(table.state).toBe('AVAILABLE');
    });

    it('2.3 enforces guard constraints and throws on illegal transitions', () => {
      const table = createTableEntity({ id: 't1', venueId: 'v1', tableNumber: 1 });

      // Empty match ID rejects
      expect(() => table.occupy('')).toThrow(TableError);
      expect(() => table.occupy('   ')).toThrow(TableError);

      // Cannot occupy table that is already IN_MATCH
      table.occupy('match_1');
      expect(() => table.occupy('match_2')).toThrow(IllegalTableStateTransitionError);

      // Flag for maintenance
      table.flagMaintenance('mechanical failure');
      expect(table.state).toBe('MAINTENANCE');

      // Cannot occupy while in MAINTENANCE
      expect(() => table.occupy('match_3')).toThrow(IllegalTableStateTransitionError);

      // Cannot liberate from MAINTENANCE (must resolve via completeMaintenance)
      expect(() => table.liberate()).toThrow(IllegalTableStateTransitionError);

      // Cannot reserve while in MAINTENANCE
      expect(() => table.reserve()).toThrow(IllegalTableStateTransitionError);

      // Cannot start warmup while in MAINTENANCE
      expect(() => table.startWarmup()).toThrow(IllegalTableStateTransitionError);

      // Challenger 1: WARMUP state transition isolation
      const warmupTable = createTableEntity({ id: 't_warmup_guard', venueId: 'v1', tableNumber: 2 });
      warmupTable.startWarmup('match_guard_a');
      // Attempting to occupy with mismatched matchId throws
      expect(() => warmupTable.occupy('match_guard_b')).toThrow(IllegalTableStateTransitionError);
      warmupTable.endWarmup();

      // Generic warmup (no matchId assigned) requires explicit endWarmup() before occupy
      warmupTable.startWarmup();
      expect(() => warmupTable.occupy('match_guard_c')).toThrow(IllegalTableStateTransitionError);
      warmupTable.endWarmup();
      expect(warmupTable.state).toBe('AVAILABLE');
      warmupTable.occupy('match_guard_c');
      expect(warmupTable.state).toBe('IN_MATCH');
    });
  });

  describe('3. Continuous Cloth Wear Degradation & Speed Physics', () => {
    it('3.1 decrements cloth wear per rack and scales with shot intensity', () => {
      const table = createTableEntity({ id: 't_wear', venueId: 'v1', tableNumber: 1 });
      expect(table.clothWear).toBe(1.0);
      expect(table.racksPlayedCount).toBe(0);

      // Standard rack (intensity 1.0)
      table.recordRack(1.0);
      expect(table.racksPlayedCount).toBe(1);
      expect(table.totalRacksLifetime).toBe(1);
      expect(table.clothWear).toBeCloseTo(0.995, 4);

      // High intensity rack (intensity 1.5, e.g. aggressive power breaks)
      table.recordRack(1.5);
      expect(table.clothWear).toBeCloseTo(0.995 - 0.005 * 1.5, 4);

      // Soft finesse rack (intensity 0.5)
      table.recordRack(0.5);
      expect(table.clothWear).toBeCloseTo(0.995 - 0.0075 - 0.0025, 4);

      // Negative intensity is clamped to 0
      const currentWear = table.clothWear;
      table.recordRack(-1.0);
      expect(table.clothWear).toBe(currentWear);
    });

    it('3.2 continuous cloth speed formula S(W) conforms to 0.60 + 0.40 * (W - 0.10) / 0.90', () => {
      const table = createTableEntity({ id: 't_speed', venueId: 'v1', tableNumber: 1 });

      // Brand new: W = 1.0 -> S = 1.0
      table.clothWear = 1.0;
      expect(table.clothSpeed).toBe(1.0);

      // Half life: W = 0.55 -> S = 0.60 + 0.40 * 0.45 / 0.90 = 0.80
      table.clothWear = 0.55;
      expect(table.clothSpeed).toBeCloseTo(0.80, 2);

      // Maintenance threshold: W = 0.30 -> S = 0.60 + 0.40 * 0.20 / 0.90 = 0.6889
      table.clothWear = 0.30;
      expect(table.clothSpeed).toBeCloseTo(0.6889, 3);
      expect(table.needsMaintenance).toBe(true);

      // Physical floor: W = 0.10 -> S = 0.60
      table.clothWear = 0.10;
      expect(table.clothSpeed).toBe(0.60);
    });

    it('3.3 respects physical wear floor (0.10) under extreme wear workloads', () => {
      const table = createTableEntity({ id: 't_floor', venueId: 'v1', tableNumber: 1 });

      // Simulate 500 aggressive racks
      for (let i = 0; i < 500; i++) {
        table.recordRack(2.0);
      }

      expect(table.clothWear).toBe(MIN_CLOTH_WEAR);
      expect(table.clothSpeed).toBe(WORN_CLOTH_SPEED);
      expect(table.racksPlayedCount).toBe(500);
      expect(table.needsMaintenance).toBe(true);
      expect(table.clothCondition).toBe('DEGRADED');
    });

    it('3.4 maps clothCondition accurately across wear spectrum', () => {
      const table = createTableEntity({ id: 't_cond', venueId: 'v1', tableNumber: 1 });

      table.clothWear = 0.95;
      expect(table.clothCondition).toBe('PRISTINE');

      table.clothWear = 0.75;
      expect(table.clothCondition).toBe('GOOD');

      table.clothWear = 0.45;
      expect(table.clothCondition).toBe('WORN');

      table.clothWear = 0.25;
      expect(table.clothCondition).toBe('DEGRADED');
    });

    it('3.5 completeMaintenance restores fresh felt while preserving lifetime counter', () => {
      const table = createTableEntity({ id: 't_maint', venueId: 'v1', tableNumber: 1 });
      for (let i = 0; i < 150; i++) {
        table.recordRack();
      }
      expect(table.racksPlayedCount).toBe(150);
      expect(table.totalRacksLifetime).toBe(150);

      table.flagMaintenance('Scheduled re-felting');
      table.completeMaintenance();

      expect(table.state).toBe('AVAILABLE');
      expect(table.clothWear).toBe(FRESH_CLOTH_WEAR);
      expect(table.clothSpeed).toBe(PRISTINE_CLOTH_SPEED);
      expect(table.racksPlayedCount).toBe(0);
      expect(table.totalRacksLifetime).toBe(150);
      expect(table.needsMaintenance).toBe(false);
    });
  });

  describe('4. State Snapshot Serialization & Time-Travel Rewind', () => {
    it('4.1 captures a deep serializable snapshot of table state', () => {
      const table = createTableEntity({ id: 't_snap', venueId: 'v1', tableNumber: 3, size: '8ft' });
      table.occupy('match_999');
      table.recordRack(1.2);

      const snapshot = table.getStateSnapshot();

      expect(snapshot.id).toBe('t_snap');
      expect(snapshot.venueId).toBe('v1');
      expect(snapshot.tableNumber).toBe(3);
      expect(snapshot.size).toBe('8ft');
      expect(snapshot.state).toBe('IN_MATCH');
      expect(snapshot.status).toBe('IN_MATCH');
      expect(snapshot.currentMatchId).toBe('match_999');
      expect(snapshot.clothWear).toBeLessThan(1.0);
      expect(snapshot.racksPlayedCount).toBe(1);
      expect(snapshot.customData?.condition).toBe('PRISTINE');
    });

    it('4.2 restores table state bit-exactly across time-travel replay', () => {
      const original = createTableEntity({ id: 't_rewind', venueId: 'v1', tableNumber: 4, size: '9ft' });
      original.occupy('match_early');
      original.recordRack(1.0);
      const earlySnapshot = original.getStateSnapshot();

      // Mutate state further
      original.recordRack(2.0);
      original.flagMaintenance('Severe gouge');
      expect(original.state).toBe('MAINTENANCE');

      // Restore to early snapshot
      original.restoreStateSnapshot(earlySnapshot);

      expect(original.state).toBe('IN_MATCH');
      expect(original.status).toBe('IN_MATCH');
      expect(original.currentMatchId).toBe('match_early');
      expect(original.clothWear).toBe(earlySnapshot.clothWear);
      expect(original.racksPlayedCount).toBe(1);
    });

    it('4.3 throws TableError on invalid snapshot payload', () => {
      const table = createTableEntity({ id: 't_err', venueId: 'v1', tableNumber: 1 });
      // @ts-expect-error test invalid snapshot
      expect(() => table.restoreStateSnapshot(null)).toThrow(TableError);
      // @ts-expect-error test invalid snapshot
      expect(() => table.restoreStateSnapshot('invalid')).toThrow(TableError);
    });
  });
});
