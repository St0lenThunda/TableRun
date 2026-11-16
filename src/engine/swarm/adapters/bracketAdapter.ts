/**
 * @file bracketAdapter.ts
 * @description Tournament Elimination Adapter for TableRun Swarm DES.
 * Supports Single Elimination (power-of-2 and arbitrary seeds with BYEs),
 * True Double Elimination with inverted crossover routing, Grand Finals Reset (GF-RESET),
 * cash purse accounting ($1, $5, $10, $20 bill rounding), and late-night chop consensus.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import {
  BaseLeagueAdapter,
  registerLeagueAdapter,
  type LeagueConfig,
  type RackResult,
  type LeagueMatchResult,
} from './leagueAdapter';
import type { SimulationEvent } from '../core/contracts/events';
import type { SimulationContext } from '../core/contracts/context';
import type { BracketFormat, Match, Tournament, Player } from '../../../types/bracket';
import type { PayoutConfig, PayoutSummary, ChopType, ChopAgreement } from '../../../types/payout';
import { generateSingleEliminationBracket } from '../../bracket/singleElimination';
import { generateDoubleEliminationBracket } from '../../bracket/doubleElimination';
import { recordMatchScore } from '../../bracket/progression';
import { calculatePayoutPurse, calculateChop } from '../../payout/payoutCalculator';

/** Payout configuration supporting extended $20 cash bill denomination rounding. */
export type BracketPayoutConfig = Omit<PayoutConfig, 'roundToBill'> & {
  roundToBill?: 1 | 5 | 10 | 20;
};

/** Extended configuration for bracket adapters. */
export interface BracketAdapterConfig extends LeagueConfig {
  readonly tournamentId: string;
  readonly name?: string;
  readonly bracketFormat: BracketFormat;
  readonly players: Player[];
  readonly raceTo?: number;
  readonly payoutConfig?: BracketPayoutConfig;
}

/**
 * Tournament bracket adapter driving single and double elimination DES competitions.
 * Adheres strictly to erasableSyntaxOnly (explicit field declarations).
 */
export class BracketAdapter extends BaseLeagueAdapter {
  public readonly tournamentId: string;
  public readonly bracketFormat: BracketFormat;
  protected players: Player[];
  protected matches: Match[];
  protected tournamentState: Tournament | null;
  protected payoutConfig: BracketPayoutConfig | null;
  protected payoutSummary: PayoutSummary | null;
  protected chopAgreement: ChopAgreement | null;

  constructor(id: string, config: BracketAdapterConfig) {
    const canonicalFormat =
      config.bracketFormat === 'DOUBLE_ELIMINATION' ? 'double_elimination' : 'single_elimination';
    super(id, canonicalFormat, config);
    this.tournamentId = config.tournamentId ?? id;
    this.bracketFormat = config.bracketFormat;
    this.players = config.players ? [...config.players] : [];
    this.matches = [];
    this.tournamentState = null;
    this.payoutConfig = config.payoutConfig ?? null;
    this.payoutSummary = null;
    this.chopAgreement = null;
  }

