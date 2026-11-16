/**
 * @file venueEnvironment.test.ts
 * @description Comprehensive unit test suite for VenueEnvironmentImpl, multi-table fleet management,
 * dynamic capacity, room acoustics (crowd density and transient cheers), and state snapshot rewind.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  VenueEnvironmentImpl,
  createVenueEnvironment,
  DEFAULT_BASE_NOISE_DB,
  DEFAULT_CAPACITY_PER_TABLE,
} from '../venueEnvironment';
import { createTableEntity } from '../tableEntity';
import type { SimulationContext, SimulationEvent } from '../../core/types';

/** Minimal mock simulation context for event routing. */
function createMockContext(currentTimestamp: number = 1000): SimulationContext {
  return {
    currentTimestamp,
    step: () => false,
  } as unknown as SimulationContext;
}

describe('VenueEnvironment Subsystem (Milestone 3)', () => {
  describe('1. Construction & Dual Contract Alignment', () => {
    it('1.1 initializes with default configuration via positional parameters', () => {
      const venue = createVenueEnvironment('v_main', 'Main Hall', 4, '9ft');

      expect(venue.id).toBe('v_main');
      expect(venue.name).toBe('Main Hall');
      expect(Array.isArray(venue.tables)).toBe(true);
      expect(venue.tables.length).toBe(4);
      expect(venue.capacity).toBe(4 * DEFAULT_CAPACITY_PER_TABLE);
      expect(venue.noiseLevel).toBe(DEFAULT_BASE_NOISE_DB);
      expect(venue.getOccupancy()).toBe(0);
      expect(venue.isAtCapacity).toBe(false);
    });

    it('1.2 accepts custom configuration object and pre-configured table entities', () => {
      const customTable1 = createTableEntity({ id: 't_bar1', venueId: 'dive', tableNumber: 1, size: '7ft' });
      const customTable2 = createTableEntity({ id: 't_bar2', venueId: 'dive', tableNumber: 2, size: '7ft' });

      const venue = new VenueEnvironmentImpl({
        id: 'dive',
        name: 'The Dive Bar',
        slug: 'the-dive-bar',
        tables: [customTable1, customTable2],
        capacity: 30,
        baseNoiseDb: 50,
        peakNoiseDb: 90,
      });

      expect(venue.slug).toBe('the-dive-bar');
      expect(venue.tables.length).toBe(2);
      expect(venue.capacity).toBe(30);
      expect(venue.baseNoiseDb).toBe(50);
      expect(venue.peakNoiseDb).toBe(90);
    });
  });

  describe('2. Multi-Table Fleet Operations & Lookups', () => {
    it('2.1 provides O(1) table lookup and number lookup', () => {
      const venue = createVenueEnvironment('v1', 'Shooters', 3);

      const table1 = venue.getTable('v1_t1');
      expect(table1).toBeDefined();
      expect(table1?.tableNumber).toBe(1);

      const tableByNum = venue.getTableByNumber(2);
      expect(tableByNum).toBeDefined();
      expect(tableByNum?.id).toBe('v1_t2');

      expect(venue.getTable('non_existent')).toBeUndefined();
      expect(venue.getTableByNumber(99)).toBeUndefined();
    });

    it('2.2 dynamically adds and removes tables from fleet', () => {
      const venue = createVenueEnvironment('v_dynamic', 'Dynamic Lounge', 2);
      expect(venue.tables.length).toBe(2);

      const newTable = createTableEntity({ id: 'v_dynamic_t3', venueId: 'v_dynamic', tableNumber: 3 });
      venue.addTable(newTable);
      expect(venue.tables.length).toBe(3);
      expect(venue.getTable('v_dynamic_t3')).toBeDefined();

      const removed = venue.removeTable('v_dynamic_t3');
      expect(removed).toBe(true);
      expect(venue.tables.length).toBe(2);
      expect(venue.getTable('v_dynamic_t3')).toBeUndefined();

      expect(venue.removeTable('non_existent')).toBe(false);
    });

    it('2.3 accurately filters tables by state category', () => {
      const venue = createVenueEnvironment('v_filt', 'Filter Arena', 3);

      expect(venue.getAvailableTables().length).toBe(3);
      expect(venue.getOccupiedTables().length).toBe(0);
      expect(venue.getMaintenanceTables().length).toBe(0);

      // Occupy table 1
      venue.occupyTable('v_filt_t1', 'match_1');
      expect(venue.getAvailableTables().length).toBe(2);
      expect(venue.getOccupiedTables().length).toBe(1);

      // Flag table 2 for maintenance
      const t2 = venue.getTable('v_filt_t2')!;
      if (typeof t2.flagMaintenance === 'function') t2.flagMaintenance();
      else t2.state = 'MAINTENANCE';

      expect(venue.getAvailableTables().length).toBe(1);
      expect(venue.getMaintenanceTables().length).toBe(1);
    });
  });

  describe('3. Table Occupation, Liberation & Degradation', () => {
    it('3.1 occupies table and decrements cloth wear', () => {
      const venue = createVenueEnvironment('v_occ', 'Occupy Hall', 2);
      const t1 = venue.getTable('v_occ_t1')!;
      const initialWear = t1.clothWear ?? 1.0;

      venue.occupyTable('v_occ_t1', 'match_test');

      expect(t1.state).toBe('IN_MATCH');
      expect(t1.currentMatchId).toBe('match_test');
      expect(t1.clothWear).toBeLessThan(initialWear);
      expect(venue.getAvailableTables().some((t) => t.id === 'v_occ_t1')).toBe(false);
    });

    it('3.2 liberates table back to AVAILABLE', () => {
      const venue = createVenueEnvironment('v_lib', 'Liberation Hall', 1);
      venue.occupyTable('v_lib_t1', 'match_done');
      expect(venue.getAvailableTables().length).toBe(0);

      venue.liberateTable('v_lib_t1');
      const t1 = venue.getTable('v_lib_t1')!;
      expect(t1.state).toBe('AVAILABLE');
      expect(t1.currentMatchId).toBeNull();
      expect(venue.getAvailableTables().length).toBe(1);
    });

    it('3.3 triggers MAINTENANCE on liberation if cloth wear is exhausted (<= 0.0)', () => {
      const venue = createVenueEnvironment('v_exhaust', 'Exhaust Hall', 1);
      const t1 = venue.getTable('v_exhaust_t1')!;
      venue.occupyTable('v_exhaust_t1', 'match_heavy');

      // Force wear to exhausted 0
      t1.clothWear = 0;

      venue.liberateTable('v_exhaust_t1');
      expect(t1.state).toBe('MAINTENANCE');
      expect(venue.getMaintenanceTables().length).toBe(1);
      expect(venue.getAvailableTables().length).toBe(0);
    });

    it('3.4 throws error on invalid table ID during occupy or liberate', () => {
      const venue = createVenueEnvironment('v_err', 'Error Hall', 1);
      expect(() => venue.occupyTable('unknown_id', 'm1')).toThrow(Error);
      expect(() => venue.liberateTable('unknown_id')).toThrow(Error);
    });

    it('3.5 survives rapid successive occupy and liberate cycles without state leakage', () => {
      const venue = createVenueEnvironment('v_rapid', 'Rapid Hall', 2);
      for (let i = 0; i < 50; i++) {
        venue.occupyTable('v_rapid_t1', `rapid_match_${i}`);
        venue.liberateTable('v_rapid_t1');
      }

      const t1 = venue.getTable('v_rapid_t1')!;
      expect(t1.state).toBe('AVAILABLE');
      expect(t1.currentMatchId).toBeNull();
      expect(venue.getAvailableTables().length).toBe(2);
    });
  });

  describe('4. Dynamic Capacity & Admission Boundary Guard', () => {
    it('4.1 admits guests up to capacity and rejects when full', () => {
      const venue = createVenueEnvironment('v_cap', 'Capacity Club', 1); // Capacity = 12
      venue.capacity = 10;

      expect(venue.admit(6)).toBe(true);
      expect(venue.getOccupancy()).toBe(6);
      expect(venue.isAtCapacity).toBe(false);

      expect(venue.admit(4)).toBe(true);
      expect(venue.getOccupancy()).toBe(10);
      expect(venue.isAtCapacity).toBe(true);

      // Exceeding capacity rejects
      expect(venue.admit(1)).toBe(false);
      expect(venue.getOccupancy()).toBe(10);
    });

    it('4.2 departs guests and clamps occupancy at 0', () => {
      const venue = createVenueEnvironment('v_dep', 'Depart Lounge', 1);
      venue.setOccupancy(5);

      venue.depart(3);
      expect(venue.getOccupancy()).toBe(2);

      venue.depart(10);
      expect(venue.getOccupancy()).toBe(0);
    });
  });

  describe('5. Ambient Acoustics & Transient Cheer Decays', () => {
    it('5.1 scales ambient noise linearly with crowd occupancy ratio', () => {
      const venue = createVenueEnvironment('v_noise', 'Acoustic Arena', 2);
      venue.capacity = 100;

      // Empty room baseline: 45 dB
      expect(venue.getAmbientNoise()).toBe(45);

      // 50% capacity: 45 + (85 - 45) * 0.5 = 65 dB
      venue.setOccupancy(50);
      expect(venue.getAmbientNoise()).toBeCloseTo(65, 1);

      // 100% capacity: 85 dB
      venue.setOccupancy(100);
      expect(venue.getAmbientNoise()).toBeCloseTo(85, 1);
    });

    it('5.2 transient noise injects and decays exponentially over virtual time', () => {
      const venue = createVenueEnvironment('v_decay', 'Cheer Bar', 1);
      venue.capacity = 100;
      venue.setOccupancy(0);

      // Base: 45 dB. Inject +20 dB cheer at t = 10,000 ms -> 65 dB
      venue.injectTransientNoise(20, 10000);
      expect(venue.getAmbientNoise(10000)).toBeCloseTo(65, 1);

      // Decay after half-life ~6.93s (6,930 ms) at t = 16,930 ms -> transient should drop by ~half (+10 dB)
      const noiseAtHalfLife = venue.getAmbientNoise(16931);
      expect(noiseAtHalfLife).toBeCloseTo(55, 1);

      // Long virtual time elapsed (e.g. 100s later) -> transient fully decayed to 45 dB baseline
      expect(venue.getAmbientNoise(110000)).toBeCloseTo(45, 1);
    });

    it('5.3 permits manual noiseLevel override', () => {
      const venue = createVenueEnvironment('v_override', 'Override Club', 1);
      venue.noiseLevel = 72;
      expect(venue.noiseLevel).toBe(72);
      expect(venue.ambientNoiseLevel).toBe(72);
    });
  });

  describe('6. Discrete Event Handling (handleEvent)', () => {
    it('6.1 handles AGENT_ARRIVED and emits VENUE_CAPACITY_LIMIT at 95% capacity', () => {
      const venue = createVenueEnvironment('v_evt', 'Event Arena', 1);
      venue.capacity = 20;
      venue.setOccupancy(18); // 90%
      const ctx = createMockContext(2000);

      const arriveEvt: SimulationEvent = {
        id: 'e1',
        timestamp: 2000,
        type: 'AGENT_ARRIVED',
        targetId: venue.id,
        sourceId: 'player_1',
        payload: {},
      };

      // 18 -> 19 (95%)
      const spawned = venue.handleEvent(arriveEvt, ctx);
      const capEvt = spawned.find((e) => e.type === 'VENUE_CAPACITY_LIMIT');
      expect(capEvt).toBeDefined();
      expect(venue.getOccupancy()).toBe(19);
    });

    it('6.2 handles CROWD_CHEER and emits VENUE_NOISE_SHIFT', () => {
      const venue = createVenueEnvironment('v_cheer', 'Cheer Club', 1);
      const ctx = createMockContext(3000);

      const cheerEvt: SimulationEvent = {
        id: 'e_cheer',
        timestamp: 3000,
        type: 'CROWD_CHEER',
        targetId: venue.id,
        sourceId: 'audience',
        payload: { decibelBoost: 20 },
      };

      const spawned = venue.handleEvent(cheerEvt, ctx);
      const noiseShift = spawned.find((e) => e.type === 'VENUE_NOISE_SHIFT');
      expect(noiseShift).toBeDefined();
    });

    it('6.3 handles MATCH_START and MATCH_COMPLETED lifecycle', () => {
      const venue = createVenueEnvironment('v_match_evt', 'Match Hall', 2);
      const ctx = createMockContext(4000);

      const startEvt: SimulationEvent = {
        id: 'e_start',
        timestamp: 4000,
        type: 'MATCH_START',
        targetId: venue.id,
        sourceId: 'director',
        payload: { tableId: 'v_match_evt_t1', matchId: 'm_400' },
      };

      venue.handleEvent(startEvt, ctx);
      expect(venue.getTable('v_match_evt_t1')?.state).toBe('IN_MATCH');

      const compEvt: SimulationEvent = {
        id: 'e_comp',
        timestamp: 5000,
        type: 'MATCH_COMPLETED',
        targetId: venue.id,
        sourceId: 'director',
        payload: { tableId: 'v_match_evt_t1' },
      };

      const spawned = venue.handleEvent(compEvt, ctx);
      expect(venue.getTable('v_match_evt_t1')?.state).toBe('AVAILABLE');
      const availEvt = spawned.find((e) => e.type === 'TABLE_AVAILABLE');
      expect(availEvt).toBeDefined();
    });
  });

  describe('7. State Snapshot Serialization & Time-Travel Rewind', () => {
    it('7.1 captures deep venue state snapshot including table states and acoustics', () => {
      const venue = createVenueEnvironment('v_snap', 'Snapshot Hall', 2);
      venue.setOccupancy(15);
      venue.occupyTable('v_snap_t1', 'match_snap_1');

      const snapshot = venue.getStateSnapshot();

      expect(snapshot.id).toBe('v_snap');
      expect(snapshot.currentOccupancy).toBe(15);
      expect(snapshot.tables['v_snap_t1']?.state).toBe('IN_MATCH');
      expect(snapshot.tables['v_snap_t2']?.state).toBe('AVAILABLE');
    });

    it('7.2 restores venue state bit-exactly from snapshot', () => {
      const venue = createVenueEnvironment('v_rewind', 'Rewind Hall', 2);
      venue.setOccupancy(10);
      venue.occupyTable('v_rewind_t1', 'early_match');
      const earlySnap = venue.getStateSnapshot();

      // Mutate state
      venue.setOccupancy(24);
      venue.occupyTable('v_rewind_t2', 'late_match');
      venue.liberateTable('v_rewind_t1');

      // Rewind to early snapshot
      venue.restoreStateSnapshot(earlySnap);

      expect(venue.getOccupancy()).toBe(10);
      expect(venue.getTable('v_rewind_t1')?.state).toBe('IN_MATCH');
      expect(venue.getTable('v_rewind_t1')?.currentMatchId).toBe('early_match');
      expect(venue.getTable('v_rewind_t2')?.state).toBe('AVAILABLE');
    });

    it('7.3 throws TypeError when restoring invalid snapshot payload', () => {
      const venue = createVenueEnvironment('v_bad', 'Bad Snapshot', 1);
      // @ts-expect-error test invalid snapshot
      expect(() => venue.restoreStateSnapshot(null)).toThrow(TypeError);
      // @ts-expect-error test invalid snapshot
      expect(() => venue.restoreStateSnapshot({})).toThrow(TypeError);
    });

    it('7.4 preserves dynamic acoustic reactivity after snapshot restoration when no manual override was set', () => {
      const venue = createVenueEnvironment('v_snap_acoustic', 'Acoustic Snap Hall', 2);
      venue.capacity = 100;
      venue.setOccupancy(0);
      const snap = venue.getStateSnapshot();

      venue.restoreStateSnapshot(snap);
      venue.setOccupancy(100);
      expect(venue.getAmbientNoise()).toBeCloseTo(85, 1);
    });

    it('7.5 preserves explicit manual noise override across snapshot restoration', () => {
      const venue = createVenueEnvironment('v_snap_override', 'Override Snap Hall', 2);
      venue.noiseLevel = 75;
      const snap = venue.getStateSnapshot();

      const venue2 = createVenueEnvironment('v_snap_override2', 'Target Snap Hall', 2);
      venue2.restoreStateSnapshot(snap);
      expect(venue2.noiseLevel).toBe(75);
    });
  });
});
