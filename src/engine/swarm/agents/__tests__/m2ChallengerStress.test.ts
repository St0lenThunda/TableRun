/**
 * @file m2ChallengerStress.test.ts
 * @description Adversarial empirical stress test harness for Milestone 2:
 * Autonomous Agent Archetypes & State Machines.
 *
 * Verifies 5 core system invariants:
 * 1. Strict BYE Table Invariant (odd competitor counts 7, 15, 13, 9, 3, 5; tableNumber === null, 0 tables consumed).
 * 2. Cloth Wear Degradation & Re-felting FSM (500 racks, monotonic decay, floor 0.10, maintenance <= 0.30, restoration to 1.0).
 * 3. Deferred Table Maintenance Invariant (wear <= 0.30 while IN_MATCH deferred until TABLE_LIBERATED).
 * 4. Calcutta Auction Syndicate Invariants (no self-outbid, 50% buyback equity refund & payout, candidateBid <= availableBudget).
 * 5. Ambient Noise Acoustic Model (<= 105 dB ceiling, exponential decay toward baseline).
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  createDirectorAgent,
  createVenueOperatorAgent,
  createSpectatorAgent,
  generatePowerOfTwoPairings,
  MAX_ACOUSTIC_CEILING_DB,
  MIN_CLOTH_WEAR,
  FRESH_CLOTH_WEAR,
  DEFAULT_REFELT_DURATION_MS,
  isVenueOperatorAgent,
  isSpectatorAgent,
  isDirectorAgent,
} from '../index';
import type { SimulationContext, Fixture, VenueEnvironment, TableEntity } from '../../core/types';

describe('Milestone 2 Adversarial Stress Suite — Empirical Challenge Harness', () => {
  // CHALLENGE 1: STRICT BYE TABLE INVARIANT
  describe('Challenge 1: Strict BYE Table Invariant (Odd Competitor Counts)', () => {
    function setupTournamentWorld(competitors: string[], tableCount: number) {
      const director = createDirectorAgent({ id: 'dir_adv', name: 'Adversarial TD', tournamentId: 'tourney_adv' });
      const tables: TableEntity[] = Array.from({ length: tableCount }, (_, i) => ({
        id: `tbl_${i + 1}`,
        venueId: 'v_main',
        tableNumber: i + 1,
        size: '9ft',
        state: 'AVAILABLE',
        currentMatchId: null,
      }));

      const venue: VenueEnvironment = {
        id: 'v_main',
        name: 'The Shark Tank',
        tables,
        capacity: 150,
        getAvailableTables: () => tables.filter((t) => t.state === 'AVAILABLE'),
        occupyTable: (tId, mId) => {
          const t = tables.find((x) => x.id === tId);
          if (t) { t.state = 'IN_MATCH'; t.currentMatchId = mId; }
        },
        liberateTable: (tId) => {
          const t = tables.find((x) => x.id === tId);
          if (t) { t.state = 'AVAILABLE'; t.currentMatchId = null; }
        },
      };

      const pairings = generatePowerOfTwoPairings(competitors);
      const fixtures = new Map<string, Fixture>();
      pairings.forEach((p, idx) => {
        fixtures.set(`fix_${idx + 1}`, {
          id: `fix_${idx + 1}`,
          homeTeamId: p.competitorA,
          awayTeamId: p.competitorB ?? '',
          homeVenueId: 'v_main',
          awayVenueId: p.isBye ? '' : 'v_main',
          roundNumber: 1,
          scheduledTime: 1000,
          tableNumber: null,
          isBye: p.isBye,
        });
      });

      const context: Partial<SimulationContext> = {
        currentTimestamp: 1000,
        fixtures,
        getAllVenues: () => [venue],
        getVenue: () => venue,
      };

      return { director, tables, fixtures, pairings, context: context as SimulationContext };
    }

    it('1.1: 7 competitors (odd count) -> 1 BYE, 3 real matches; 100% BYE fixtures retain tableNumber === null', () => {
      const comps7 = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
      const { director, tables, fixtures, pairings, context } = setupTournamentWorld(comps7, 8);

      expect(pairings.length).toBe(4);
      expect(pairings.filter((p) => p.isBye).length).toBe(1);
      director.dispatchPendingFixtures(context);

      for (const fix of fixtures.values()) {
        if (fix.isBye) expect(fix.tableNumber).toBeNull();
        else expect(fix.tableNumber).not.toBeNull();
      }
      expect(tables.filter((t) => t.state === 'IN_MATCH').length).toBe(3);
      expect(tables.filter((t) => t.state === 'AVAILABLE').length).toBe(5);
    });

    it('1.2: 15 competitors (odd count) -> 1 BYE, 7 real matches; 0 physical tables consumed by BYE', () => {
      const comps15 = Array.from({ length: 15 }, (_, i) => `comp_${i + 1}`);
      const { director, tables, fixtures, pairings, context } = setupTournamentWorld(comps15, 12);

      expect(pairings.length).toBe(8);
      expect(pairings.filter((p) => p.isBye).length).toBe(1);
      director.dispatchPendingFixtures(context);

      const byeFixtures = Array.from(fixtures.values()).filter((f) => f.isBye);
      expect(byeFixtures.length).toBe(1);
      expect(byeFixtures[0].tableNumber).toBeNull();

      const realFixtures = Array.from(fixtures.values()).filter((f) => !f.isBye);
      expect(realFixtures.length).toBe(7);
      for (const rf of realFixtures) expect(rf.tableNumber).toBeGreaterThan(0);
      expect(tables.filter((t) => t.state === 'IN_MATCH').length).toBe(7);
    });

    it('1.3: Heavy BYE counts (9, 13, 3, 5 competitors) never consume tables for any BYE slot', () => {
      for (const count of [9, 13, 3, 5]) {
        const comps = Array.from({ length: count }, (_, i) => `p_${i + 1}`);
        const { director, tables, fixtures, pairings, context } = setupTournamentWorld(comps, 16);
        director.dispatchPendingFixtures(context);

        const byeCount = pairings.filter((p) => p.isBye).length;
        const realCount = pairings.filter((p) => !p.isBye).length;
        const byesInFixture = Array.from(fixtures.values()).filter((f) => f.isBye);

        expect(byesInFixture.length).toBe(byeCount);
        for (const f of byesInFixture) expect(f.tableNumber).toBeNull();
        expect(tables.filter((t) => t.state === 'IN_MATCH').length).toBe(realCount);
      }
    });

    it('1.4: Table resource exhaustion: BYE fixtures remain null even when tables are starved', () => {
      const comps15 = Array.from({ length: 15 }, (_, i) => `comp_${i + 1}`);
      const { director, tables, fixtures, context } = setupTournamentWorld(comps15, 3);
      director.dispatchPendingFixtures(context);

      expect(tables.filter((t) => t.state === 'IN_MATCH').length).toBe(3);
      const byeFixture = Array.from(fixtures.values()).find((f) => f.isBye);
      expect(byeFixture?.tableNumber).toBeNull();
    });
  });

  // CHALLENGE 2: CLOTH WEAR DEGRADATION & RE-FELTING FSM
  describe('Challenge 2: Cloth Wear Degradation & Re-felting FSM', () => {
    it('2.1: 500 consecutive racks strictly degrade wear, never drop below 0.10 floor, and maintain state integrity', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_stress',
        name: 'Gus the Caretaker',
        venueId: 'v_hall',
        managedTableIds: ['t_stress'],
        clothWearPerRack: 0.005,
        clothWearThreshold: 0.30,
      });

      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 1000 };
      let previousWear = operator.getTableWear('t_stress');
      expect(previousWear).toBe(FRESH_CLOTH_WEAR);

      for (let rack = 1; rack <= 500; rack++) {
        operator.handleEvent(
          { id: `rack_evt_${rack}`, timestamp: 1000 + rack * 60000, type: 'RACK_COMPLETED', targetId: 't_stress', payload: { tableId: 't_stress' } },
          mockCtx as SimulationContext
        );

        const currentWear = operator.getTableWear('t_stress');
        expect(currentWear).toBeLessThanOrEqual(previousWear);
        expect(currentWear).toBeGreaterThanOrEqual(MIN_CLOTH_WEAR);
        expect(Number.isNaN(currentWear)).toBe(false);
        previousWear = currentWear;
      }

      expect(operator.getTableWear('t_stress')).toBe(MIN_CLOTH_WEAR);
      expect(operator.getTableRecord('t_stress')?.racksPlayed).toBe(500);
    });

    it('2.2: Re-felting FSM cycle restores wear to 1.0 after 30-min virtual cycle and resets rack count', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_refelt',
        name: 'Re-felting Master',
        venueId: 'v_hall',
        managedTableIds: ['t_felt'],
        clothWearPerRack: 0.10,
        clothWearThreshold: 0.30,
        reFeltDurationMs: DEFAULT_REFELT_DURATION_MS,
      });

      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 10000 };
      for (let i = 0; i < 8; i++) {
        operator.handleEvent(
          { id: `rack_${i}`, timestamp: 10000 + i * 1000, type: 'RACK_COMPLETED', targetId: 't_felt', payload: { tableId: 't_felt' } },
          mockCtx as SimulationContext
        );
      }

      expect(operator.getTableState('t_felt')).toBe('MAINTENANCE');
      expect(operator.getTableWear('t_felt')).toBeCloseTo(0.20);

      const completionTime = 10000 + DEFAULT_REFELT_DURATION_MS;
      const completionEvents = operator.handleEvent(
        { id: 'evt_maint_done', timestamp: completionTime, type: 'TABLE_MAINTENANCE_COMPLETED', targetId: 'op_refelt', payload: { tableId: 't_felt' } },
        { currentTimestamp: completionTime } as SimulationContext
      );

      expect(operator.getTableWear('t_felt')).toBe(FRESH_CLOTH_WEAR);
      expect(operator.getTableState('t_felt')).toBe('AVAILABLE');
      expect(operator.getTableRecord('t_felt')?.racksPlayed).toBe(0);
      expect(completionEvents.some((e) => e.type === 'TABLE_AVAILABLE')).toBe(true);
    });
  });

  // CHALLENGE 3: DEFERRED TABLE MAINTENANCE INVARIANT
  describe('Challenge 3: Deferred Table Maintenance Invariant', () => {
    it('3.1: Table IN_MATCH is NEVER interrupted when wear drops <= 0.30; transitions to MAINTENANCE on TABLE_LIBERATED', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_defer',
        name: 'Deferral Guard',
        venueId: 'v_hall',
        managedTableIds: ['t_active'],
        clothWearPerRack: 0.10,
        clothWearThreshold: 0.30,
        reFeltDurationMs: 1800000,
      });

      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 1000 };
      operator.handleEvent(
        { id: 'm_start', timestamp: 1000, type: 'MATCH_START', targetId: 't_active', payload: { tableId: 't_active' } },
        mockCtx as SimulationContext
      );
      expect(operator.getTableState('t_active')).toBe('IN_MATCH');

      for (let r = 1; r <= 8; r++) {
        const spawned = operator.handleEvent(
          { id: `rack_mid_${r}`, timestamp: 1000 + r * 30000, type: 'RACK_COMPLETED', targetId: 't_active', payload: { tableId: 't_active' } },
          mockCtx as SimulationContext
        );
        expect(spawned.length).toBe(0);
        expect(operator.getTableState('t_active')).toBe('IN_MATCH');
      }

      expect(operator.getTableRecord('t_active')?.pendingMaintenance).toBe(true);
      expect(operator.getTableWear('t_active')).toBeCloseTo(0.20);

      const liberationEvents = operator.handleEvent(
        { id: 'lib_evt', timestamp: 500000, type: 'TABLE_LIBERATED', targetId: 't_active', payload: { tableId: 't_active' } },
        { currentTimestamp: 500000 } as SimulationContext
      );

      expect(operator.getTableState('t_active')).toBe('MAINTENANCE');
      expect(operator.getTableRecord('t_active')?.pendingMaintenance).toBe(false);
      expect(liberationEvents.some((e) => e.type === 'TABLE_MAINTENANCE_START')).toBe(true);
      expect(liberationEvents.some((e) => e.type === 'TABLE_MAINTENANCE_COMPLETED')).toBe(true);
    });

    it('3.2: Table liberated with wear > 0.30 transitions directly to AVAILABLE without entering maintenance', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_healthy',
        name: 'Healthy Hall',
        venueId: 'v_hall',
        managedTableIds: ['t_healthy'],
        clothWearPerRack: 0.05,
        clothWearThreshold: 0.30,
      });

      operator.handleEvent(
        { id: 'm1', timestamp: 100, type: 'TABLE_ASSIGNED', targetId: 't_healthy', payload: { tableId: 't_healthy' } },
        { currentTimestamp: 100 } as SimulationContext
      );
      operator.handleEvent(
        { id: 'r1', timestamp: 200, type: 'RACK_COMPLETED', targetId: 't_healthy', payload: { tableId: 't_healthy' } },
        { currentTimestamp: 200 } as SimulationContext
      );

      const liberationEvents = operator.handleEvent(
        { id: 'lib', timestamp: 500, type: 'TABLE_LIBERATED', targetId: 't_healthy', payload: { tableId: 't_healthy' } },
        { currentTimestamp: 500 } as SimulationContext
      );

      expect(operator.getTableState('t_healthy')).toBe('AVAILABLE');
      expect(operator.getTableWear('t_healthy')).toBeCloseTo(0.95);
      expect(liberationEvents.some((e) => e.type === 'TABLE_AVAILABLE')).toBe(true);
      expect(liberationEvents.some((e) => e.type === 'TABLE_MAINTENANCE_START')).toBe(false);
    });
  });

  // CHALLENGE 4: CALCUTTA AUCTION SYNDICATE INVARIANTS
  describe('Challenge 4: Calcutta Auction Syndicate Invariants', () => {
    it('4.1: Self-outbid prevention: Spectator NEVER outbids their own active high bid across rapid event waves', () => {
      const spectator = createSpectatorAgent({ id: 'spec_strict', name: 'Strict Bidder', totalBudget: 1000, biddingAggression: 2.0 });
      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 1000 };

      const bid1 = spectator.handleEvent(
        {
          id: 'lot_open',
          timestamp: 1000,
          type: 'CALCUTTA_LOT_ON_BLOCK',
          targetId: 'lot_99',
          payload: { lotId: 'lot_99', playerId: 'star_player', fargoRate: 750, openingBid: 50 },
        },
        mockCtx as SimulationContext
      );

      expect(bid1.length).toBe(1);
      expect(bid1[0].payload.bidderId).toBe('spec_strict');
      expect(bid1[0].payload.amount).toBe(60);

      for (let i = 0; i < 20; i++) {
        const repeatEvents = spectator.handleEvent(
          {
            id: `bid_notify_${i}`,
            timestamp: 1000 + i * 50,
            type: 'CALCUTTA_BID_PLACED',
            targetId: 'lot_99',
            payload: { lotId: 'lot_99', playerId: 'star_player', bidderId: 'spec_strict', amount: 60, fargoRate: 750 },
          },
          mockCtx as SimulationContext
        );
        expect(repeatEvents.length).toBe(0);
      }
    });

    it('4.2: 50% Player Equity Buyback: availableBudget refunded 50% hammer price, and payout gives exactly 50% to spectator', () => {
      const spectator = createSpectatorAgent({ id: 'spec_syndicate', name: 'Syndicate Syndicate', totalBudget: 800 });
      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 2000 };

      spectator.handleEvent(
        {
          id: 'sold_evt',
          timestamp: 2000,
          type: 'CALCUTTA_LOT_SOLD',
          targetId: 'lot_alpha',
          payload: { lotId: 'lot_alpha', playerId: 'player_alpha', winnerId: 'spec_syndicate', amount: 400 },
        },
        mockCtx as SimulationContext
      );

      expect(spectator.availableBudget).toBe(400);
      expect(spectator.getPurchasedLots().get('lot_alpha')?.equityShare).toBe(1.0);

      spectator.handleEvent(
        {
          id: 'buyback_evt',
          timestamp: 3000,
          type: 'CALCUTTA_BUYBACK_EXERCISED',
          targetId: 'lot_alpha',
          payload: { lotId: 'lot_alpha', playerId: 'player_alpha' },
        },
        mockCtx as SimulationContext
      );

      expect(spectator.availableBudget).toBe(600);
      expect(spectator.getPurchasedLots().get('lot_alpha')?.equityShare).toBe(0.50);

      spectator.handleEvent(
        {
          id: 'purse_evt',
          timestamp: 10000,
          type: 'CALCUTTA_PURSE_DISTRIBUTED',
          targetId: 'lot_alpha',
          payload: { lotId: 'lot_alpha', grossPayout: 3000 },
        },
        mockCtx as SimulationContext
      );

      expect(spectator.availableBudget).toBe(2100);
      expect(spectator.getPurchasedLots().get('lot_alpha')?.winningsPaid).toBe(1500);
    });

    it('4.3: Budget constraints: Bid is strictly never placed when candidateBid > availableBudget', () => {
      const tightSpectator = createSpectatorAgent({ id: 'spec_poor', name: 'Penniless Pete', totalBudget: 75, minBidIncrement: 10, biddingAggression: 2.5 });
      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 1000 };

      const bids = tightSpectator.handleEvent(
        {
          id: 'lot_exp',
          timestamp: 1000,
          type: 'CALCUTTA_LOT_ON_BLOCK',
          targetId: 'lot_exp',
          payload: { lotId: 'lot_exp', playerId: 'p1', fargoRate: 800, openingBid: 70 },
        },
        mockCtx as SimulationContext
      );
      expect(bids.length).toBe(0);

      const exactBids = tightSpectator.handleEvent(
        {
          id: 'lot_exact',
          timestamp: 1000,
          type: 'CALCUTTA_LOT_ON_BLOCK',
          targetId: 'lot_exact',
          payload: { lotId: 'lot_exact', playerId: 'p1', fargoRate: 800, openingBid: 65 },
        },
        mockCtx as SimulationContext
      );
      expect(exactBids.length).toBe(1);
      expect(exactBids[0].payload.amount).toBe(75);
    });
  });

  // CHALLENGE 5: AMBIENT NOISE ACOUSTIC MODEL
  describe('Challenge 5: Ambient Noise Acoustic Model', () => {
    it('5.1: 50 simultaneous CROWD_CHEER bursts at 100% room capacity stay clamped <= 105 dB ceiling', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_acoustic',
        name: 'Acoustic Operator',
        venueId: 'v_loud',
        maxCapacity: 50,
        baseNoiseDb: 50,
        peakNoiseDb: 90,
      });

      operator.setOccupancy(50);
      const mockCtx: Partial<SimulationContext> = { currentTimestamp: 10000 };

      for (let i = 0; i < 50; i++) {
        operator.handleEvent(
          { id: `cheer_${i}`, timestamp: 10000, type: 'CROWD_CHEER', targetId: 'v_loud', payload: { decibelBoost: 35 } },
          mockCtx as SimulationContext
        );
      }

      const peakNoise = operator.getAmbientNoiseDb(10000);
      expect(peakNoise).toBeLessThanOrEqual(MAX_ACOUSTIC_CEILING_DB);
      expect(peakNoise).toBe(MAX_ACOUSTIC_CEILING_DB);
    });

    it('5.2: Exponential decay over virtual time decays monotonically toward baseline', () => {
      const operator = createVenueOperatorAgent({
        id: 'op_decay',
        name: 'Decay Operator',
        venueId: 'v_decay',
        maxCapacity: 100,
        baseNoiseDb: 45,
        peakNoiseDb: 85,
        noiseDecayRatePerSec: 0.10,
      });

      operator.setOccupancy(0);
      operator.injectTransientNoise(30, 10000);
      const initialNoise = operator.getAmbientNoiseDb(10000);
      expect(initialNoise).toBe(75);

      const noiseAt5s = operator.getAmbientNoiseDb(15000);
      expect(noiseAt5s).toBeCloseTo(63.20, 1);
      expect(noiseAt5s).toBeLessThan(initialNoise);

      const noiseAt20s = operator.getAmbientNoiseDb(30000);
      expect(noiseAt20s).toBeLessThan(noiseAt5s);

      const noiseAt100s = operator.getAmbientNoiseDb(110000);
      expect(noiseAt100s).toBeCloseTo(45, 1);
      expect(noiseAt100s).toBeGreaterThanOrEqual(45);
    });
  });

  // CHALLENGE 6: BARREL EXPORTS & RUNTIME TYPE GUARDS
  describe('Challenge 6: Barrel Exports & Runtime Type Guards', () => {
    it('verifies runtime type guards correctly discriminate agent archetypes', () => {
      const director = createDirectorAgent({ id: 'd1', name: 'Dan', tournamentId: 't1' });
      const operator = createVenueOperatorAgent({ id: 'o1', name: 'Op', venueId: 'v1' });
      const spectator = createSpectatorAgent({ id: 's1', name: 'Spec' });

      expect(isDirectorAgent(director)).toBe(true);
      expect(isDirectorAgent(operator)).toBe(false);

      expect(isVenueOperatorAgent(operator)).toBe(true);
      expect(isVenueOperatorAgent(spectator)).toBe(false);

      expect(isSpectatorAgent(spectator)).toBe(true);
      expect(isSpectatorAgent(director)).toBe(false);
    });
  });
});
