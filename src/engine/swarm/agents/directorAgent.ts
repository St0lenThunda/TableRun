/**
 * @file directorAgent.ts
 * @description Tournament Director Autonomous Agent Archetype for TableRun Swarm Simulation.
 * Implements bracket seeding, auto-table dispatching with strict BYE table invariants,
 * 30s shot clock officiating with extension banks, and multi-category dispute arbitration.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <400 lines)
 * - Pure Engine Architecture (Zero Component Math, pure TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseAgent } from './baseAgent';
import type {
  SimulationEvent,
  SimulationContext,
  AgentStateSnapshot,
} from '../core/types';

/** Supported tournament seeding methods. */
export type SeedingMethod = 'FARGO_DESCENDING' | 'RANDOM_PRNG' | 'MANUAL_ORDER';

/** Officiating shot clock state for a single active match table. */
export interface ActiveShotClock {
  readonly matchId: string;
  readonly tableId?: string;
  readonly playerId: string;
  readonly isBreakShot: boolean;
  readonly startedAt: number;
  expiresAt: number;
  hasWarned: boolean;
  extensionsRemaining: number;
  isCompleted: boolean;
}

/** Dispute category classifications. */
export type DisputeCategory =
  | 'FOUL_CALL'
  | 'SCORE_DISCREPANCY'
  | 'EQUIPMENT_FAILURE'
  | 'UNSPORTSMANLIKE_CONDUCT'
  | 'LINEUP_ELIGIBILITY'
  | 'SIGNATURE_DEADLOCK';

/** Binding arbitration verdict issued by the Tournament Director. */
export interface DisputeRecord {
  readonly disputeId: string;
  readonly matchId: string;
  readonly tableId?: string;
  readonly category: DisputeCategory;
  readonly reportingAgentId: string;
  readonly respondentAgentId?: string;
  readonly description: string;
  ruling?: 'UPHELD' | 'OVERRULED' | 'RE_RACK' | 'FORFEIT' | 'ADMINISTRATIVE_SIGN';
  penaltyAssessed?: string | null;
  resolutionNotes?: string;
  resolvedAt?: number;
}

/** Configuration parameters for DirectorAgent. */
export interface DirectorAgentConfig {
  readonly id: string;
  readonly name: string;
  readonly tournamentId: string;
  readonly defaultShotClockSec?: number; // default: 30
  readonly breakShotClockSec?: number; // default: 60
  readonly extensionSec?: number; // default: 30
  readonly maxExtensionsPerRack?: number; // default: 1
}

/* ==========================================================================
   PURE UTILITY FUNCTIONS (Bracket Seeding & Pairing)
   ========================================================================== */

/**
 * Computes standard power-of-2 bracket pairings with BYE allocation.
 *
 * @param competitors - Array of competitor IDs sorted in seeding order
 * @returns Array of round 1 matchup pairs (opponent may be null for BYE)
 */
export function generatePowerOfTwoPairings(
  competitors: string[]
): Array<{ seedA: number; competitorA: string; seedB: number | null; competitorB: string | null; isBye: boolean }> {
  const count = competitors.length;
  if (count < 2) throw new RangeError('Minimum 2 competitors required to seed a bracket.');

  const bracketSize = Math.pow(2, Math.ceil(Math.log2(count)));
  const pairings: Array<{ seedA: number; competitorA: string; seedB: number | null; competitorB: string | null; isBye: boolean }> = [];

  const slots: Array<string | null> = [...competitors];
  while (slots.length < bracketSize) {
    slots.push(null); // BYE slot
  }

  const numMatches = bracketSize / 2;
  for (let i = 0; i < numMatches; i++) {
    const compA = slots[i];
    const compB = slots[bracketSize - 1 - i];
    const isBye = compB === null;

    pairings.push({
      seedA: i + 1,
      competitorA: compA!,
      seedB: isBye ? null : bracketSize - i,
      competitorB: compB,
      isBye,
    });
  }

  return pairings;
}

/* ==========================================================================
   DIRECTOR AGENT CLASS IMPLEMENTATION
   ========================================================================== */