  /** Initializes bracket tournament tree, seeds participants, and schedules initial events. */
  public initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void {
    super.initialize(config, context);
    const bracketCfg = config as Partial<BracketAdapterConfig>;
    if (bracketCfg.players) this.players = [...bracketCfg.players];
    if (bracketCfg.payoutConfig) this.payoutConfig = bracketCfg.payoutConfig;
    const defaultRace = (bracketCfg.raceTo ?? this.config.raceTo) || 3;

    // 1. Generate elimination bracket tree
    if (this.bracketFormat === 'DOUBLE_ELIMINATION') {
      const generated = generateDoubleEliminationBracket(this.tournamentId, this.players, defaultRace);
      this.matches = generated.matches;
    } else {
      const generated = generateSingleEliminationBracket(this.tournamentId, this.players, defaultRace);
      this.matches = generated.matches;
    }

    // 2. Initialize tournament aggregate state
    this.tournamentState = {
      id: this.tournamentId,
      name: bracketCfg.name ?? this.config.name ?? 'Tournament Open',
      format: this.bracketFormat,
      discipline: '8-BALL',
      defaultRaceTo: defaultRace,
      handicapType: 'NONE',
      status: 'IN_PROGRESS',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
    };

    // 3. Emit BRACKET_SEEDED event
    context.schedule('BRACKET_SEEDED', this.id, 0, {
      tournamentId: this.tournamentId,
      format: this.bracketFormat,
      playerCount: this.players.length,
      matchCount: this.matches.length,
    });

    // 4. Emit BRACKET_MATCH_READY for playable Round 1 matches
    for (const match of this.matches) {
      if (match.status === 'READY') {
        context.schedule('BRACKET_MATCH_READY', match.id, 0, {
          matchId: match.id,
          code: match.code,
          player1Id: match.player1.player?.id,
          player2Id: match.player2.player?.id,
        });
      }
    }
  }

  /** Simulates a single rack between participants using FargoRate logistic probability. */
  public simulateRack(matchId: string, context: SimulationContext): RackResult {
    const match = this.matches.find((m) => m.id === matchId);
    if (!match || !match.player1.player || !match.player2.player) {
      throw new Error(`[BracketAdapter] Match ${matchId} cannot simulate rack without valid participants.`);
    }

    const prng = context.getPrngStream('match', matchId);
    const p1 = match.player1.player;
    const p2 = match.player2.player;
    const fargo1 = p1.fargoRate ?? 500;
    const fargo2 = p2.fargoRate ?? 500;
    const probP1 = 1 / (1 + Math.pow(10, (fargo2 - fargo1) / 400));
    const isP1Win = prng.nextBoolean(probP1);
    const winner = isP1Win ? p1 : p2;
    const loser = isP1Win ? p2 : p1;

    const heroRate = (winner.fargoRate ?? 500) / 4000;
    const isERO = prng.nextBoolean(Math.min(0.2, Math.max(0.02, heroRate)));
    const isEightBallBreak = prng.nextBoolean(0.015);

    if (isP1Win) match.player1.score++;
    else match.player2.score++;

    const currentRacks = this.matchRacks.get(matchId) ?? [];
    const rackNumber = currentRacks.length + 1;
    const isTenZero =
      (match.player1.score === 10 && match.player2.score === 0) ||
      (match.player2.score === 10 && match.player1.score === 0);
    const shutout =
      (match.player1.score >= match.player1.raceTo && match.player2.score === 0) ||
      (match.player2.score >= match.player2.raceTo && match.player1.score === 0);

    const rack: RackResult = {
      rackNumber,
      winnerId: winner.id,
      loserId: loser.id,
      winnerScore: isP1Win ? match.player1.score : match.player2.score,
      loserScore: isP1Win ? match.player2.score : match.player1.score,
      durationMs: prng.nextInt(180000, 480000),
      shotCount: prng.nextInt(12, 35),
      foulCount: prng.nextBoolean(0.15) ? 1 : 0,
      achievements: { isERO, isTenZero, isEightBallBreak, breakAndRun: isERO, shutout },
      feats: { ero: isERO, breakAndRun: isERO, eightOnBreak: isEightBallBreak, shutout },
    };

    currentRacks.push(rack);
    this.matchRacks.set(matchId, currentRacks);
    return rack;
  }

  /** Checks if either participant has reached their designated raceTo target. */
  public isMatchComplete(matchId: string, _context: SimulationContext): boolean {
    const match = this.matches.find((m) => m.id === matchId);
    if (!match) return false;
    return match.player1.score >= match.player1.raceTo || match.player2.score >= match.player2.raceTo;
  }

  /** Completes match, updates tournament tree, and schedules downstream events. */
  public onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const match = this.matches.find((m) => m.id === matchId);
    if (!match || !this.tournamentState || !match.player1.player || !match.player2.player) {
      return [];
    }

