/**
 * @file m3ChallengerGate3.test.ts
 * @description Milestone 3 Gate 3: Challenger Empirical Stress Harness & Adversarial Verification Suite.
 *
 * Verifies:
 * 1. Table FSM illegal state transitions (MAINTENANCE, double occupation, invalid IDs, guarded actions)
 * 2. Cloth wear boundary conditions (0.10 floor, 0.0 exhaustion -> MAINTENANCE, 0.30 threshold, speed formula)
 * 3. Rapid 1,000-cycle occupy/liberate loops (state stability, memory/leak resistance, maintenance recovery)
 * 4. Venue capacity saturation and rejection (100% full rejection, acoustic decay, event queue alerts)
 * 5. Strict BYE invariant fuzzing (varied representations, 100% null assignments, rejection on manual assign)
 * 6. Emergency table relocation under table starvation
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  createTableEntity,
  MIN_CLOTH_WEAR,
  FRESH_CLOTH_WEAR,
  WORN_CLOTH_SPEED,
  PRISTINE_CLOTH_SPEED,
  TableError,
  IllegalTableStateTransitionError,
} from '../../src/engine/swarm/environment/tableEntity';
import {
  createVenueEnvironment,
  VenueEnvironmentImpl,
} from '../../src/engine/swarm/environment/venueEnvironment';
import {
  createVenueRouter,
  isByeFixture,
  assignTableToFixture,
  relocateMatch,
} from '../../src/engine/swarm/environment/venueRouter';
import type { Fixture, SimulationContext, SimulationEvent } from '../../src/engine/swarm/core/types';

function createMockContext(timestamp: number = 1000): SimulationContext {
  return { currentTimestamp: timestamp, step: () => false } as unknown as SimulationContext;
}

describe('Milestone 3 Gate 3: Challenger Empirical Stress Harness', () => {
  describe('1. Table FSM Under Illegal State Transitions', () => {
    it('1.1 rejects double occupation and occupation while in MAINTENANCE', () => {
      const table = createTableEntity({ id: 'fsm_t1', venueId: 'v1', tableNumber: 1 });
      table.occupy('match_alpha');
      expect(table.state).toBe('IN_MATCH');

      // Illegal: occupying already occupied table
      expect(() => table.occupy('match_beta')).toThrow(IllegalTableStateTransitionError);
      expect(table.currentMatchId).toBe('match_alpha');

      // Move to MAINTENANCE
      table.flagMaintenance('Cracked slate');
      expect(table.state).toBe('MAINTENANCE');
      expect(table.currentMatchId).toBeNull();

      // Illegal: occupying table under maintenance
      expect(() => table.occupy('match_gamma')).toThrow(IllegalTableStateTransitionError);
      expect(table.state).toBe('MAINTENANCE');
    });

    it('1.2 rejects empty, whitespace, and invalid match identifiers', () => {
      const table = createTableEntity({ id: 'fsm_t2', venueId: 'v1', tableNumber: 2 });
      expect(() => table.occupy('')).toThrow(TableError);
      expect(() => table.occupy('   ')).toThrow(TableError);
      // @ts-expect-error test null argument
      expect(() => table.occupy(null)).toThrow(TableError);
      // @ts-expect-error test undefined argument
      expect(() => table.occupy(undefined)).toThrow(TableError);
      expect(table.state).toBe('AVAILABLE');
    });

    it('1.3 enforces strict transition guards across all non-operational states', () => {
      const table = createTableEntity({ id: 'fsm_t3', venueId: 'v1', tableNumber: 3 });

      // Cannot liberate from MAINTENANCE
      table.flagMaintenance();
      expect(() => table.liberate()).toThrow(IllegalTableStateTransitionError);

      // Cannot reserve or warmup from MAINTENANCE
      expect(() => table.reserve()).toThrow(IllegalTableStateTransitionError);
      expect(() => table.startWarmup()).toThrow(IllegalTableStateTransitionError);

      // Restore to AVAILABLE
      table.completeMaintenance();
      expect(table.state).toBe('AVAILABLE');

      // Idempotency: liberate, endWarmup, cancelReservation on AVAILABLE are safe no-ops
      table.liberate();
      table.endWarmup();
      table.cancelReservation();
      expect(table.state).toBe('AVAILABLE');

      // But from IN_MATCH, calling endWarmup or cancelReservation is an illegal transition
      table.occupy('live_match_guard');
      expect(() => table.endWarmup()).toThrow(IllegalTableStateTransitionError);
      expect(() => table.cancelReservation()).toThrow(IllegalTableStateTransitionError);
      expect(() => table.startWarmup()).toThrow(IllegalTableStateTransitionError);
      expect(() => table.reserve()).toThrow(IllegalTableStateTransitionError);
    });

    it('1.4 venue.occupyTable propagates illegal transition errors from table entity', () => {
      const venue = createVenueEnvironment('v_fsm', 'FSM Hall', 2);
      venue.occupyTable('v_fsm_t1', 'live_match');

      // Double occupy via venue throws
      expect(() => venue.occupyTable('v_fsm_t1', 'second_match')).toThrow(IllegalTableStateTransitionError);

      // Flag maintenance, occupy via venue throws
      const t2 = venue.getTable('v_fsm_t2')!;
      t2.flagMaintenance();
      expect(() => venue.occupyTable('v_fsm_t2', 'm3')).toThrow(IllegalTableStateTransitionError);
    });
  });

  describe('2. Cloth Wear Boundary Conditions & Speed Physics', () => {
    it('2.1 physical wear is clamped at 0.10 under extreme rack accumulation', () => {
      const table = createTableEntity({ id: 't_wear_bound', venueId: 'v1', tableNumber: 1 });

      for (let i = 0; i < 1000; i++) table.recordRack(5.0);

      expect(table.clothWear).toBe(MIN_CLOTH_WEAR); // Exactly 0.10
      expect(table.clothSpeed).toBe(WORN_CLOTH_SPEED); // Exactly 0.60
      expect(table.needsMaintenance).toBe(true);
      expect(table.clothCondition).toBe('DEGRADED');
      expect(table.racksPlayedCount).toBe(1000);
      expect(table.totalRacksLifetime).toBe(1000);
    });

    it('2.2 cloth wear exhaustion at 0.0 triggers automatic MAINTENANCE on liberation', () => {
      const venue = createVenueEnvironment('v_exhaust', 'Exhaustion Hall', 1);
      const table = venue.getTable('v_exhaust_t1')!;

      venue.occupyTable('v_exhaust_t1', 'heavy_grind');
      table.clothWear = 0.0;
      expect(table.clothWear).toBe(0.0);

      // Liberate: must detect wear exhaustion and route to MAINTENANCE
      venue.liberateTable('v_exhaust_t1');
      expect(table.state).toBe('MAINTENANCE');
      expect(table.currentMatchId).toBeNull();
      expect(venue.getAvailableTables().length).toBe(0);
      expect(venue.getMaintenanceTables().length).toBe(1);

      // Servicing table restores 100% fresh cloth
      if (typeof table.completeMaintenance === 'function') table.completeMaintenance();
      expect(table.state).toBe('AVAILABLE');
      expect(table.clothWear).toBe(FRESH_CLOTH_WEAR);
      expect(table.clothSpeed).toBe(PRISTINE_CLOTH_SPEED);
      expect(venue.getAvailableTables().length).toBe(1);
    });

    it('2.3 evaluates continuous maintenance threshold boundary at 0.30', () => {
      const table = createTableEntity({ id: 't_thresh', venueId: 'v1', tableNumber: 1 });

      table.clothWear = 0.3001;
      expect(table.needsMaintenance).toBe(false);
      expect(table.clothCondition).toBe('WORN');

      table.clothWear = 0.3000;
      expect(table.needsMaintenance).toBe(true);
      expect(table.clothCondition).toBe('DEGRADED');
      expect(table.clothSpeed).toBeCloseTo(0.6889, 4);

      table.clothWear = 0.2999;
      expect(table.needsMaintenance).toBe(true);
      expect(table.clothCondition).toBe('DEGRADED');
    });
  });

  describe('3. Rapid 1,000-Cycle Occupy / Liberate Loops', () => {
    it('3.1 completes 1,000 rapid cycles on TableEntity without state or memory drift', () => {
      const table = createTableEntity({ id: 't_stress_1k', venueId: 'v1', tableNumber: 1 });

      for (let i = 1; i <= 1000; i++) {
        table.occupy(`stress_match_${i}`);
        expect(table.state).toBe('IN_MATCH');
        expect(table.currentMatchId).toBe(`stress_match_${i}`);

        table.recordRack(0.1);
        table.liberate();
        expect(table.state).toBe('AVAILABLE');
        expect(table.currentMatchId).toBeNull();
      }

      expect(table.racksPlayedCount).toBe(1000);
      expect(table.totalRacksLifetime).toBe(1000);
      expect(table.isAvailable).toBe(true);
    });

    it('3.2 completes 1,000 rapid cycles in VenueEnvironment with maintenance recovery', () => {
      const venue = createVenueEnvironment('v_stress_1k', 'Stress Venue', 4);
      let maintenanceCount = 0;

      for (let i = 1; i <= 1000; i++) {
        const tableId = `v_stress_1k_t${(i % 4) + 1}`;
        const table = venue.getTable(tableId)!;

        if (table.state === 'MAINTENANCE') {
          maintenanceCount++;
          table.completeMaintenance();
        }

        venue.occupyTable(tableId, `fixture_${i}`);
        expect(table.state).toBe('IN_MATCH');
        expect(table.currentMatchId).toBe(`fixture_${i}`);

        venue.liberateTable(tableId);
        expect(['AVAILABLE', 'MAINTENANCE']).toContain(table.state);
        expect(table.currentMatchId).toBeNull();
      }

      expect(venue.tables.length).toBe(4);
      expect(venue.getOccupiedTables().length).toBe(0);
      expect(maintenanceCount).toBeGreaterThan(0);
    });
  });

  describe('4. Venue Capacity Saturation & Boundary Rejections', () => {
    it('4.1 enforces hard rejection when venue reaches 100% guest capacity', () => {
      const venue = new VenueEnvironmentImpl({ id: 'v_sat', name: 'Saturation Lounge', capacity: 25 });

      expect(venue.admit(15)).toBe(true);
      expect(venue.getOccupancy()).toBe(15);
      expect(venue.isAtCapacity).toBe(false);

      expect(venue.admit(10)).toBe(true);
      expect(venue.getOccupancy()).toBe(25);
      expect(venue.isAtCapacity).toBe(true);

      // Rejections at 100% capacity
      expect(venue.admit(1)).toBe(false);
      expect(venue.admit(10)).toBe(false);
      expect(venue.getOccupancy()).toBe(25);

      // Recovery after departure
      venue.depart(1);
      expect(venue.getOccupancy()).toBe(24);
      expect(venue.isAtCapacity).toBe(false);
      expect(venue.admit(1)).toBe(true);
      expect(venue.getOccupancy()).toBe(25);
    });

    it('4.2 emits VENUE_CAPACITY_LIMIT event at 95% and resets after departure below 90%', () => {
      const venue = createVenueEnvironment('v_evt_cap', 'Event Saturation', 1);
      venue.capacity = 20; // 95% threshold = 19
      venue.setOccupancy(18);
      const ctx = createMockContext(5000);

      // Crossing 95% (18 -> 19) emits limit alert
      const arriveEvt: SimulationEvent = {
        id: 'arr_1', timestamp: 5000, type: 'AGENT_ARRIVED',
        targetId: venue.id, sourceId: 'player_95',
      };
      const spawned1 = venue.handleEvent(arriveEvt, ctx);
      expect(spawned1.some((e) => e.type === 'VENUE_CAPACITY_LIMIT')).toBe(true);

      // Subsequent arrival at 20 does not re-emit duplicate limit event
      const arriveEvt2: SimulationEvent = {
        id: 'arr_2', timestamp: 5010, type: 'AGENT_ARRIVED',
        targetId: venue.id, sourceId: 'player_100',
      };
      const spawned2 = venue.handleEvent(arriveEvt2, ctx);
      expect(spawned2.some((e) => e.type === 'VENUE_CAPACITY_LIMIT')).toBe(false);

      // Depart 3 times: 20 -> 19 -> 18 -> 17 (17 / 20 = 85% < 90%), resetting capacityLimitReported
      for (let i = 1; i <= 3; i++) {
        venue.handleEvent({
          id: `dep_${i}`, timestamp: 5020 + i, type: 'AGENT_DEPARTED',
          targetId: venue.id, sourceId: `player_out_${i}`,
        }, ctx);
      }
      expect(venue.getOccupancy()).toBe(17);

      // Re-admit to 18 (90%), then 19 (95%) re-triggers alert
      venue.handleEvent({
        id: 'arr_3', timestamp: 5030, type: 'AGENT_ARRIVED',
        targetId: venue.id, sourceId: 'player_18',
      }, ctx);
      const spawnedRebound = venue.handleEvent({
        id: 'arr_4', timestamp: 5040, type: 'AGENT_ARRIVED',
        targetId: venue.id, sourceId: 'player_rebound',
      }, ctx);
      expect(spawnedRebound.some((e) => e.type === 'VENUE_CAPACITY_LIMIT')).toBe(true);
    });

    it('4.3 table packing cleanly queues matches when venue table fleet is 100% saturated', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_pack_sat', 'Table Bound Club', 3);

      const fixtures: Fixture[] = Array.from({ length: 6 }, (_, idx) => ({
        id: `fix_batch_${idx + 1}`,
        homeTeamId: `team_h_${idx}`,
        awayTeamId: `team_a_${idx}`,
        homeVenueId: venue.id,
        awayVenueId: 'v_other',
        roundNumber: 1,
        scheduledTime: 1000,
        tableNumber: null,
      }));

      const assignments = router.dispatchFixtures(fixtures, [venue]);
      expect(assignments.length).toBe(6);

      // First 3 get physical tables 1, 2, 3
      expect(assignments[0]?.tableNumber).toBe(1);
      expect(assignments[1]?.tableNumber).toBe(2);
      expect(assignments[2]?.tableNumber).toBe(3);

      // Remaining 3 fixtures are queued awaiting liberation
      for (let i = 3; i < 6; i++) {
        expect(assignments[i]?.tableNumber).toBeNull();
        expect(assignments[i]?.tableId).toBeNull();
        expect(assignments[i]?.venueId).toBe(venue.id);
      }

      expect(venue.getAvailableTables().length).toBe(0);

      // Liberate table 2 and dispatch next fixture
      venue.liberateTable('v_pack_sat_t2');
      expect(venue.getAvailableTables().length).toBe(1);

      const nextBatch = router.dispatchFixtures([fixtures[3]!], [venue]);
      expect(nextBatch[0]?.tableNumber).toBe(2);
      expect(nextBatch[0]?.tableId).toBe('v_pack_sat_t2');
    });
  });

  describe('5. Strict BYE Invariant Fuzzing Harness', () => {
    it('5.1 ensures 100% of varied BYE representations strictly receive null assignments', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_bye_fuzz', 'Fuzz Venue', 4);

      const byeVariations: Record<string, unknown>[] = [
        { isBye: true, homeTeamId: 'team1', awayTeamId: 'team2' },
        { isBye: false, homeTeamId: 'team1', awayTeamId: 'BYE' },
        { homeTeamId: 'BYE', awayTeamId: 'team1' },
        { homeTeamId: 'team1', awayTeamId: '' },
        { homeTeamId: 'team1', awayTeamId: null },
        { homeTeamId: 'team1', awayTeamId: undefined },
        { homeTeamId: 'team1', awayTeamId: 'team2', awayVenueId: 'NONE' },
        { isBye: true, homeTeamId: 'BYE', awayTeamId: 'BYE', awayVenueId: 'NONE' },
      ];

      for (let i = 0; i < byeVariations.length; i++) {
        const item = byeVariations[i]!;
        const fixture: Fixture = {
          id: `bye_case_${i}`,
          homeTeamId: (item.homeTeamId as string) ?? 't_home',
          awayTeamId: ('awayTeamId' in item ? item.awayTeamId : 't_away') as string,
          homeVenueId: venue.id,
          awayVenueId: (item.awayVenueId as string) ?? 'v_away',
          roundNumber: 1,
          scheduledTime: 1000,
          tableNumber: null,
          isBye: item.isBye as boolean | undefined,
        };

        expect(isByeFixture(fixture)).toBe(true);

        const assignments = router.dispatchFixtures([fixture], [venue]);
        expect(assignments.length).toBe(1);

        const a = assignments[0]!;
        expect(a.tableNumber).toBeNull();
        expect(a.tableId).toBeNull();
        expect(a.venueId).toBeNull();
        expect(fixture.tableNumber).toBeNull();
      }

      expect(venue.getAvailableTables().length).toBe(4);
    });

    it('5.2 throws BYE_TABLE_INVARIANT_VIOLATION on manual assign across all BYE formats', () => {
      const venue = createVenueEnvironment('v_bye_throw', 'Throw Venue', 2);
      const table = venue.tables[0]!;

      const byeCases: Record<string, unknown>[] = [
        { isBye: true },
        { awayTeamId: 'BYE' },
        { homeTeamId: 'BYE' },
        { awayVenueId: 'NONE' },
        { awayTeamId: '' },
        { awayTeamId: null },
      ];

      for (let i = 0; i < byeCases.length; i++) {
        const item = byeCases[i]!;
        const fix: Fixture = {
          id: `manual_bye_${i}`,
          homeTeamId: (item.homeTeamId as string) ?? 'h1',
          awayTeamId: ('awayTeamId' in item ? item.awayTeamId : 'a1') as string,
          homeVenueId: venue.id,
          awayVenueId: (item.awayVenueId as string) ?? 'v_away',
          roundNumber: 1,
          scheduledTime: 0,
          tableNumber: null,
          isBye: item.isBye as boolean | undefined,
        };

        expect(() => assignTableToFixture(fix, table, venue)).toThrow('BYE_TABLE_INVARIANT_VIOLATION');
        expect(fix.tableNumber).toBeNull();
        expect(table.state).toBe('AVAILABLE');
        expect(table.currentMatchId).toBeNull();
      }
    });

    it('5.3 randomized fuzzing with 200 mixed real and BYE fixtures preserves strict invariants', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_fuzz_mix', 'Fuzz Mix Hall', 8);

      const fixtures: Fixture[] = [];
      const isByeExpected: boolean[] = [];

      for (let i = 0; i < 200; i++) {
        const isBye = i % 3 === 0;
        isByeExpected.push(isBye);
        fixtures.push({
          id: `mix_${i}`,
          homeTeamId: `team_h_${i}`,
          awayTeamId: isBye ? (i % 2 === 0 ? 'BYE' : '') : `team_a_${i}`,
          homeVenueId: venue.id,
          awayVenueId: isBye && i % 4 === 0 ? 'NONE' : 'v_ext',
          roundNumber: Math.floor(i / 10) + 1,
          scheduledTime: i * 100,
          tableNumber: null,
          isBye: isBye ? true : undefined,
        });
      }

      const assignments = router.dispatchFixtures(fixtures, [venue]);
      expect(assignments.length).toBe(200);

      for (let i = 0; i < 200; i++) {
        const a = assignments[i]!;
        if (isByeExpected[i]) {
          expect(a.tableNumber).toBeNull();
          expect(a.tableId).toBeNull();
          expect(a.venueId).toBeNull();
        } else {
          if (a.tableNumber !== null) {
            expect(a.tableNumber).toBeGreaterThanOrEqual(1);
            expect(a.tableNumber).toBeLessThanOrEqual(8);
            expect(a.venueId).toBe(venue.id);
          }
        }
      }
    });
  });

  describe('6. Emergency Relocation Under Table Starvation', () => {
    it('6.1 transitions source table to MAINTENANCE and enqueues match if no tables free', () => {
      const venue = createVenueEnvironment('v_starve', 'Starvation Lounge', 2);
      venue.occupyTable('v_starve_t1', 'live_1');
      venue.occupyTable('v_starve_t2', 'live_2');

      const result = relocateMatch(
        {
          matchId: 'live_1',
          sourceTableId: 'v_starve_t1',
          venueId: venue.id,
          reason: 'BALL_RETURN_JAMMED',
        },
        venue
      );

      expect(result.success).toBe(false);
      expect(result.queued).toBe(true);
      expect(result.currentTableId).toBeNull();
      expect(result.targetTableNumber).toBeNull();

      // Source table must be quarantined in MAINTENANCE
      const source = venue.getTable('v_starve_t1')!;
      expect(source.state).toBe('MAINTENANCE');
      expect(source.currentMatchId).toBeNull();

      // Table 2 is still IN_MATCH
      const t2 = venue.getTable('v_starve_t2')!;
      expect(t2.state).toBe('IN_MATCH');
      expect(t2.currentMatchId).toBe('live_2');
    });
  });
});
