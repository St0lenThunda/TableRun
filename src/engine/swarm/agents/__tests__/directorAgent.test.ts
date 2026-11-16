/**
 * @file directorAgent.test.ts
 * @description Comprehensive unit tests for DirectorAgent archetype.
 * Verifies power-of-2 bracket seeding, auto-table dispatching with strict BYE table invariants,
 * 30s shot clock officiating with extension banks, and multi-category dispute arbitration.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  DirectorAgent,
  createDirectorAgent,
  generatePowerOfTwoPairings,
} from '../index';
import type {
  SimulationEvent,
  SimulationContext,
  Fixture,
  VenueEnvironment,
  TableEntity,
} from '../../core/types';

describe('DirectorAgent — Bracket Seeding & Pairings', () => {
  it('seeds standard power-of-2 bracket and assigns BYE slots correctly', () => {
    const competitors = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    const pairings = generatePowerOfTwoPairings(competitors);

    // 6 competitors rounds up to 8 slots -> 4 round-1 matches
    expect(pairings.length).toBe(4);
    expect(pairings[0].competitorA).toBe('c1');
    expect(pairings[0].competitorB).toBeNull(); // Seed 1 plays BYE (seed 8)
    expect(pairings[0].isBye).toBe(true);

    expect(pairings[1].competitorA).toBe('c2');
    expect(pairings[1].competitorB).toBeNull(); // Seed 2 plays BYE (seed 7)
    expect(pairings[1].isBye).toBe(true);

    expect(pairings[2].competitorA).toBe('c3');
    expect(pairings[2].competitorB).toBe('c6'); // Seed 3 plays Seed 6
    expect(pairings[2].isBye).toBe(false);

    expect(pairings[3].competitorA).toBe('c4');
    expect(pairings[3].competitorB).toBe('c5'); // Seed 4 plays Seed 5
    expect(pairings[3].isBye).toBe(false);
  });

  it('throws an error if fewer than 2 competitors are provided', () => {
    expect(() => generatePowerOfTwoPairings(['c1'])).toThrow(RangeError);
  });
});

describe('DirectorAgent — Auto-Table Dispatching & The BYE Table Invariant', () => {
  let director: DirectorAgent;
  let mockContext: Partial<SimulationContext>;
  let fixtures: Map<string, Fixture>;
  let tables: TableEntity[];

  beforeEach(() => {
    director = createDirectorAgent({
      id: 'dir_1',
      name: 'Tournament Director Dan',
      tournamentId: 'tourney_99',
    });

    tables = [
      {
        id: 't1',
        venueId: 'v1',
        tableNumber: 1,
        size: '9ft',
        state: 'AVAILABLE',
        currentMatchId: null,
        clothWear: 1.0,
      },
    ];

    const mockVenue: VenueEnvironment = {
      id: 'v1',
      name: 'Cue Club',
      tables,
      capacity: 100,
      noiseLevel: 50,
      getAvailableTables() {
        return tables.filter((t) => t.state === 'AVAILABLE');
      },
      occupyTable(tableId, matchId) {
        const t = tables.find((x) => x.id === tableId);
        if (t) {
          t.state = 'IN_MATCH';
          t.currentMatchId = matchId;
        }
      },
      liberateTable(tableId) {
        const t = tables.find((x) => x.id === tableId);
        if (t) {
          t.state = 'AVAILABLE';
          t.currentMatchId = null;
        }
      },
    };

    fixtures = new Map();
    mockContext = {
      currentTimestamp: 1000,
      fixtures,
      getAllVenues: () => [mockVenue],
      getVenue: () => mockVenue,
    };
  });

  it('strictly preserves BYE Table Invariant: tableNumber is null and no table is consumed', () => {
    fixtures.set('fix_bye', {
      id: 'fix_bye',
      homeTeamId: 'team_a',
      awayTeamId: '',
      homeVenueId: 'v1',
      awayVenueId: '',
      roundNumber: 1,
      scheduledTime: 1000,
      tableNumber: null,
      isBye: true,
    });

    const spawned = director.dispatchPendingFixtures(mockContext as SimulationContext);

    expect(fixtures.get('fix_bye')?.tableNumber).toBeNull();
    expect(tables[0].state).toBe('AVAILABLE');
    expect(spawned.length).toBe(0);
  });

  it('dispatches regular match to available table with 60s pager event', () => {
    fixtures.set('fix_real', {
      id: 'fix_real',
      homeTeamId: 'team_a',
      awayTeamId: 'team_b',
      homeVenueId: 'v1',
      awayVenueId: 'v1',
      roundNumber: 1,
      scheduledTime: 1000,
      tableNumber: null,
      isBye: false,
    });

    const spawned = director.dispatchPendingFixtures(mockContext as SimulationContext);

    expect(fixtures.get('fix_real')?.tableNumber).toBe(1);
    expect(tables[0].state).toBe('IN_MATCH');
    expect(spawned.length).toBe(2);
    expect(spawned[0].type).toBe('TABLE_ASSIGNED');
    expect(spawned[1].type).toBe('PLAYER_CALLED_TO_TABLE');
    expect(spawned[1].payload.pagerTimeoutSec).toBe(60);
  });
});

describe('DirectorAgent — Shot Clock Officiating', () => {
  let director: DirectorAgent;

  beforeEach(() => {
    director = createDirectorAgent({
      id: 'dir_clock',
      name: 'Ref Dan',
      tournamentId: 'tourney_1',
      defaultShotClockSec: 30,
      breakShotClockSec: 60,
      extensionSec: 30,
      maxExtensionsPerRack: 1,
    });
  });

  it('starts 30s shot clock and schedules 10s warning and expiration', () => {
    const event: SimulationEvent = {
      id: 'e_shot_start',
      timestamp: 10000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'match_1',
      payload: { matchId: 'match_1', playerId: 'p1', tableId: 't1', isBreakShot: false },
    };

    const spawned = director.startShotClock(event);
    expect(spawned.length).toBe(2);

    expect(spawned[0].type).toBe('SHOT_CLOCK_WARNING');
    expect(spawned[0].timestamp).toBe(10000 + 20000); // 10s before 30s expiration

    expect(spawned[1].type).toBe('SHOT_CLOCK_EXPIRED');
    expect(spawned[1].timestamp).toBe(10000 + 30000 + 1); // +1ms monotonic guard
  });

  it('starts 60s shot clock for break shots', () => {
    const event: SimulationEvent = {
      id: 'e_break_start',
      timestamp: 10000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'match_1',
      payload: { matchId: 'match_1', playerId: 'p1', tableId: 't1', isBreakShot: true },
    };

    const spawned = director.startShotClock(event);
    expect(spawned[1].timestamp).toBe(10000 + 60000 + 1);
  });

  it('grants 30s extension when bank is available and rejects when bank is exhausted', () => {
    director.startShotClock({
      id: 'start',
      timestamp: 1000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    });

    // Request extension 1
    const ext1 = director.handleExtensionRequest({
      id: 'req1',
      timestamp: 20000,
      type: 'SHOT_CLOCK_EXTENSION',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    });
    expect(ext1.length).toBe(2);
    expect(ext1[0].payload.granted).toBe(true);

    // Request extension 2 (should be rejected: bank exhausted)
    const ext2 = director.handleExtensionRequest({
      id: 'req2',
      timestamp: 30000,
      type: 'SHOT_CLOCK_EXTENSION',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    });
    expect(ext2.length).toBe(1);
    expect(ext2[0].payload.granted).toBe(false);
  });

  it('clears active shot clock cleanly upon SHOT_EXECUTED without foul', () => {
    director.startShotClock({
      id: 'start',
      timestamp: 1000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    });

    director.clearShotClock({
      id: 'shot_done',
      timestamp: 15000,
      type: 'SHOT_EXECUTED',
      targetId: 'm1',
      payload: { matchId: 'm1' },
    });

    // Expiration fires afterwards
    const expiredResp = director.handleShotClockExpired({
      id: 'exp',
      timestamp: 31001,
      type: 'SHOT_CLOCK_EXPIRED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    });

    expect(expiredResp.length).toBe(0); // Clean drop, no foul!
    expect(director.getShotClockFoulCount()).toBe(0);
  });

  it('issues TIME_FOUL_CALLED with BALL_IN_HAND on expiration', () => {
    director.startShotClock({
      id: 'start',
      timestamp: 1000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1', tableId: 't1' },
    });

    const foulResp = director.handleShotClockExpired({
      id: 'exp',
      timestamp: 31001,
      type: 'SHOT_CLOCK_EXPIRED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1', tableId: 't1' },
    });

    expect(foulResp.length).toBe(1);
    expect(foulResp[0].type).toBe('TIME_FOUL_CALLED');
    expect(foulResp[0].payload.penalty).toBe('BALL_IN_HAND');
    expect(director.getShotClockFoulCount()).toBe(1);
  });
});

describe('DirectorAgent — Dispute Arbitration', () => {
  let director: DirectorAgent;

  beforeEach(() => {
    director = createDirectorAgent({ id: 'dir_arb', name: 'Judge Dan', tournamentId: 'tourney_arb' });
  });

  it('arbitrates SIGNATURE_DEADLOCK with administrative override signature', () => {
    const spawned = director.handleDisputeRaised({
      id: 'd1',
      timestamp: 5000,
      type: 'DISPUTE_RAISED',
      targetId: 'match_1',
      payload: {
        category: 'SIGNATURE_DEADLOCK',
        matchId: 'match_1',
        reportingAgentId: 'cap_home',
        description: 'Away captain left the building without signing scorecard',
      },
    });

    expect(spawned.length).toBe(2);
    expect(spawned[0].type).toBe('DISPUTE_RESOLVED');
    expect(spawned[0].payload.ruling).toBe('ADMINISTRATIVE_SIGN');
    expect(spawned[1].type).toBe('MATCH_RESUMED');
    expect(director.getArbitratedCount()).toBe(1);
  });

  it('arbitrates EQUIPMENT_FAILURE with table relocation and re-rack', () => {
    const spawned = director.handleDisputeRaised({
      id: 'd2',
      timestamp: 6000,
      type: 'DISPUTE_RAISED',
      targetId: 'match_2',
      payload: {
        category: 'EQUIPMENT_FAILURE',
        matchId: 'match_2',
        reportingAgentId: 'player_1',
        description: 'Slate seam separation',
      },
    });

    expect(spawned[0].payload.ruling).toBe('RE_RACK');
    expect(spawned[0].payload.penaltyAssessed).toBe('TABLE_RELOCATION_ORDERED');
  });

  it('revokes officiating authority when SUSPENDED: drops shot clocks, disputes, and dispatch', () => {
    director.transitionTo('SUSPENDED', 'Director under ethics investigation');
    expect(director.status).toBe('SUSPENDED');

    const clockEvt: SimulationEvent = {
      id: 'sc_susp',
      timestamp: 1000,
      type: 'SHOT_CLOCK_STARTED',
      targetId: 'm1',
      payload: { matchId: 'm1', playerId: 'p1' },
    };
    expect(director.startShotClock(clockEvt)).toEqual([]);

    const disputeEvt: SimulationEvent = {
      id: 'disp_susp',
      timestamp: 2000,
      type: 'DISPUTE_RAISED',
      targetId: 'm1',
      payload: { matchId: 'm1', category: 'SIGNATURE_DEADLOCK' },
    };
    expect(director.handleDisputeRaised(disputeEvt)).toEqual([]);
  });
});