    const spawned: SimulationEvent[] = [];
    const result = recordMatchScore(
      this.matches,
      matchId,
      match.player1.score,
      match.player2.score,
      this.tournamentState
    );
    if (result.tournamentUpdated) Object.assign(this.tournamentState, result.tournamentUpdated);

    const p1 = match.player1.player;
    const p2 = match.player2.player;
    const isP1Win = match.player1.score > match.player2.score;
    const winnerId = isP1Win ? p1.id : p2.id;
    const loserId = isP1Win ? p2.id : p1.id;
    const winnerScore = Math.max(match.player1.score, match.player2.score);
    const loserScore = Math.min(match.player1.score, match.player2.score);
    const racks = this.matchRacks.get(matchId) ?? [];

    const matchResult: LeagueMatchResult = {
      matchId,
      format: this.bracketFormat.toLowerCase(),
      winnerId,
      loserId,
      winnerScore,
      loserScore,
      racks,
      isComplete: true,
      metadata: { code: match.code, bracketType: match.bracketType, round: match.round },
    };
    this.completedMatches.set(matchId, matchResult);
    this.activeMatches.delete(matchId);

    // 1. Emit MATCH_COMPLETED
    spawned.push(
      context.schedule('MATCH_COMPLETED', matchId, 0, {
        tournamentId: this.tournamentId,
        matchId,
        code: match.code,
        winnerId,
        loserId,
        winnerScore,
        loserScore,
      })
    );

    // 2. Check if tournament has fully concluded
    if (this.tournamentState.status === 'COMPLETED') {
      if (this.payoutConfig) this.payoutSummary = this.calculatePurse(this.players.length);
      spawned.push(
        context.schedule('TOURNAMENT_COMPLETED', this.id, 0, {
          tournamentId: this.tournamentId,
          championId: this.tournamentState.championId,
          runnerUpId: this.tournamentState.runnerUpId,
          payoutSummary: this.payoutSummary,
        })
      );
      if (this.payoutSummary) {
        spawned.push(
          context.schedule('PRIZE_PAYOUT_DISBURSED', this.id, 0, {
            tournamentId: this.tournamentId,
            payoutSummary: this.payoutSummary,
          })
        );
      }
    } else {
      // 3. Grand Finals Reset detection
      const resetMatch = result.updatedMatches.find(
        (m) => m.bracketType === 'FINALS_RESET' && m.status === 'READY'
      );
      if (resetMatch) {
        spawned.push(
          context.schedule('GRAND_FINALS_RESET', this.id, 0, {
            tournamentId: this.tournamentId,
            matchId: resetMatch.id,
            player1Id: resetMatch.player1.player?.id,
            player2Id: resetMatch.player2.player?.id,
          })
        );
        spawned.push(
          context.schedule('BRACKET_MATCH_READY', resetMatch.id, 0, {
            matchId: resetMatch.id,
            code: resetMatch.code,
            player1Id: resetMatch.player1.player?.id,
            player2Id: resetMatch.player2.player?.id,
          })
        );
      }

      // 4. Downstream matches becoming ready
      for (const m of result.updatedMatches) {
        if (m.status === 'READY' && m.id !== matchId && m.bracketType !== 'FINALS_RESET') {
          spawned.push(
            context.schedule('BRACKET_MATCH_READY', m.id, 0, {
              matchId: m.id,
              code: m.code,
              player1Id: m.player1.player?.id,
              player2Id: m.player2.player?.id,
            })
          );
        }
      }
    }

