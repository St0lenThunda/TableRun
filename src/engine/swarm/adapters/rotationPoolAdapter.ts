/**
 * @file rotationPoolAdapter.ts
 * @description Official WPA/BCA 9-Ball and 10-Ball Rotational Cue-Sports League Adapter for TableRun Swarm DES.
 * Features strict lowest-ball-first contact physics, Shot 2 tactical push-out state machine,
 * 3-consecutive-foul loss of game tracking with director warnings, golden break (9 on the snap),
 * early carom/combination win conditions, and ball-in-hand penalty enforcement.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import {
  BaseLeagueAdapter, registerLeagueAdapter,
  type LeagueConfig, type RackResult, type LeagueMatchResult,
} from './leagueAdapter';
import type { SimulationContext } from '../core/contracts/context';
import type { SimulationEvent } from '../core/contracts/events';
import { PlayerAgent } from '../agents/playerAgent';

export type RotationDiscipline = '9-BALL' | '10-BALL';
export type PushOutStatus = 'NONE' | 'DECLARED' | 'OFFERED' | 'ACCEPTED' | 'PASSED_BACK';

export interface RotationPoolConfig extends Omit<LeagueConfig, 'format'> {
  readonly format?: string;
  readonly discipline?: RotationDiscipline;
  readonly raceTo?: number;
  readonly threeFoulRuleEnabled?: boolean;
  readonly pushOutEnabled?: boolean;
  readonly callShot?: boolean;
  readonly earlyComboWinAllowed?: boolean;
  readonly player1Id?: string;
  readonly player2Id?: string;
}

export interface PushOutState {
  status: PushOutStatus;
  declaredBy: string | null;
  offeredTo: string | null;
  acceptedBy: string | null;
}

export interface RotationRackState {
  rackNumber: number;
  ballsRemaining: number[];
  ballOn: number;
  shotCount: number;
  activeShooterId: string;
  opponentId: string;
  consecutiveFouls: Record<string, number>;
  ballInHand: boolean;
  pushOut: PushOutState;
  winnerId: string | null;
  loserId: string | null;
  achievements: {
    isERO: boolean;
    isGoldenBreak: boolean;
    isThreeFoulLoss: boolean;
    isEarlyComboWin: boolean;
  };
}

export interface RotationMatchSnapshot {
  matchId: string;
  player1Id: string;
  player2Id: string;
  player1Score: number;
  player2Score: number;
  currentRackNumber: number;
  rackState: RotationRackState | null;
}

export const ROTATION_POOL_CONSTANTS = {
  DEFAULT_RACE_TO: 5,
  MAX_CONSECUTIVE_FOULS: 3,
  WARNING_FOUL_COUNT: 2,
  BALL_IN_HAND_POT_BOOST: 0.25,
  BALL_IN_HAND_MIN_POT_PROB: 0.85,
  GOLDEN_BREAK_PROBABILITY_9BALL: 0.03,
  EARLY_COMBO_POT_BASE_PROB: 0.08,
  PUSH_OUT_DECISION_POT_FLOOR: 0.35,
  PUSH_OUT_ACCEPT_POT_FLOOR: 0.45,
  SAFETY_SUCCESS_BASE_PROB: 0.65,
  LEGAL_CONTACT_BASE_PROB: 0.95,
  BREAK_SCRATCH_PROBABILITY: 0.05,
} as const;

/**
 * Rotation Pool League Adapter governing 9-Ball and 10-Ball matches.
 */
export class RotationPoolAdapter extends BaseLeagueAdapter {
  public readonly discipline: RotationDiscipline;
  public readonly ballCount: number;
  public readonly moneyBall: number;
  public readonly raceTo: number;
  public readonly threeFoulRuleEnabled: boolean;
  public readonly pushOutEnabled: boolean;
  public readonly callShot: boolean;
  public readonly earlyComboWinAllowed: boolean;
  protected _matchStates: Map<string, RotationMatchSnapshot>;

