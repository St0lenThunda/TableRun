/**
 * @file calcuttaAdapter.ts
 * @description Calcutta Auction Format Adapter for TableRun Swarm DES.
 * Models multi-agent open-cry bidding engine, pacing, sniping behavior, budget ceilings,
 * self-outbid prevention, irrevocable 50% player equity buy-backs, and purse distribution math.
 *
 * Invariants: Strictly < 400 lines, erasableSyntaxOnly, pure engine architecture.
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseLeagueAdapter, registerLeagueAdapter, type LeagueConfig, type RackResult } from './leagueAdapter';
import type { SimulationEvent, SimulationContext } from '../core/types';

export interface CalcuttaLotConfig {
  readonly lotId: string;
  readonly playerId: string;
  readonly playerName: string;
  readonly fargoRate?: number;
  readonly seed?: number;
}

export interface CalcuttaAdapterConfig extends LeagueConfig {
  readonly auctionId: string;
  readonly lots: readonly CalcuttaLotConfig[];
  readonly houseCutPercentage?: number;
  readonly roundToBill?: 1 | 5 | 10 | 20;
  readonly minBidIncrement?: number;
  readonly openingBid?: number;
  readonly payoutPercentages?: readonly number[];
}

export interface CalcuttaLotState {
  readonly lotId: string; readonly playerId: string; readonly playerName: string;
  readonly fargoRate: number; readonly seed?: number;
  status: 'UPCOMING' | 'ON_BLOCK' | 'SOLD' | 'PASSED';
  currentHighestBid: number; highestBidderId: string | null; highestBidderName: string | null;
  countdownTicks: number; playerEquity: number; equityShare: number; hammerPrice: number;
  soldAtVirtualTime?: number;
  bids: Array<{ bidderId: string; bidderName: string; amount: number; timestamp: number }>;
}

export interface CalcuttaPayoutTier {
  place: number; placeLabel: string; percentage: number;
  totalTierAmount: number; payoutPerWinner: number;
  playerIds: string[]; playerNames: string[];
  bidderPayout: number; playerPayout: number; bidderName: string; isDisbursed: boolean;
}

export interface CalcuttaSummary {
  totalLots: number; soldLotsCount: number; grossAuctionPurse: number;
  houseCutAmount: number; netAuctionPurse: number; tiers: CalcuttaPayoutTier[];
}

/**
 * Calcutta Auction Format Adapter governing bidding state machines and purse accounting.
 */
export class CalcuttaAdapter extends BaseLeagueAdapter {
  private lots: Map<string, CalcuttaLotState>;
  private activeLotId: string | null;
  public houseCutPercentage: number;
  public roundToBill: 1 | 5 | 10 | 20;
  public minBidIncrement: number;
  public openingBid: number;
  public payoutPercentages: readonly number[];
  public isPurseDisbursed: boolean;

  constructor(id: string = 'calcutta-adapter', config?: Partial<CalcuttaAdapterConfig>) {
    super(id, 'calcutta', config);
    this.lots = new Map();
    this.activeLotId = null;
    this.houseCutPercentage = config?.houseCutPercentage ?? 5;
    this.roundToBill = config?.roundToBill ?? 5;
    this.minBidIncrement = config?.minBidIncrement ?? 10;
    this.openingBid = config?.openingBid ?? 20;
    this.payoutPercentages = config?.payoutPercentages ?? [0.50, 0.25, 0.15, 0.10];
    this.isPurseDisbursed = false;
    if (config?.lots) this.registerLots(config.lots);
  }

  public override initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void {
    super.initialize(config, context);
    this.lots.clear();
    this.activeLotId = null;
    this.isPurseDisbursed = false;
    const c = config as Partial<CalcuttaAdapterConfig>;
    if (c.houseCutPercentage !== undefined) this.houseCutPercentage = c.houseCutPercentage;
    if (c.roundToBill !== undefined) this.roundToBill = c.roundToBill;
    if (c.minBidIncrement !== undefined) this.minBidIncrement = c.minBidIncrement;
    if (c.openingBid !== undefined) this.openingBid = c.openingBid;
    if (c.payoutPercentages) this.payoutPercentages = c.payoutPercentages;
    if (c.lots) this.registerLots(c.lots);
  }