    return spawned;
  }

  /**
   * Calculates tournament payout purse with bill denomination rounding ($1, $5, $10, $20)
   * and zero-leakage breakage absorption into 1st place.
   */
  public calculatePurse(playerCount?: number): PayoutSummary | null {
    if (!this.payoutConfig) return null;
    const count = playerCount ?? this.players.length;
    this.payoutSummary = calculatePayoutPurse(count, this.payoutConfig as PayoutConfig);
    return this.payoutSummary;
  }

  /**
   * Executes a late-night tournament prize chop agreement between surviving players.
   */
  public executeChop(
    survivingPlayers: Array<{
      playerId: string;
      playerName: string;
      bracketLife: 'WINNERS_CHAMP' | 'LOSERS_CHAMP' | 'ALIVE';
    }>,
    chopType: ChopType,
    roundToBill: 1 | 5 | 10 | 20 = 5,
    context?: SimulationContext
  ): ChopAgreement {
    if (!this.payoutSummary && this.payoutConfig) {
      this.calculatePurse();
    }
    const remainingPurse = this.payoutSummary?.netPrizePurse ?? 1000;
    this.chopAgreement = calculateChop(remainingPurse, survivingPlayers, chopType, roundToBill as 1 | 5 | 10);

    if (context) {
      context.schedule('PRIZE_CHOP_EXECUTED', this.id, 0, {
        tournamentId: this.tournamentId,
        chopAgreement: this.chopAgreement,
      });
    }

    return this.chopAgreement;
  }

  protected serializeCustomState(): Record<string, unknown> {
    return {
      tournamentId: this.tournamentId,
      bracketFormat: this.bracketFormat,
      players: structuredClone(this.players),
      matches: structuredClone(this.matches),
      tournamentState: this.tournamentState ? structuredClone(this.tournamentState) : null,
      payoutConfig: this.payoutConfig ? structuredClone(this.payoutConfig) : undefined,
      payoutSummary: this.payoutSummary ? structuredClone(this.payoutSummary) : null,
      chopAgreement: this.chopAgreement ? structuredClone(this.chopAgreement) : null,
    };
  }

  protected deserializeCustomState(customState: Record<string, unknown>): void {
    if (customState.players) this.players = structuredClone(customState.players as Player[]);
    if (customState.matches) this.matches = structuredClone(customState.matches as Match[]);
    if (customState.tournamentState) this.tournamentState = structuredClone(customState.tournamentState as Tournament);
    if (customState.payoutConfig) {
      this.payoutConfig = structuredClone(customState.payoutConfig as BracketPayoutConfig);
    }
    if (customState.payoutSummary) this.payoutSummary = structuredClone(customState.payoutSummary as PayoutSummary);
    if (customState.chopAgreement) this.chopAgreement = structuredClone(customState.chopAgreement as ChopAgreement);
  }

  public getMatches(): Match[] {
    return this.matches;
  }

  public getMatch(matchId: string): Match | undefined {
    return this.matches.find((m) => m.id === matchId);
  }

  public getTournamentState(): Tournament | null {
    return this.tournamentState;
  }

  public getPayoutSummary(): PayoutSummary | null {
    return this.payoutSummary;
  }
  public getChopAgreement(): ChopAgreement | null {
    return this.chopAgreement;
  }
}

// Auto-register bracket adapters in the global registry
registerLeagueAdapter('single_elimination', (cfg) => {
  const bConfig = cfg as BracketAdapterConfig;
  return new BracketAdapter(cfg.leagueId ?? bConfig.tournamentId ?? `tourney_${Date.now()}`, {
    ...cfg,
    tournamentId: bConfig.tournamentId ?? cfg.leagueId ?? `tourney_${Date.now()}`,
    bracketFormat: 'SINGLE_ELIMINATION',
    players: bConfig.players ?? [],
  });
});

registerLeagueAdapter('double_elimination', (cfg) => {
  const bConfig = cfg as BracketAdapterConfig;
  return new BracketAdapter(cfg.leagueId ?? bConfig.tournamentId ?? `tourney_${Date.now()}`, {
    ...cfg,
    tournamentId: bConfig.tournamentId ?? cfg.leagueId ?? `tourney_${Date.now()}`,
    bracketFormat: 'DOUBLE_ELIMINATION',
    players: bConfig.players ?? [],
  });
});