  constructor(config: Partial<RotationPoolConfig> = {}) {
    const format = config.format ?? (config.discipline === '10-BALL' ? 'rotation_10ball' : 'rotation_9ball');
    const id = config.leagueId ?? `rot_${format.toLowerCase()}`;
    super(id, format, config);

    const discipline: RotationDiscipline = config.discipline ?? (format.toLowerCase().includes('10') ? '10-BALL' : '9-BALL');
    this.discipline = discipline;
    this.ballCount = discipline === '10-BALL' ? 10 : 9;
    this.moneyBall = discipline === '10-BALL' ? 10 : 9;
    this.raceTo = config.raceTo ?? ROTATION_POOL_CONSTANTS.DEFAULT_RACE_TO;
    this.threeFoulRuleEnabled = config.threeFoulRuleEnabled ?? true;
    this.pushOutEnabled = config.pushOutEnabled ?? true;
    this.callShot = config.callShot ?? (discipline === '10-BALL');
    this.earlyComboWinAllowed = config.earlyComboWinAllowed ?? true;
    this._matchStates = new Map();
  }

  public override initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void {
    super.initialize(config, context);
    this._matchStates.clear();
  }

  public getOrCreateMatch(matchId: string): RotationMatchSnapshot {
    let match = this._matchStates.get(matchId);
    if (!match) {
      const cfg = this.config as RotationPoolConfig;
      match = {
        matchId,
        player1Id: cfg.player1Id ?? `${matchId}_p1`,
        player2Id: cfg.player2Id ?? `${matchId}_p2`,
        player1Score: 0,
        player2Score: 0,
        currentRackNumber: 0,
        rackState: null,
      };
      this._matchStates.set(matchId, match);
      this.activeMatches.set(matchId, match as unknown as Record<string, unknown>);
    }
    return match;
  }