  public registerLots(lotConfigs: readonly CalcuttaLotConfig[]): void {
    for (const cfg of lotConfigs) {
      this.lots.set(cfg.lotId, {
        lotId: cfg.lotId,
        playerId: cfg.playerId,
        playerName: cfg.playerName,
        fargoRate: cfg.fargoRate ?? 500,
        seed: cfg.seed,
        status: 'UPCOMING',
        currentHighestBid: 0,
        highestBidderId: null,
        highestBidderName: null,
        countdownTicks: 0,
        playerEquity: 0.0,
        equityShare: 1.0,
        hammerPrice: 0,
        bids: [],
      });
    }
  }

  public getLot(lotId: string): CalcuttaLotState | undefined {
    return this.lots.get(lotId);
  }

  public getAllLots(): CalcuttaLotState[] {
    return Array.from(this.lots.values());
  }

  public getActiveLotId(): string | null {
    return this.activeLotId;
  }

  /** Puts a lot on the auction block, resetting countdown ticks. */
  public openLot(lotId: string, context?: SimulationContext): SimulationEvent[] {
    const lot = this.lots.get(lotId);
    if (!lot) throw new Error(`[CalcuttaAdapter] Lot '${lotId}' not found.`);
    if (lot.status !== 'UPCOMING') {
      throw new Error(`[CalcuttaAdapter] Cannot open lot '${lotId}' in status '${lot.status}'.`);
    }

    lot.status = 'ON_BLOCK';
    lot.countdownTicks = 0;
    this.activeLotId = lotId;

    if (context) {
      return [
        context.schedule('CALCUTTA_LOT_ON_BLOCK', lotId, 0, {
          lotId,
          playerId: lot.playerId,
          playerName: lot.playerName,
          openingBid: this.openingBid,
        }),
      ];
    }
    return [];
  }

  /**
   * Places an open-cry bid on the active lot with pacing, budget, increment, and self-outbid validation.
   */
  public placeBid(
    lotId: string,
    bidderId: string,
    bidderName: string,
    amount: number,
    context?: SimulationContext,
    availableBudget?: number
  ): boolean {
    const lot = this.lots.get(lotId);
    if (!lot || lot.status !== 'ON_BLOCK') return false;

    // Self-outbid prevention
    if (lot.highestBidderId === bidderId) return false;

    // Budget ceiling validation
    if (availableBudget !== undefined && amount > availableBudget) return false;

    // Increment validation
    if (lot.currentHighestBid === 0) {
      if (amount < this.openingBid) return false;
    } else {
      if (amount < lot.currentHighestBid + this.minBidIncrement) return false;
    }

    lot.currentHighestBid = amount;
    lot.highestBidderId = bidderId;
    lot.highestBidderName = bidderName;
    lot.countdownTicks = 0; // Any valid bid resets the countdown clock
    lot.bids.push({
      bidderId,
      bidderName,
      amount,
      timestamp: context?.currentTimestamp ?? 0,
    });

    if (context) {
      context.schedule('CALCUTTA_BID_PLACED', lotId, 0, {
        lotId,
        bidderId,
        bidderName,
        amount,
        countdownReset: true,
      });
    }
    return true;
  }

  /**
   * Advances the countdown timer for the lot. At tick 3, the hammer falls ('SOLD' or 'PASSED').
   */
  public advanceCountdown(lotId: string, context?: SimulationContext): SimulationEvent[] {
    const lot = this.lots.get(lotId);
    if (!lot || lot.status !== 'ON_BLOCK') return [];

    lot.countdownTicks++;
    const events: SimulationEvent[] = [];

    if (lot.countdownTicks >= 3) {
      if (lot.currentHighestBid > 0 && lot.highestBidderId) {
        lot.status = 'SOLD';
        lot.hammerPrice = lot.currentHighestBid;
        lot.equityShare = 1.0;
        lot.playerEquity = 0.0;
        lot.soldAtVirtualTime = context?.currentTimestamp ?? 0;
        if (context) {
          events.push(context.schedule('CALCUTTA_LOT_SOLD', lotId, 0, {
            lotId, playerId: lot.playerId, playerName: lot.playerName,
            highestBidderId: lot.highestBidderId, highestBidderName: lot.highestBidderName,
            hammerPrice: lot.hammerPrice,
          }));
        }
      } else {
        lot.status = 'PASSED';
        if (context) events.push(context.schedule('CALCUTTA_LOT_PASSED', lotId, 0, { lotId }));
      }
      if (this.activeLotId === lotId) this.activeLotId = null;
    }
    return events;
  }