/**
 * Autonomous Director Agent officiating tournament brackets, shot clocks,
 * table fleet dispatches, and disputes.
 */
export class DirectorAgent extends BaseAgent {
  public readonly tournamentId: string;
  public readonly defaultShotClockSec: number;
  public readonly breakShotClockSec: number;
  public readonly extensionSec: number;
  public readonly maxExtensionsPerRack: number;

  private readonly activeShotClocks: Map<string, ActiveShotClock> = new Map();
  private readonly activeDisputes: Map<string, DisputeRecord> = new Map();
  private arbitratedCount: number = 0;
  private shotClockFoulCount: number = 0;

  constructor(config: DirectorAgentConfig) {
    super(config.id, 'DIRECTOR', config.name, 'ACTIVE');
    this.tournamentId = config.tournamentId;
    this.defaultShotClockSec = config.defaultShotClockSec ?? 30;
    this.breakShotClockSec = config.breakShotClockSec ?? 60;
    this.extensionSec = config.extensionSec ?? 30;
    this.maxExtensionsPerRack = config.maxExtensionsPerRack ?? 1;

    this.registerHandler('TABLE_LIBERATED', this.handleTableAvailable.bind(this));
    this.registerHandler('TABLE_AVAILABLE', this.handleTableAvailable.bind(this));
    this.registerHandler('SHOT_CLOCK_STARTED', this.startShotClock.bind(this));
    this.registerHandler('SHOT_CLOCK', this.startShotClock.bind(this));
    this.registerHandler('SHOT_CLOCK_EXTENSION', this.handleExtensionRequest.bind(this));
    this.registerHandler('SHOT_EXECUTED', this.clearShotClock.bind(this));
    this.registerHandler('SHOT_CLOCK_EXPIRED', this.handleShotClockExpired.bind(this));
    this.registerHandler('DISPUTE_RAISED', this.handleDisputeRaised.bind(this));
    this.registerHandler('DISPUTE', this.handleDisputeRaised.bind(this));
  }

  public getShotClock(matchId: string): ActiveShotClock | undefined {
    return this.activeShotClocks.get(matchId);
  }

  public getArbitratedCount(): number {
    return this.arbitratedCount;
  }

  public getShotClockFoulCount(): number {
    return this.shotClockFoulCount;
  }

  /**
   * Automatic table dispatching coordination satisfying the strict BYE Table Invariant.
   * BYE fixtures are strictly assigned tableNumber: null and never consume physical tables.
   */
  public dispatchPendingFixtures(context: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const spawned: SimulationEvent[] = [];
    const availableTables = context.getAllVenues ? context.getAllVenues().flatMap((v) => v.getAvailableTables()) : [];
    if (availableTables.length === 0) return [];

    let tableIdx = 0;
    for (const fixture of context.fixtures.values()) {
      if (fixture.tableNumber !== null) continue;

      // Strict BYE Table Invariant: Never assign physical tables to BYEs!
      if (fixture.isBye || !fixture.awayTeamId) {
        fixture.tableNumber = null;
        continue;
      }

      if (tableIdx >= availableTables.length) break;

      const table = availableTables[tableIdx++];
      const venue = context.getVenue(table.venueId);
      if (venue) {
        venue.occupyTable(table.id, fixture.id);
        fixture.tableNumber = table.tableNumber;

        spawned.push({
          id: `evt_assign_${table.id}_${context.currentTimestamp}`,
          timestamp: context.currentTimestamp + 200,
          type: 'TABLE_ASSIGNED',
          targetId: fixture.id,
          sourceId: this.id,
          payload: {
            fixtureId: fixture.id,
            venueId: table.venueId,
            tableId: table.id,
            tableNumber: table.tableNumber,
          },
        });

        // Digital table call pager with 60s timeout window
        spawned.push({
          id: `evt_pager_${fixture.id}_${context.currentTimestamp}`,
          timestamp: context.currentTimestamp + 300,
          type: 'PLAYER_CALLED_TO_TABLE',
          targetId: fixture.id,
          sourceId: this.id,
          payload: {
            matchId: fixture.id,
            tableId: table.id,
            tableNumber: table.tableNumber,
            homeTeamId: fixture.homeTeamId,
            awayTeamId: fixture.awayTeamId,
            pagerTimeoutSec: 60,
          },
        });
      }
    }

    return spawned;
  }

