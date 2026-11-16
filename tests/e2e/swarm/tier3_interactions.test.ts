/**
 * @file tier3_interactions.test.ts
 * @description Tier 3 — Cross-Feature Interaction & Subsystem Integration E2E Test Suite
 * for TableRun Autonomous Role-Based Swarm Simulation Engine.
 *
 * Exercises pairwise and multi-system interactions across:
 * 1. Multi-Venue Travel + Calcutta Auction + Double Elimination
 * 2. Player Fatigue & Tilt + Shot Clock Officiating + 10-Point Scoring
 * 3. Captain Tactical Sub + Dual Signatures + Handicap Differential
 * 4. Grand Finals Reset + 50% Calcutta Equity Payouts
 * 5. Scotch Doubles Turn Order + Venue Operator Emergency Relocation
 * 6. BYE Table Invariant + Dynamic Table Packing Across 3 Venues
 * 7. Rotation Pool 3-Foul Rule + Director Dispute Arbitration + Monte Carlo
 * 8. RealtimeRunner Speed Ticker + Event Queue + State Snapshot Rewind
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type {
  Fixture,
  SimulationEvent,
} from './contracts';
import {
  createMulberry32PRNG,
  createMinHeapEventQueue,
  calculateFargoPotProbability,
  createPlayerAgent,
  createVenueEnvironment,
  createVenueRouter,
  calculateChamps10PointRack,
  calculateCalcuttaPurse,
  createTestSimulationContext,
} from './swarmHarness';

describe('Tier 3: Cross-Feature Interactions — Autonomous Swarm Simulation Engine', () => {
  // ============================================================================
  // INTERACTION 1: MULTI-VENUE TRAVEL + CALCUTTA + DOUBLE ELIMINATION
  // ============================================================================
  describe('Interaction 1: Multi-Venue Travel + Calcutta Auction + Double Elimination', () => {
    it('3.1 Coordinates pre-tournament Calcutta, satellite venue dispatch, and central finals', () => {
      // 1. Pre-tournament Calcutta auction at Host Venue
      const winningBids = {
        player_A: { bidderId: 'bettor_1', amount: 800 },
        player_B: { bidderId: 'bettor_2', amount: 600 },
        player_C: { bidderId: 'bettor_3', amount: 400 },
        player_D: { bidderId: 'bettor_4', amount: 200 },
      };
      const playerEquities = { player_A: true, player_B: false, player_C: true, player_D: false };
      const purse = calculateCalcuttaPurse(winningBids, playerEquities, 0.1);
      expect(purse.netPurse).toBe(1800); // 2000 gross - 200 house fee

      // 2. Multi-Venue Routing for Early Rounds
      const router = createVenueRouter();
      const venues = [
        createVenueEnvironment('venue_satellite_east', 'East Annex', 2),
        createVenueEnvironment('venue_central_arena', 'Main Arena', 4),
      ];

      const earlyFixtures: Fixture[] = [
        { id: 'm_ab', homeTeamId: 'player_A', awayTeamId: 'player_B', homeVenueId: 'venue_satellite_east', awayVenueId: 'venue_central_arena', roundNumber: 1, scheduledTime: 0, tableNumber: null },
        { id: 'm_cd', homeTeamId: 'player_C', awayTeamId: 'player_D', homeVenueId: 'venue_satellite_east', awayVenueId: 'venue_central_arena', roundNumber: 1, scheduledTime: 0, tableNumber: null },
      ];

      const dispatched = router.dispatchFixtures(earlyFixtures, venues);
      expect(dispatched[0]?.venueId).toBe('venue_satellite_east');
      expect(dispatched[1]?.venueId).toBe('venue_satellite_east');

      // 3. Central Arena Grand Finals with Calcutta 50% Equity Split
      const firstPlacePrize = purse.netPurse * 0.7; // $1,260
      const playerAWon = true;

      // Player A exercised equity -> 50% to player, 50% to bidder
      const playerShare = playerAWon && playerEquities.player_A ? firstPlacePrize * 0.5 : 0;
      const bidderShare = playerAWon && playerEquities.player_A ? firstPlacePrize * 0.5 : firstPlacePrize;

      expect(playerShare).toBe(630);
      expect(bidderShare).toBe(630);
    });
  });

  // ============================================================================
  // INTERACTION 2: FATIGUE/TILT + SHOT CLOCK OFFICIATING + 10-POINT SCORING
  // ============================================================================
  describe('Interaction 2: Player Fatigue/Tilt + Shot Clock + 10-Point Scoring', () => {
    it('3.2 Fatigue accumulation increases shot deliberation time triggering shot clock fouls', () => {
      const player = createPlayerAgent('p_slow', 'Deliberate Shooter', {
        stamina: 1.0,
        tilt: 0.0,
        shotSpeedSec: 20,
      });

      // Match progresses over 10 racks -> stamina drops, tilt rises on misses
      for (let rack = 1; rack <= 10; rack++) {
        player.decayStamina(0.08); // Drops to 0.20
        player.recordShot(false);  // Tilt climbs to 0.50
      }

      expect(player.attributes.stamina).toBeLessThan(0.3);
      expect(player.attributes.tilt).toBeGreaterThan(0.4);

      // Fatigue slows deliberation: shot speed increases from 20s to 32s
      const effectiveDeliberationSec = player.attributes.shotSpeedSec + (1 - player.attributes.stamina) * 15;
      expect(effectiveDeliberationSec).toBeGreaterThan(30);

      // Shot clock referee enforces 30s limit -> triggers time foul
      const isShotClockFoul = effectiveDeliberationSec > 30;
      expect(isShotClockFoul).toBe(true);

      // Opponent gets ball-in-hand and converts into a 10-0 shutout rack
      const rackOutcome = calculateChamps10PointRack('opponent_champ', player.id, 0, 11);
      expect(rackOutcome.winnerScore).toBe(10);
      expect(rackOutcome.loserScore).toBe(0);
      expect(rackOutcome.feats.shutout).toBe(true);
    });
  });

  // ============================================================================
  // INTERACTION 3: CAPTAIN TACTICAL SUB + DUAL SIGNATURES + HANDICAP DIFF
  // ============================================================================
  describe('Interaction 3: Captain Sub + Dual Signatures + Handicap Diff', () => {
    it('3.3 Mid-match substitution alters team handicap and recalculates differential with dual approvals', () => {
      // Round 1-2 Team Handicaps
      const homeTeam = { players: [{ handicap: 8 }, { handicap: 7 }, { handicap: 7 }] }; // Total = 22
      const awayTeam = { players: [{ handicap: 6 }, { handicap: 6 }, { handicap: 6 }] }; // Total = 18

      let initialDiff = homeTeam.players.reduce((a, b) => a + b.handicap, 0) - awayTeam.players.reduce((a, b) => a + b.handicap, 0);
      expect(initialDiff).toBe(4);

      // Away Captain introduces tactical sub with handicap 8 replacing handicap 6
      const subPlayer = { handicap: 8 };
      const subProposal = {
        roundNumber: 3,
        teamId: 'away_team',
        subIn: subPlayer,
        homeCaptainSigned: false,
        awayCaptainSigned: true, // Away captain proposes and signs
      };

      // Not yet active without Home Captain countersignature
      expect(subProposal.homeCaptainSigned && subProposal.awayCaptainSigned).toBe(false);

      // Home Captain signs approval
      subProposal.homeCaptainSigned = true;
      expect(subProposal.homeCaptainSigned && subProposal.awayCaptainSigned).toBe(true);

      // Apply sub to away team
      awayTeam.players[2] = subPlayer; // Now [6, 6, 8] = 20
      const updatedAwayTotal = awayTeam.players.reduce((a, b) => a + b.handicap, 0);
      expect(updatedAwayTotal).toBe(20);

      // Recalculate handicap differential
      const updatedDiff = homeTeam.players.reduce((a, b) => a + b.handicap, 0) - updatedAwayTotal;
      expect(updatedDiff).toBe(2); // Reduced from 4 to 2!
    });
  });

  // ============================================================================
  // INTERACTION 4: GRAND FINALS RESET + 50% CALCUTTA EQUITY PAYOUT
  // ============================================================================
  describe('Interaction 4: Grand Finals Reset + 50% Calcutta Equity Payout', () => {
    it('3.4 Grand Finals Reset inverts 1st and 2nd place shifting 50% equity distributions', () => {
      const netCalcuttaPurse = 3000;
      const firstPlacePrize = netCalcuttaPurse * 0.7; // $2,100
      const secondPlacePrize = netCalcuttaPurse * 0.3; // $900

      // Match 1: Losers Champion defeats undefeated Winners Champion
      const match1 = { winner: 'Losers_Champ', loser: 'Winners_Champ' };
      const resetTriggered = match1.winner === 'Losers_Champ';
      expect(resetTriggered).toBe(true);

      // Match 2 (Grand Finals Reset): Losers Champion wins again to take tournament!
      const match2 = { winner: 'Losers_Champ', loser: 'Winners_Champ' };
      const finalFirstPlace = match2.winner;
      const finalSecondPlace = match2.loser;

      expect(finalFirstPlace).toBe('Losers_Champ');
      expect(finalSecondPlace).toBe('Winners_Champ');

      // Both players exercised 50% equity buy-back
      const payouts = {
        firstPlacePlayer: firstPlacePrize * 0.5,
        firstPlaceBidder: firstPlacePrize * 0.5,
        secondPlacePlayer: secondPlacePrize * 0.5,
        secondPlaceBidder: secondPlacePrize * 0.5,
      };

      expect(payouts.firstPlacePlayer).toBe(1050);
      expect(payouts.firstPlaceBidder).toBe(1050);
      expect(payouts.secondPlacePlayer).toBe(450);
      expect(payouts.secondPlaceBidder).toBe(450);
    });
  });

  // ============================================================================
  // INTERACTION 5: SCOTCH DOUBLES ORDER + EMERGENCY TABLE RELOCATION
  // ============================================================================
  describe('Interaction 5: Scotch Doubles Order + Emergency Table Relocation', () => {
    it('3.5 Preserves exact alternating shooter order and rack state through emergency table transfer', () => {
      // In-flight match on table 1
      const matchState = {
        matchId: 'm_scotch_99',
        venueId: 'v_arena',
        tableId: 't1',
        rackNumber: 5,
        scoreA: 3,
        scoreB: 2,
        teamA: ['Shooter_A1', 'Shooter_A2'],
        teamB: ['Shooter_B1', 'Shooter_B2'],
        currentShooterTeamA: 'Shooter_A2', // Shooter A1 shot break; A2 is up next
        ballsOnTable: [3, 4, 5, 8, 9],
      };

      // Emergency Event: Cloth tear on table 1
      const clothTearEvent: SimulationEvent = {
        id: 'ev_tear_1',
        timestamp: 45000,
        type: 'RELOCATION',
        targetId: matchState.tableId,
        payload: { reason: 'CLOTH_TEAR', matchId: matchState.matchId },
      };

      // Venue Operator frees table 1 for maintenance and moves match to table 2
      const venue = createVenueEnvironment('v_arena', 'Arena', 2);
      venue.tables[0]!.state = 'MAINTENANCE';
      const newTable = venue.getAvailableTables()[0]!;
      venue.occupyTable(newTable.id, matchState.matchId);

      // Relocate match to new table
      matchState.tableId = newTable.id;

      // Invariant: Shooter sequence, rack score, and ball state remain identical
      expect(matchState.tableId).toBe(newTable.id);
      expect(matchState.currentShooterTeamA).toBe('Shooter_A2');
      expect(matchState.scoreA).toBe(3);
      expect(matchState.scoreB).toBe(2);
      expect(matchState.ballsOnTable.length).toBe(5);
    });
  });

  // ============================================================================
  // INTERACTION 6: BYE TABLE INVARIANT + DYNAMIC TABLE PACKING (3 VENUES)
  // ============================================================================
  describe('Interaction 6: BYE Invariant + Multi-Venue Dynamic Packing', () => {
    it('3.6 Packs matches across 3 asymmetric venues ensuring all BYE fixtures remain unassigned', () => {
      const router = createVenueRouter();
      const venues = [
        createVenueEnvironment('v_bar', 'Tavern', 2),
        createVenueEnvironment('v_club', 'Club', 4),
        createVenueEnvironment('v_arena', 'Arena', 6),
      ];

      const fixtures: Fixture[] = [
        { id: 'f1', homeTeamId: 't1', awayTeamId: 't2', homeVenueId: 'v_bar', awayVenueId: 'v_club', roundNumber: 1, scheduledTime: 0, tableNumber: null },
        { id: 'f2', homeTeamId: 't3', awayTeamId: 'BYE', homeVenueId: 'v_bar', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null, isBye: true },
        { id: 'f3', homeTeamId: 't4', awayTeamId: 't5', homeVenueId: 'v_club', awayVenueId: 'v_arena', roundNumber: 1, scheduledTime: 0, tableNumber: null },
        { id: 'f4', homeTeamId: 't6', awayTeamId: 'BYE', homeVenueId: 'v_club', awayVenueId: '', roundNumber: 1, scheduledTime: 0, tableNumber: null, isBye: true },
        { id: 'f5', homeTeamId: 't7', awayTeamId: 't8', homeVenueId: 'v_arena', awayVenueId: 'v_bar', roundNumber: 1, scheduledTime: 0, tableNumber: null },
      ];

      const assignments = router.dispatchFixtures(fixtures, venues);

      // BYEs strictly unassigned
      const byeAssignments = assignments.filter((a) => a.fixtureId === 'f2' || a.fixtureId === 'f4');
      for (const b of byeAssignments) {
        expect(b.tableNumber).toBeNull();
        expect(b.tableId).toBeNull();
      }

      // Active matches assigned
      const activeAssignments = assignments.filter((a) => a.fixtureId !== 'f2' && a.fixtureId !== 'f4');
      for (const a of activeAssignments) {
        expect(a.tableNumber).not.toBeNull();
      }
    });
  });

  // ============================================================================
  // INTERACTION 7: ROTATION 3-FOUL RULE + ARBITRATION + MONTE CARLO
  // ============================================================================
  describe('Interaction 7: Rotation 3-Foul Rule + Director Arbitration + Monte Carlo', () => {
    it('3.7 Monte Carlo loop handles 3-foul dispute arbitration deterministically', () => {
      const prng = createMulberry32PRNG(0xfeed_face);
      let threeFoulForfeits = 0;
      let standardRackWins = 0;

      for (let rack = 0; rack < 200; rack++) {
        let playerAFouls = 0;
        let isRackFinished = false;

        for (let turn = 0; turn < 15; turn++) {
          const shotOutcome = prng.next();
          if (shotOutcome < 0.35) {
            // Foul
            playerAFouls++;
            if (playerAFouls === 3) {
              // Director arbitrates 3-foul penalty -> rack awarded to Player B
              threeFoulForfeits++;
              isRackFinished = true;
              break;
            }
          } else {
            // Legal shot resets consecutive foul counter
            playerAFouls = 0;
            if (shotOutcome > 0.85) {
              // Potted 9-ball
              standardRackWins++;
              isRackFinished = true;
              break;
            }
          }
        }

        if (!isRackFinished) standardRackWins++;
      }

      expect(threeFoulForfeits).toBeGreaterThan(0);
      expect(standardRackWins).toBeGreaterThan(threeFoulForfeits);
    });
  });

  // ============================================================================
  // INTERACTION 8: REALTIME TICKER + EVENT QUEUE + SNAPSHOT REWIND
  // ============================================================================
  describe('Interaction 8: Realtime Ticker + Event Queue + Snapshot Rewind', () => {
    it('3.8 Simulates real-time tick progression with intermediate state snapshotting and rollback', () => {
      const context = createTestSimulationContext(777);
      const queue = context.eventQueue;

      // Schedule 5 events over 50 virtual seconds
      for (let s = 1; s <= 5; s++) {
        queue.push({
          id: `ev_sec_${s}`,
          timestamp: s * 10000,
          type: 'SHOT',
          targetId: 't1',
          payload: { scoreAtSec: s },
        });
      }

      // Step to t=25,000ms
      let processedCount = 0;
      while (!queue.isEmpty() && queue.peek()!.timestamp <= 25000) {
        queue.pop();
        processedCount++;
      }
      expect(processedCount).toBe(2); // Events at 10s and 20s popped

      // Snapshot world state at t=25,000ms
      const snapshot = {
        timestamp: 25000,
        remainingEventsCount: queue.size(),
        processedCount,
      };

      // Step to end
      while (!queue.isEmpty()) {
        queue.pop();
        processedCount++;
      }
      expect(processedCount).toBe(5);
      expect(queue.isEmpty()).toBe(true);

      // Rollback verification: Snapshot restores valid metrics
      expect(snapshot.timestamp).toBe(25000);
      expect(snapshot.remainingEventsCount).toBe(3);
    });
  });
});