  /** Exercises the irrevocable 50% player equity buy-back pool hall option. */
  public exercisePlayerBuyback(lotId: string, context?: SimulationContext): boolean {
    const lot = this.lots.get(lotId);
    if (!lot || lot.status !== 'SOLD' || lot.playerEquity > 0) return false;
    lot.playerEquity = 0.50;
    lot.equityShare = 0.50;
    if (context) {
      context.schedule('CALCUTTA_BUYBACK_EXERCISED', lotId, 0, {
        lotId, playerId: lot.playerId, bidderId: lot.highestBidderId,
        buybackCost: Math.round(lot.hammerPrice * 0.50), playerEquity: 0.50, equityShare: 0.50,
      });
    }
    return true;
  }

  /**
   * Calculates gross/net purse, tiered payouts, bill rounding, breakage absorption, and equity splits.
   */
  public calculatePurseSummary(placements: Record<number, string[]> = {}): CalcuttaSummary {
    const soldLots = Array.from(this.lots.values()).filter((l) => l.status === 'SOLD' && l.hammerPrice > 0);
    const grossAuctionPurse = soldLots.reduce((sum, l) => sum + l.hammerPrice, 0);
    const houseCutAmount = Math.round((grossAuctionPurse * this.houseCutPercentage) / 100);
    const netAuctionPurse = Math.max(0, grossAuctionPurse - houseCutAmount);

    const rawTiers = this.payoutPercentages.map((pct, idx) => {
      const place = idx + 1;
      const rawTotal = netAuctionPurse * pct;
      let roundedPerWinner = Math.round(rawTotal / this.roundToBill) * this.roundToBill;
      if (roundedPerWinner === 0 && rawTotal > 0 && this.roundToBill === 1) roundedPerWinner = 1;
      return { place, percentage: pct, roundedPerWinner, roundedTotal: roundedPerWinner };
    });

    const sumRounded = rawTiers.reduce((acc, t) => acc + t.roundedTotal, 0);
    const breakageDelta = netAuctionPurse - sumRounded;

    // Absorb breakage into 1st place so ledger balances to exact dollar
    if (rawTiers.length > 0 && breakageDelta !== 0) {
      rawTiers[0].roundedTotal += breakageDelta;
      rawTiers[0].roundedPerWinner += breakageDelta;
    }

    const tiers: CalcuttaPayoutTier[] = rawTiers.map((t) => {
      const playerIds = placements[t.place] ?? [];
      const playerNames: string[] = [];
      let bidderPayout = t.roundedPerWinner;
      let playerPayout = 0;
      let bidderName = '';

      if (playerIds.length > 0) {
        const pId = playerIds[0];
        const lot = Array.from(this.lots.values()).find((l) => l.playerId === pId);
        if (lot) {
          playerNames.push(lot.playerName);
          bidderName = lot.highestBidderName ?? 'Unknown Buyer';
          if (lot.playerEquity > 0) {
            playerPayout = Math.round((t.roundedPerWinner * lot.playerEquity) / this.roundToBill) * this.roundToBill;
            bidderPayout = t.roundedPerWinner - playerPayout;
          }
        }
      }

      return {
        place: t.place,
        placeLabel: `${t.place}${t.place === 1 ? 'st' : t.place === 2 ? 'nd' : t.place === 3 ? 'rd' : 'th'} Place`,
        percentage: t.percentage,
        totalTierAmount: Math.max(0, t.roundedTotal),
        payoutPerWinner: Math.max(0, t.roundedPerWinner),
        playerIds,
        playerNames,
        bidderPayout: Math.max(0, bidderPayout),
        playerPayout: Math.max(0, playerPayout),
        bidderName,
        isDisbursed: this.isPurseDisbursed,
      };
    });

    return {
      totalLots: this.lots.size,
      soldLotsCount: soldLots.length,
      grossAuctionPurse,
      houseCutAmount,
      netAuctionPurse,
      tiers,
    };
  }