  public simulateRack(matchId: string, context: SimulationContext): RackResult {
    const match = this.getOrCreateMatch(matchId);
    match.currentRackNumber++;
    const rackNumber = match.currentRackNumber;
    const prng = context.getPrngStream('match', matchId);
    const p1 = match.player1Id;
    const p2 = match.player2Id;
    const breakerId = rackNumber % 2 === 1 ? p1 : p2;
    const nonBreakerId = breakerId === p1 ? p2 : p1;

    const ballsRemaining: number[] = Array.from({ length: this.ballCount }, (_, i) => i + 1);
    const rack: RotationRackState = {
      rackNumber,
      ballsRemaining,
      ballOn: 1,
      shotCount: 1,
      activeShooterId: breakerId,
      opponentId: nonBreakerId,
      consecutiveFouls: { [p1]: 0, [p2]: 0 },
      ballInHand: false,
      pushOut: { status: 'NONE', declaredBy: null, offeredTo: null, acceptedBy: null },
      winnerId: null,
      loserId: null,
      achievements: { isERO: false, isGoldenBreak: false, isThreeFoulLoss: false, isEarlyComboWin: false },
    };
    match.rackState = rack;

    // Shot 1: Break shot
    if (prng.nextBoolean(ROTATION_POOL_CONSTANTS.BREAK_SCRATCH_PROBABILITY)) {
      rack.consecutiveFouls[breakerId] = 1;
      rack.ballInHand = true;
      rack.activeShooterId = nonBreakerId;
      rack.opponentId = breakerId;
    } else {
      if (this.discipline === '9-BALL' && prng.nextBoolean(ROTATION_POOL_CONSTANTS.GOLDEN_BREAK_PROBABILITY_9BALL)) {
        rack.winnerId = breakerId;
        rack.loserId = nonBreakerId;
        rack.achievements.isGoldenBreak = true;
        rack.achievements.isERO = true;
        return this.finishRack(match, rack);
      }
      const ballsMadeCount = prng.nextInt(0, 2);
      if (ballsMadeCount > 0) {
        for (let b = 0; b < ballsMadeCount && rack.ballsRemaining.length > 2; b++) {
          const pocketIdx = prng.nextInt(0, Math.min(3, rack.ballsRemaining.length - 2));
          rack.ballsRemaining.splice(pocketIdx, 1);
        }
        rack.ballOn = rack.ballsRemaining[0];
      } else {
        rack.activeShooterId = nonBreakerId;
        rack.opponentId = breakerId;
      }
    }

    // Shot 2: Push-out option
    if (this.pushOutEnabled && !rack.ballInHand && rack.ballsRemaining.length > 1) {
      rack.shotCount++;
      const sProb = this.calculateShooterPotProb(rack.activeShooterId, rack.ballOn, context);
      if (sProb < ROTATION_POOL_CONSTANTS.PUSH_OUT_DECISION_POT_FLOOR) {
        rack.pushOut.status = 'OFFERED';
        rack.pushOut.declaredBy = rack.activeShooterId;
        rack.pushOut.offeredTo = rack.opponentId;
        const oppProb = this.calculateShooterPotProb(rack.opponentId, rack.ballOn, context);
        if (oppProb >= ROTATION_POOL_CONSTANTS.PUSH_OUT_ACCEPT_POT_FLOOR) {
          rack.pushOut.status = 'ACCEPTED';
          rack.pushOut.acceptedBy = rack.opponentId;
          const prev = rack.activeShooterId;
          rack.activeShooterId = rack.opponentId;
          rack.opponentId = prev;
        } else {
          rack.pushOut.status = 'PASSED_BACK';
        }
      }
    }

    // Iterative shot loop
    let loopGuard = 0;
    while (!rack.winnerId && rack.ballsRemaining.length > 0 && loopGuard++ < 120) {
      rack.shotCount++;
      rack.ballOn = rack.ballsRemaining[0];
      let potProb = this.calculateShooterPotProb(rack.activeShooterId, rack.ballOn, context);

      if (rack.ballInHand) {
        potProb = Math.max(ROTATION_POOL_CONSTANTS.BALL_IN_HAND_MIN_POT_PROB, potProb + ROTATION_POOL_CONSTANTS.BALL_IN_HAND_POT_BOOST);
        rack.ballInHand = false;
      }

      if (potProb < 0.40 && prng.nextBoolean(ROTATION_POOL_CONSTANTS.SAFETY_SUCCESS_BASE_PROB)) {
        rack.consecutiveFouls[rack.activeShooterId] = 0;
        this.yieldTurn(rack);
        continue;
      }

      if (!prng.nextBoolean(ROTATION_POOL_CONSTANTS.LEGAL_CONTACT_BASE_PROB)) {
        rack.consecutiveFouls[rack.activeShooterId]++;
        this.applyPlayerTilt(rack.activeShooterId, false, context);
        if (rack.consecutiveFouls[rack.activeShooterId] === ROTATION_POOL_CONSTANTS.WARNING_FOUL_COUNT) {
          context.schedule('DIRECTOR_INTERVENTION', this.id, 0, {
            matchId,
            warning: 'TWO_CONSECUTIVE_FOULS',
            playerId: rack.activeShooterId,
          });
        }
        if (this.threeFoulRuleEnabled && rack.consecutiveFouls[rack.activeShooterId] >= ROTATION_POOL_CONSTANTS.MAX_CONSECUTIVE_FOULS) {
          rack.winnerId = rack.opponentId;
          rack.loserId = rack.activeShooterId;
          rack.achievements.isThreeFoulLoss = true;
          break;
        }
        rack.ballInHand = true;
        this.yieldTurn(rack);
        continue;
      }

      rack.consecutiveFouls[rack.activeShooterId] = 0;
      if (
        this.earlyComboWinAllowed &&
        rack.ballOn !== this.moneyBall &&
        rack.ballsRemaining.includes(this.moneyBall) &&
        prng.nextBoolean(ROTATION_POOL_CONSTANTS.EARLY_COMBO_POT_BASE_PROB)
      ) {
        rack.winnerId = rack.activeShooterId;
        rack.loserId = rack.opponentId;
        rack.achievements.isEarlyComboWin = true;
        this.applyPlayerTilt(rack.activeShooterId, true, context);
        break;
      }

      if (prng.nextBoolean(potProb)) {
        const potted = rack.ballsRemaining.shift()!;
        this.applyPlayerTilt(rack.activeShooterId, true, context);
        if (potted === this.moneyBall || rack.ballsRemaining.length === 0) {
          rack.winnerId = rack.activeShooterId;
          rack.loserId = rack.opponentId;
          break;
        }
      } else {
        this.applyPlayerTilt(rack.activeShooterId, false, context);
        this.yieldTurn(rack);
      }
    }

    if (!rack.winnerId) {
      rack.winnerId = rack.activeShooterId;
      rack.loserId = rack.opponentId;
    }
    return this.finishRack(match, rack);
  }

