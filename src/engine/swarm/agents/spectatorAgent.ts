/**
 * @file spectatorAgent.ts
 * @description Autonomous Spectator Agent Archetype for the TableRun Swarm Simulation.
 * Models audience engagement, emotional crowd cheering on EROs and 8-ball breaks,
 * and autonomous Calcutta auction syndicate bidding bots with Bradley-Terry EV estimation,
 * aggression curves, budget caps, self-outbid prevention, and 50% player buyback equity handling.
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

/** Default minimum auction bid increment. */
export const DEFAULT_MIN_BID_INCREMENT = 10;
/** Default baseline field FargoRate for valuation if uncalibrated. */
export const DEFAULT_FIELD_AVERAGE_FARGO = 520;
/** Default estimated Calcutta net tournament purse for valuation basis. */
export const DEFAULT_ESTIMATED_PURSE = 1200;
/** Default cheer probability when witnessing an ERO or break-and-run. */
export const DEFAULT_CHEER_PROBABILITY = 0.85;

/** Configuration parameters for initializing a SpectatorAgent. */
export interface SpectatorAgentConfig {
  readonly id: string;
  readonly name: string;
  readonly venueId?: string;
  readonly syndicateId?: string;
  readonly totalBudget?: number;
  readonly biddingAggression?: number; // alpha: 0.1 to 2.5
  readonly minBidIncrement?: number;
  readonly syndicateMembers?: readonly string[];
  readonly favoritePlayerIds?: readonly string[];
  readonly cheerProbability?: number;
}

/** Record of a Calcutta lot purchased by this spectator or syndicate. */
export interface PurchasedLotRecord {
  lotId: string;
  playerId: string;
  hammerPrice: number;
  equityShare: number; // 1.0 = 100%, 0.5 = 50% after player buyback
  purchasedAt: number;
  winningsPaid: number;
}

/**
 * Autonomous Spectator Agent managing crowd reactions and Calcutta syndicate bidding.
 */
export class SpectatorAgent extends BaseAgent {
  public readonly venueId?: string;
  public readonly syndicateId: string;
  public readonly totalBudget: number;
  public availableBudget: number;
  public readonly biddingAggression: number;
  public readonly minBidIncrement: number;
  public readonly syndicateMembers: readonly string[];
  public readonly favoritePlayerIds: Set<string>;
  public readonly cheerProbability: number;

  private readonly purchasedLots: Map<string, PurchasedLotRecord> = new Map();

  constructor(config: SpectatorAgentConfig) {
    super(config.id, 'SPECTATOR', config.name, 'ACTIVE');
    this.venueId = config.venueId;
    this.syndicateId = config.syndicateId ?? `syndicate_${config.id}`;
    this.totalBudget = Math.max(0, config.totalBudget ?? 500);
    this.availableBudget = this.totalBudget;
    this.biddingAggression = Math.max(0.1, Math.min(2.5, config.biddingAggression ?? 1.0));
    this.minBidIncrement = Math.max(1, config.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT);
    this.syndicateMembers = config.syndicateMembers ? [...config.syndicateMembers] : [config.name];
    this.favoritePlayerIds = new Set(config.favoritePlayerIds ?? []);
    this.cheerProbability = Math.max(0.0, Math.min(1.0, config.cheerProbability ?? DEFAULT_CHEER_PROBABILITY));

    this.registerHandler('CALCUTTA_LOT_ON_BLOCK', this.handleAuctionBidding.bind(this));
    this.registerHandler('CALCUTTA_BID_PLACED', this.handleAuctionBidding.bind(this));
    this.registerHandler('CALCUTTA_LOT_SOLD', this.handleLotSold.bind(this));
    this.registerHandler('CALCUTTA_BUYBACK_EXERCISED', this.handleBuyback.bind(this));
    this.registerHandler('CALCUTTA_PURSE_DISTRIBUTED', this.handlePurseDistributed.bind(this));
    this.registerHandler('RACK_COMPLETED', this.handleRackCompleted.bind(this));
    this.registerHandler('RACK_CONCLUDED', this.handleRackCompleted.bind(this));
  }

  public estimateWinProbability(
    fargoRate: number,
    fieldSize: number = 16,
    fieldAvgFargo: number = DEFAULT_FIELD_AVERAGE_FARGO
  ): number {
    const delta = fargoRate - fieldAvgFargo;
    const baseProb = (1.0 / Math.max(2, fieldSize)) * Math.pow(10, delta / 400);
    return Math.max(0.01, Math.min(0.65, baseProb));
  }

  public estimateLotEV(
    fargoRate: number,
    fieldSize: number = 16,
    netPurse: number = DEFAULT_ESTIMATED_PURSE,
    fieldAvgFargo: number = DEFAULT_FIELD_AVERAGE_FARGO
  ): number {
    const pWin = this.estimateWinProbability(fargoRate, fieldSize, fieldAvgFargo);
    const pTop3 = Math.min(0.90, pWin * 2.5);
    return netPurse * (pWin * 0.50 + pTop3 * 0.30);
  }

  public calculateMaxWillingnessToPay(
    playerId: string,
    fargoRate: number,
    fieldSize: number = 16,
    netPurse: number = DEFAULT_ESTIMATED_PURSE
  ): number {
    const ev = this.estimateLotEV(fargoRate, fieldSize, netPurse);
    const favoritism = this.favoritePlayerIds.has(playerId) ? 1.15 : 1.0;
    const wtp = Math.floor(ev * this.biddingAggression * favoritism);
    return Math.min(this.availableBudget, wtp);
  }

  public getPurchasedLots(): ReadonlyMap<string, PurchasedLotRecord> {
    return this.purchasedLots;
  }