  /**
   * Disburses auction prize purse based on tournament finishing placements.
   */
  public disbursePurse(placements: Record<number, string[]>, context: SimulationContext): SimulationEvent[] {
    const summary = this.calculatePurseSummary(placements);
    this.isPurseDisbursed = true;

    return [
      context.schedule('CALCUTTA_PURSE_DISTRIBUTED', this.id, 0, {
        summary,
        grossPurse: summary.grossAuctionPurse,
        netPurse: summary.netAuctionPurse,
        houseCut: summary.houseCutAmount,
      }),
      context.schedule('PRIZE_PAYOUT_DISBURSED', this.id, 0, {
        tiers: summary.tiers,
        totalDisbursed: summary.netAuctionPurse,
      }),
    ];
  }

  // --- LEAGUE ADAPTER CONTRACT IMPLEMENTATION ---

  public override simulateRack(matchId: string, context: SimulationContext): RackResult {
    const prng = context.getPrngStream('calcutta', matchId);
    return {
      rackNumber: 1, winnerId: 'AUCTION_HAMMER', loserId: 'NONE',
      winnerScore: 1, loserScore: 0, durationMs: prng.nextInt(30000, 90000),
    };
  }

  public override isMatchComplete(_matchId: string, _context: SimulationContext): boolean {
    if (this.lots.size === 0) return false;
    for (const lot of this.lots.values()) {
      if (lot.status === 'UPCOMING' || lot.status === 'ON_BLOCK') return false;
    }
    return true;
  }

  public override onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const lotsSold = Array.from(this.lots.values()).filter((l) => l.status === 'SOLD').length;
    return [
      context.schedule('MATCH_COMPLETED', matchId, 0, {
        matchId, format: this.format, lotsSold, isDisbursed: this.isPurseDisbursed,
      }),
    ];
  }

  // --- STATE SNAPSHOT SERIALIZATION & REWIND ---
  protected override serializeCustomState(): Record<string, unknown> {
    return {
      lots: Array.from(this.lots.entries()).map(([k, v]) => [k, { ...v, bids: v.bids.map((b) => ({ ...b })) }]),
      activeLotId: this.activeLotId, isPurseDisbursed: this.isPurseDisbursed,
      houseCutPercentage: this.houseCutPercentage, roundToBill: this.roundToBill,
      minBidIncrement: this.minBidIncrement, openingBid: this.openingBid,
      payoutPercentages: [...this.payoutPercentages],
    };
  }

  protected override deserializeCustomState(customState: Record<string, unknown>): void {
    this.lots.clear();
    const rawLots = customState.lots as Array<[string, CalcuttaLotState]> | undefined;
    if (rawLots) {
      for (const [k, v] of rawLots) {
        this.lots.set(k, { ...v, bids: v.bids.map((b) => ({ ...b })) });
      }
    }
    this.activeLotId = (customState.activeLotId as string | null) ?? null;
    this.isPurseDisbursed = (customState.isPurseDisbursed as boolean) ?? false;
    if (customState.houseCutPercentage !== undefined) this.houseCutPercentage = customState.houseCutPercentage as number;
    if (customState.roundToBill !== undefined) this.roundToBill = customState.roundToBill as 1 | 5 | 10 | 20;
    if (customState.minBidIncrement !== undefined) this.minBidIncrement = customState.minBidIncrement as number;
    if (customState.openingBid !== undefined) this.openingBid = customState.openingBid as number;
    if (customState.payoutPercentages) this.payoutPercentages = customState.payoutPercentages as number[];
  }
}

// Auto-register Calcutta Auction format in universal registry
registerLeagueAdapter('calcutta', (cfg) => new CalcuttaAdapter(cfg.leagueId, cfg as Partial<CalcuttaAdapterConfig>));