  public handleTableAvailable(_event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED' || !context) return [];
    return this.dispatchPendingFixtures(context);
  }

  public startShotClock(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as {
      matchId: string;
      tableId?: string;
      playerId: string;
      isBreakShot?: boolean;
    };
    if (!payload.matchId || !payload.playerId) return [];

    const now = context?.currentTimestamp ?? event.timestamp;
    const isBreak = payload.isBreakShot ?? false;
    const durationSec = isBreak ? this.breakShotClockSec : this.defaultShotClockSec;
    const durationMs = durationSec * 1000;
    const expiresAt = now + durationMs;

    const clock: ActiveShotClock = {
      matchId: payload.matchId,
      tableId: payload.tableId,
      playerId: payload.playerId,
      isBreakShot: isBreak,
      startedAt: now,
      expiresAt,
      hasWarned: false,
      extensionsRemaining: this.maxExtensionsPerRack,
      isCompleted: false,
    };
    this.activeShotClocks.set(payload.matchId, clock);

    const warningMs = Math.max(0, durationMs - 10000);
    return [
      {
        id: `evt_warn_${payload.matchId}_${expiresAt}`,
        timestamp: now + warningMs,
        type: 'SHOT_CLOCK_WARNING',
        targetId: this.id,
        sourceId: this.id,
        payload: { matchId: payload.matchId, playerId: payload.playerId, secondsRemaining: 10 },
      },
      {
        id: `evt_exp_${payload.matchId}_${expiresAt}`,
        timestamp: expiresAt + 1, // Monotonic +1ms guard against race with shot at exact deadline
        type: 'SHOT_CLOCK_EXPIRED',
        targetId: this.id,
        sourceId: this.id,
        payload: { matchId: payload.matchId, playerId: payload.playerId, tableId: payload.tableId },
      },
    ];
  }

  public handleExtensionRequest(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as { matchId: string; playerId: string };
    const clock = this.activeShotClocks.get(payload.matchId);
    if (!clock || clock.isCompleted) return [];

    const now = context?.currentTimestamp ?? event.timestamp;
    if (clock.extensionsRemaining > 0) {
      clock.extensionsRemaining--;
      clock.expiresAt += this.extensionSec * 1000;

      return [
        {
          id: `evt_ext_ok_${clock.matchId}_${now}`,
          timestamp: now + 100,
          type: 'SHOT_CLOCK_EXTENSION',
          targetId: clock.matchId,
          sourceId: this.id,
          payload: {
            matchId: clock.matchId,
            playerId: clock.playerId,
            granted: true,
            newExpiresAt: clock.expiresAt,
            extensionsRemaining: clock.extensionsRemaining,
          },
        },
        {
          id: `evt_exp_ext_${clock.matchId}_${clock.expiresAt}`,
          timestamp: clock.expiresAt + 1,
          type: 'SHOT_CLOCK_EXPIRED',
          targetId: this.id,
          sourceId: this.id,
          payload: { matchId: clock.matchId, playerId: clock.playerId, tableId: clock.tableId },
        },
      ];
    }

    return [{
      id: `evt_ext_fail_${clock.matchId}_${now}`,
      timestamp: now + 100,
      type: 'SHOT_CLOCK_EXTENSION',
      targetId: clock.matchId,
      sourceId: this.id,
      payload: { matchId: clock.matchId, playerId: clock.playerId, granted: false, reason: 'Bank exhausted' },
    }];
  }