  private handleAuctionBidding(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as {
      lotId?: string;
      playerId?: string;
      bidderId?: string;
      amount?: number;
      openingBid?: number;
      fargoRate?: number;
    };

    const lotId = payload.lotId ?? event.targetId;
    const playerId = payload.playerId ?? 'unknown';
    const currentHighBidderId = payload.bidderId;
    const currentBid = payload.amount ?? payload.openingBid ?? 0;
    const fargoRate = payload.fargoRate ?? DEFAULT_FIELD_AVERAGE_FARGO;

    // Invariant: Never outbid own leading bid!
    if (currentHighBidderId === this.id) {
      return [];
    }

    const maxWtp = this.calculateMaxWillingnessToPay(playerId, fargoRate);
    const candidateBid = currentBid + this.minBidIncrement;
    const now = context?.currentTimestamp ?? event.timestamp;

    if (candidateBid <= maxWtp && candidateBid <= this.availableBudget) {
      return [
        {
          id: `evt_bid_${now + 500}_${this.id}_${lotId}`,
          timestamp: now + 500,
          type: 'CALCUTTA_BID_PLACED',
          targetId: lotId,
          sourceId: this.id,
          payload: {
            lotId,
            playerId,
            bidderId: this.id,
            bidderName: this.name,
            syndicateId: this.syndicateId,
            amount: candidateBid,
          },
        },
      ];
    }

    return [];
  }

  private handleLotSold(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as {
      winnerId: string;
      lotId: string;
      playerId: string;
      amount?: number;
    };

    const now = context?.currentTimestamp ?? event.timestamp;
    if (payload.winnerId === this.id) {
      const hammerPrice = payload.amount ?? 0;
      this.availableBudget = Math.max(0, this.availableBudget - hammerPrice);
      this.purchasedLots.set(payload.lotId, {
        lotId: payload.lotId,
        playerId: payload.playerId,
        hammerPrice,
        equityShare: 1.0,
        purchasedAt: now,
        winningsPaid: 0,
      });
    }
    return [];
  }

  private handleBuyback(event: SimulationEvent): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as { lotId: string; playerId?: string };
    const lot = this.purchasedLots.get(payload.lotId);
    if (lot) {
      const buybackRefund = lot.hammerPrice * 0.50;
      this.availableBudget += buybackRefund;
      lot.equityShare = 0.50;
    }
    return [];
  }

  private handlePurseDistributed(event: SimulationEvent): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as {
      lotId: string;
      grossPayout?: number;
      payout?: number;
    };
    const lot = this.purchasedLots.get(payload.lotId);
    const grossPayout = payload.grossPayout ?? payload.payout ?? 0;
    if (lot && grossPayout > 0) {
      const spectatorShare = grossPayout * lot.equityShare;
      lot.winningsPaid += spectatorShare;
      this.availableBudget += spectatorShare;
    }
    return [];
  }

  private handleRackCompleted(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (this._status === 'SUSPENDED' || this._status === 'TERMINATED') return [];
    const payload = event.payload as {
      winnerId?: string;
      feats?: { ero?: boolean; breakAndRun?: boolean; eightOnBreak?: boolean };
    };

    const feats = payload.feats;
    const isFeat = Boolean(feats?.ero || feats?.breakAndRun || feats?.eightOnBreak);

    if (isFeat) {
      const winnerId = payload.winnerId ?? 'unknown';
      let willCheer = false;

      // Guaranteed cheer if we own equity in the shooter
      for (const lot of this.purchasedLots.values()) {
        if (lot.playerId === winnerId) {
          willCheer = true;
          break;
        }
      }

      if (!willCheer) {
        const roll = context?.prng ? context.prng.next() : Math.random();
        willCheer = roll <= this.cheerProbability;
      }

      if (willCheer) {
        const now = context?.currentTimestamp ?? event.timestamp;
        const prngVal = context?.prng ? context.prng.next() : Math.random();
        const decibelBoost = 15 + Math.floor(prngVal * 10); // +15 to +25 dB

        return [
          {
            id: `evt_cheer_${now}_${this.id}`,
            timestamp: now,
            type: 'CROWD_CHEER',
            targetId: this.venueId || 'SYSTEM',
            sourceId: this.id,
            payload: {
              spectatorId: this.id,
              venueId: this.venueId,
              winnerId,
              featType: feats?.eightOnBreak ? 'EIGHT_ON_BREAK' : 'ERO',
              decibelBoost,
            },
          },
        ];
      }
    }

    return [];
  }

  public override getStateSnapshot(): AgentStateSnapshot {
    const baseSnap = super.getStateSnapshot();
    const lotsObj: Record<string, unknown> = {};
    for (const [id, lot] of this.purchasedLots.entries()) {
      lotsObj[id] = { ...lot };
    }
    return {
      ...baseSnap,
      activeVenueId: this.venueId ?? null,
      attributes: {
        syndicateId: this.syndicateId,
        totalBudget: this.totalBudget,
        availableBudget: this.availableBudget,
        biddingAggression: this.biddingAggression,
        minBidIncrement: this.minBidIncrement,
        purchasedLots: lotsObj,
      },
    };
  }

  public override restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    super.restoreStateSnapshot(snapshot);
    const attr = snapshot.attributes;
    if (attr) {
      this.availableBudget = (attr.availableBudget as number) ?? this.totalBudget;
      if (attr.purchasedLots && typeof attr.purchasedLots === 'object') {
        this.purchasedLots.clear();
        for (const [id, lot] of Object.entries(attr.purchasedLots as Record<string, PurchasedLotRecord>)) {
          this.purchasedLots.set(id, { ...lot });
        }
      }
    }
  }
}