  private finishRack(match: RotationMatchSnapshot, rack: RotationRackState): RackResult {
    const isP1 = rack.winnerId === match.player1Id;
    if (isP1) match.player1Score++;
    else match.player2Score++;

    const currentRacks = this.matchRacks.get(match.matchId) ?? [];
    const isERO = rack.achievements.isERO;
    const is8Break = rack.achievements.isGoldenBreak;
    const rackResult: RackResult = {
      rackNumber: rack.rackNumber,
      winnerId: rack.winnerId!,
      loserId: rack.loserId!,
      winnerScore: isP1 ? match.player1Score : match.player2Score,
      loserScore: isP1 ? match.player2Score : match.player1Score,
      durationMs: rack.shotCount * 22000,
      shotCount: rack.shotCount,
      foulCount: (rack.consecutiveFouls[match.player1Id] ?? 0) + (rack.consecutiveFouls[match.player2Id] ?? 0),
      achievements: { isERO, isTenZero: false, isEightBallBreak: is8Break, breakAndRun: isERO },
      feats: { ero: isERO, breakAndRun: isERO, eightOnBreak: is8Break, shutout: false },
    };
    currentRacks.push(rackResult);
    this.matchRacks.set(match.matchId, currentRacks);
    return rackResult;
  }

  private yieldTurn(rack: RotationRackState): void {
    const prev = rack.activeShooterId;
    rack.activeShooterId = rack.opponentId;
    rack.opponentId = prev;
  }

  private calculateShooterPotProb(shooterId: string, ballNumber: number, context: SimulationContext): number {
    const agent = context.getAgent?.(shooterId);
    let fargo = 500;
    let tilt = 0.0;
    if (agent && agent instanceof PlayerAgent) {
      fargo = agent.fargoRate;
      tilt = agent.tilt;
    }
    const difficultyMod = (ballNumber - 1) * 0.015;
    const baseProb = 1 / (1 + Math.pow(10, (500 - fargo) / 400));
    return Math.max(0.05, Math.min(0.98, baseProb - difficultyMod - tilt * 0.15));
  }

  private applyPlayerTilt(playerId: string, isPot: boolean, context: SimulationContext): void {
    const agent = context.getAgent?.(playerId);
    if (agent && agent instanceof PlayerAgent) {
      agent.recordShot(isPot);
    }
  }

  public isMatchComplete(matchId: string, _context: SimulationContext): boolean {
    const match = this._matchStates.get(matchId);
    if (!match) return false;
    return match.player1Score >= this.raceTo || match.player2Score >= this.raceTo;
  }

  public onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const match = this._matchStates.get(matchId);
    if (!match) return [];
    const isP1 = match.player1Score >= this.raceTo;
    const winnerId = isP1 ? match.player1Id : match.player2Id;
    const loserId = isP1 ? match.player2Id : match.player1Id;
    const winnerScore = isP1 ? match.player1Score : match.player2Score;
    const loserScore = isP1 ? match.player2Score : match.player1Score;

    const result: LeagueMatchResult = {
      matchId,
      format: this.format,
      winnerId,
      loserId,
      winnerScore,
      loserScore,
      racks: this.matchRacks.get(matchId) ?? [],
      isComplete: true,
      durationMs: (this.matchRacks.get(matchId) ?? []).reduce((sum, r) => sum + (r.durationMs ?? 0), 0),
    };
    this.completedMatches.set(matchId, result);

    return [
      context.schedule('MATCH_COMPLETED', this.id, 0, {
        matchId, format: this.format, discipline: this.discipline, winnerId, loserId, winnerScore, loserScore,
      }),
    ];
  }

  protected override serializeCustomState(): Record<string, unknown> {
    const matchesObj: Record<string, unknown> = {};
    for (const [k, v] of this._matchStates.entries()) {
      matchesObj[k] = structuredClone(v);
    }
    return { discipline: this.discipline, raceTo: this.raceTo, matches: matchesObj };
  }

  protected override deserializeCustomState(customState: Record<string, unknown>): void {
    if (!customState || typeof customState !== 'object') return;
    this._matchStates.clear();
    const matchesObj = customState.matches as Record<string, RotationMatchSnapshot> | undefined;
    if (matchesObj) {
      for (const [k, v] of Object.entries(matchesObj)) {
        this._matchStates.set(k, structuredClone(v));
      }
    }
  }
}
export function createRotationPoolAdapter(config: Partial<RotationPoolConfig> = {}): RotationPoolAdapter {
  return new RotationPoolAdapter(config);
}
registerLeagueAdapter('rotation_9ball', (cfg) => new RotationPoolAdapter({ ...cfg, discipline: '9-BALL' }));
registerLeagueAdapter('rotation_10ball', (cfg) => new RotationPoolAdapter({ ...cfg, discipline: '10-BALL' }));