  public clearShotClock(event: SimulationEvent): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as { matchId?: string };
    const matchId = payload?.matchId ?? event.targetId;
    const clock = this.activeShotClocks.get(matchId);
    if (clock) {
      clock.isCompleted = true;
      this.activeShotClocks.delete(matchId);
    }
    return [];
  }

  public handleShotClockExpired(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as { matchId: string; playerId: string; tableId?: string };
    const clock = this.activeShotClocks.get(payload.matchId);
    if (!clock || clock.isCompleted) return [];

    clock.isCompleted = true;
    this.activeShotClocks.delete(payload.matchId);
    this.shotClockFoulCount++;

    const now = context?.currentTimestamp ?? event.timestamp;
    return [{
      id: `evt_foul_${payload.matchId}_${now}`,
      timestamp: now + 200,
      type: 'TIME_FOUL_CALLED',
      targetId: payload.matchId,
      sourceId: this.id,
      payload: {
        matchId: payload.matchId,
        tableId: payload.tableId,
        penalizedPlayerId: payload.playerId,
        foul: 'SHOT_CLOCK_VIOLATION',
        penalty: 'BALL_IN_HAND',
        timestamp: now,
      },
    }];
  }

  public handleDisputeRaised(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as unknown as DisputeRecord;
    const now = context?.currentTimestamp ?? event.timestamp;
    const disputeId = payload.disputeId || `disp_${now}`;
    const record: DisputeRecord = { ...payload, disputeId };

    let ruling: DisputeRecord['ruling'] = 'UPHELD';
    let penalty: string | null = null;
    let notes = 'Ruling issued under official standard rulebook.';

    switch (payload.category) {
      case 'SIGNATURE_DEADLOCK':
        ruling = 'ADMINISTRATIVE_SIGN';
        notes = 'Scorecard verified via event timeline; administrative director signature applied.';
        break;
      case 'SCORE_DISCREPANCY':
        ruling = 'OVERRULED';
        notes = 'Scores reconciled against validated discrete rack history buffer.';
        break;
      case 'EQUIPMENT_FAILURE':
        ruling = 'RE_RACK';
        penalty = 'TABLE_RELOCATION_ORDERED';
        notes = 'Table surface compromised; relocating match to reserve table.';
        break;
      case 'UNSPORTSMANLIKE_CONDUCT':
        ruling = 'UPHELD';
        penalty = 'BALL_IN_HAND';
        notes = 'Intentional stalling confirmed; ball-in-hand awarded to opponent.';
        break;
      case 'LINEUP_ELIGIBILITY':
        ruling = 'FORFEIT';
        penalty = 'RACK_FORFEITURE';
        notes = 'Ineligible substitute detected; rack awarded to opponent.';
        break;
      default:
        ruling = 'UPHELD';
        penalty = 'BALL_IN_HAND';
        notes = 'Foul call upheld upon referee confirmation.';
        break;
    }

    record.ruling = ruling;
    record.penaltyAssessed = penalty;
    record.resolutionNotes = notes;
    record.resolvedAt = now;

    this.activeDisputes.set(disputeId, record);
    this.arbitratedCount++;

    return [
      {
        id: `evt_disp_res_${disputeId}`,
        timestamp: now + 1200,
        type: 'DISPUTE_RESOLVED',
        targetId: payload.matchId,
        sourceId: this.id,
        payload: { ...record },
      },
      {
        id: `evt_match_resume_${payload.matchId}`,
        timestamp: now + 1500,
        type: 'MATCH_RESUMED',
        targetId: payload.matchId,
        sourceId: this.id,
        payload: { matchId: payload.matchId, resumedAfterDispute: disputeId },
      },
    ];
  }

  public override getStateSnapshot(): AgentStateSnapshot {
    const baseSnap = super.getStateSnapshot();
    return {
      ...baseSnap,
      attributes: {
        tournamentId: this.tournamentId,
        arbitratedCount: this.arbitratedCount,
        shotClockFoulCount: this.shotClockFoulCount,
        activeClockCount: this.activeShotClocks.size,
        disputeCount: this.activeDisputes.size,
      },
    };
  }

  public override restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    super.restoreStateSnapshot(snapshot);
    const attrs = snapshot.attributes;
    if (typeof attrs?.arbitratedCount === 'number') this.arbitratedCount = attrs.arbitratedCount;
    if (typeof attrs?.shotClockFoulCount === 'number') this.shotClockFoulCount = attrs.shotClockFoulCount;
  }
}
