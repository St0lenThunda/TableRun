/**
 * @file venueRouter.test.ts
 * @description Comprehensive unit test suite for VenueRouterImpl, dynamic table packing,
 * strict BYE table invariant enforcement, inter-venue travel, and emergency relocation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  createVenueRouter,
  isByeFixture,
  assignTableToFixture,
  invertScheduleHalf,
  relocateMatch,
} from '../venueRouter';
import { createVenueEnvironment } from '../venueEnvironment';
import type { Fixture } from '../../core/types';

describe('VenueRouter Subsystem (Milestone 3)', () => {
  describe('1. Dynamic Table Packing Across Asymmetric Venues', () => {
    it('1.1 auto-allocates matches across venues without overbooking', () => {
      const router = createVenueRouter();
      const v1 = createVenueEnvironment('v1', 'Shooters Downtown', 2);
      const v2 = createVenueEnvironment('v2', 'Diamond Lounge', 3);

      const fixtures: Fixture[] = [
        { id: 'fix_1', homeTeamId: 't1', awayTeamId: 't2', homeVenueId: 'v1', awayVenueId: 'v2', roundNumber: 1, scheduledTime: 100, tableNumber: null },
        { id: 'fix_2', homeTeamId: 't3', awayTeamId: 't4', homeVenueId: 'v1', awayVenueId: 'v2', roundNumber: 1, scheduledTime: 100, tableNumber: null },
        { id: 'fix_3', homeTeamId: 't5', awayTeamId: 't6', homeVenueId: 'v1', awayVenueId: 'v2', roundNumber: 1, scheduledTime: 100, tableNumber: null }, // Over capacity for v1!
        { id: 'fix_4', homeTeamId: 't7', awayTeamId: 't8', homeVenueId: 'v2', awayVenueId: 'v1', roundNumber: 1, scheduledTime: 100, tableNumber: null },
      ];

      const assignments = router.dispatchFixtures(fixtures, [v1, v2]);

      expect(assignments.length).toBe(4);

      // Fix 1 & 2 occupy v1 tables 1 and 2
      expect(assignments[0]?.tableNumber).toBe(1);
      expect(assignments[0]?.venueId).toBe('v1');
      expect(assignments[1]?.tableNumber).toBe(2);
      expect(assignments[1]?.venueId).toBe('v1');

      // Fix 3 exceeds capacity for v1 (2 tables total) -> queued awaiting table
      expect(assignments[2]?.tableNumber).toBeNull();
      expect(assignments[2]?.tableId).toBeNull();
      expect(assignments[2]?.venueId).toBe('v1');

      // Fix 4 occupies v2 table 1
      expect(assignments[3]?.tableNumber).toBe(1);
      expect(assignments[3]?.venueId).toBe('v2');

      // Check physical state
      expect(v1.getAvailableTables().length).toBe(0);
      expect(v2.getAvailableTables().length).toBe(2);
    });

    it('1.2 assigns tables in deterministic ascending table number order', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_det', 'Deterministic Lounge', 4);

      const fixtures: Fixture[] = [
        { id: 'f1', homeTeamId: 't1', awayTeamId: 't2', homeVenueId: 'v_det', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null },
        { id: 'f2', homeTeamId: 't3', awayTeamId: 't4', homeVenueId: 'v_det', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null },
      ];

      const assignments = router.dispatchFixtures(fixtures, [venue]);
      expect(assignments[0]?.tableNumber).toBe(1);
      expect(assignments[1]?.tableNumber).toBe(2);
    });

    it('1.3 handles empty input arrays and missing venues gracefully', () => {
      const router = createVenueRouter();
      expect(router.dispatchFixtures([], [])).toEqual([]);

      const unknownVenueFix: Fixture = {
        id: 'f_ghost',
        homeTeamId: 't1',
        awayTeamId: 't2',
        homeVenueId: 'ghost_venue',
        awayVenueId: '',
        roundNumber: 1,
        scheduledTime: 0,
        tableNumber: null,
      };

      const assignments = router.dispatchFixtures([unknownVenueFix], []);
      expect(assignments[0]?.tableNumber).toBeNull();
      expect(assignments[0]?.venueId).toBeNull();
    });
  });

  describe('2. Strict BYE Table Invariant Enforcement', () => {
    it('2.1 strictly assigns null tableNumber, tableId, and venueId to BYE fixtures', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_bye', 'Bye Arena', 4);

      const byeFixtures: Fixture[] = [
        { id: 'b1', homeTeamId: 't1', awayTeamId: 'BYE', homeVenueId: 'v_bye', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null, isBye: true },
        { id: 'b2', homeTeamId: 'BYE', awayTeamId: 't2', homeVenueId: 'v_bye', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null },
        { id: 'b3', homeTeamId: 't3', awayTeamId: '', homeVenueId: 'v_bye', awayVenueId: 'NONE', roundNumber: 1, scheduledTime: 0, tableNumber: null },
      ];

      const assignments = router.dispatchFixtures(byeFixtures, [venue]);

      for (const a of assignments) {
        expect(a.tableNumber).toBeNull();
        expect(a.tableId).toBeNull();
        expect(a.venueId).toBeNull();
      }
    });

    it('2.2 never decrements available physical tables in host venue when BYEs are dispatched', () => {
      const router = createVenueRouter();
      const venue = createVenueEnvironment('v_hold', 'Holding Lounge', 4);
      expect(venue.getAvailableTables().length).toBe(4);

      const fixtures: Fixture[] = [
        { id: 'bye_1', homeTeamId: 't1', awayTeamId: 'BYE', homeVenueId: 'v_hold', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null, isBye: true },
        { id: 'real_1', homeTeamId: 't2', awayTeamId: 't3', homeVenueId: 'v_hold', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null },
      ];

      const assignments = router.dispatchFixtures(fixtures, [venue]);

      expect(assignments[0]?.tableNumber).toBeNull();
      expect(assignments[1]?.tableNumber).toBe(1);

      // 4 original - 1 real match = 3 tables remaining (BYE consumed 0 tables)
      expect(venue.getAvailableTables().length).toBe(3);
    });

    it('2.3 throws BYE_TABLE_INVARIANT_VIOLATION if manual table assignment is attempted on a BYE', () => {
      const venue = createVenueEnvironment('v_guard', 'Guard Lounge', 2);
      const table = venue.tables[0]!;

      const byeFixture: Fixture = {
        id: 'fix_bye_manual',
        homeTeamId: 't1',
        awayTeamId: 'BYE',
        homeVenueId: 'v_guard',
        awayVenueId: '',
        roundNumber: 1,
        scheduledTime: 0,
        tableNumber: null,
        isBye: true,
      };

      expect(() => assignTableToFixture(byeFixture, table, venue)).toThrow('BYE_TABLE_INVARIANT_VIOLATION');
      expect(byeFixture.tableNumber).toBeNull();
      expect(venue.getAvailableTables().length).toBe(2);
    });

    it('2.4 canonical isByeFixture correctly detects all BYE variations', () => {
      expect(isByeFixture({ isBye: true } as Fixture)).toBe(true);
      expect(isByeFixture({ awayTeamId: 'BYE' } as Fixture)).toBe(true);
      expect(isByeFixture({ homeTeamId: 'BYE' } as Fixture)).toBe(true);
      expect(isByeFixture({ awayVenueId: 'NONE' } as Fixture)).toBe(true);
      expect(isByeFixture({ awayTeamId: '' } as Fixture)).toBe(true);
      // @ts-expect-error test null opponent
      expect(isByeFixture({ awayTeamId: null } as Fixture)).toBe(true);
      expect(isByeFixture({ awayTeamId: 't2', homeTeamId: 't1' } as Fixture)).toBe(false);
    });
  });

  describe('3. Inter-Venue Travel Routing & Second-Half Round Inversion', () => {
    it('3.1 calculates inter-venue travel distances accurately', () => {
      const distanceMatrix = {
        downtown: { uptown: 8.5, suburbs: 15.2 },
        uptown: { suburbs: 12.0 },
      };

      const router = createVenueRouter({ travelDistances: distanceMatrix });

      // Direct lookup
      expect(router.getTravelDistance('downtown', 'uptown')).toBe(8.5);
      // Symmetric lookup
      expect(router.getTravelDistance('suburbs', 'downtown')).toBe(15.2);
      // Same venue is 0
      expect(router.getTravelDistance('downtown', 'downtown')).toBe(0);
      // Unregistered venue is 0
      expect(router.getTravelDistance('downtown', 'unknown')).toBe(0);
    });

    it('3.2 inverts home and away pairings for the second half of a season', () => {
      const firstHalf: Fixture[] = [
        { id: 'w1_f1', homeTeamId: 'team_a', awayTeamId: 'team_b', homeVenueId: 'venue_a', awayVenueId: 'venue_b', roundNumber: 1, scheduledTime: 1000, tableNumber: 1 },
        { id: 'w1_f2', homeTeamId: 'team_c', awayTeamId: 'BYE', homeVenueId: 'venue_c', awayVenueId: '', roundNumber: 1, scheduledTime: 1000, tableNumber: null, isBye: true },
      ];

      const secondHalf = invertScheduleHalf(firstHalf, 7, 7 * 24 * 3600 * 1000);

      expect(secondHalf.length).toBe(2);

      // Match 1: Inverted
      const invMatch = secondHalf[0]!;
      expect(invMatch.id).toBe('w1_f1_inv');
      expect(invMatch.homeTeamId).toBe('team_b');
      expect(invMatch.awayTeamId).toBe('team_a');
      expect(invMatch.homeVenueId).toBe('venue_b');
      expect(invMatch.awayVenueId).toBe('venue_a');
      expect(invMatch.roundNumber).toBe(8);
      expect(invMatch.tableNumber).toBeNull(); // Reset awaiting live table dispatch

      // Match 2: BYE preserved
      const invBye = secondHalf[1]!;
      expect(invBye.isBye).toBe(true);
      expect(invBye.tableNumber).toBeNull();
    });
  });

  describe('4. Emergency Table Relocation (Zero-Score-Loss Transfer)', () => {
    it('4.1 relocates live match to available table, flags source table for MAINTENANCE', () => {
      const venue = createVenueEnvironment('v_reloc', 'Relocation Arena', 3);
      // Occupy table 1 with active match
      venue.occupyTable('v_reloc_t1', 'match_championship');

      const result = relocateMatch(
        {
          matchId: 'match_championship',
          sourceTableId: 'v_reloc_t1',
          venueId: venue.id,
          reason: 'CLOTH_TEAR_AGGRESSIVE_JUMP',
        },
        venue
      );

      expect(result.success).toBe(true);
      expect(result.queued).toBe(false);
      expect(result.previousTableId).toBe('v_reloc_t1');
      expect(result.currentTableId).toBe('v_reloc_t2'); // Next available table
      expect(result.targetTableNumber).toBe(2);

      // Verify physical states
      const source = venue.getTable('v_reloc_t1')!;
      const target = venue.getTable('v_reloc_t2')!;
      expect(source.state).toBe('MAINTENANCE');
      expect(source.currentMatchId).toBeNull();
      expect(target.state).toBe('IN_MATCH');
      expect(target.currentMatchId).toBe('match_championship');
    });

    it('4.2 enqueues relocation if zero alternate tables are available', () => {
      const venue = createVenueEnvironment('v_crowded', 'Full Arena', 2);
      venue.occupyTable('v_crowded_t1', 'match_1');
      venue.occupyTable('v_crowded_t2', 'match_2');

      // Table 1 fails but Table 2 is also occupied
      const result = relocateMatch(
        {
          matchId: 'match_1',
          sourceTableId: 'v_crowded_t1',
          venueId: venue.id,
          reason: 'DROP_POCKET_FAILURE',
        },
        venue
      );

      expect(result.success).toBe(false);
      expect(result.queued).toBe(true);
      expect(result.currentTableId).toBeNull();
      expect(venue.getTable('v_crowded_t1')?.state).toBe('MAINTENANCE');
    });
  });
});
