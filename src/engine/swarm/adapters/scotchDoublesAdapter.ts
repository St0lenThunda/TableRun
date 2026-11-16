/**
 * @file scotchDoublesAdapter.ts
 * @description Official Scotch Doubles Cue-Sports League Adapter for TableRun Swarm DES.
 * Simulates strict 2-player alternating-shot mechanics with turn order preservation
 * across innings, fouls, and rack boundaries (strictRackContinuity).
 * Features partner chemistry modifiers (C in [0.0, 1.0]) modulating shot confidence,
 * emotional tilt spillover cascades on misses, coach timeouts, and out-of-turn foul penalties.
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

export interface ScotchTeamConfig {
  readonly id: string;
  readonly name: string;
  readonly playerIds: readonly [string, string];
  readonly chemistry?: number; // [0.0 - 1.0], default 0.70
}

export interface ScotchDoublesConfig extends Omit<LeagueConfig, 'format'> {
  readonly format?: string;
  readonly team1?: ScotchTeamConfig;
  readonly team2?: ScotchTeamConfig;
  readonly raceTo?: number;
  readonly discipline?: '8-BALL' | '9-BALL' | '10-BALL';
  readonly coachingAllowed?: boolean;
  readonly coachTimeoutsPerRack?: number;
  readonly strictRackContinuity?: boolean;
}

export interface ScotchTeamState {
  id: string;
  name: string;
  players: [string, string];
  nextShooterIndex: 0 | 1;
  chemistry: number;
  score: number;
  timeoutsRemaining: number;
  totalShots: number;
  totalFouls: number;
}

export interface ScotchMatchSnapshot {
  matchId: string;
  discipline: '8-BALL' | '9-BALL' | '10-BALL';
  raceTo: number;
  team1: ScotchTeamState;
  team2: ScotchTeamState;
  activeTeamId: string;
  currentRackNumber: number;
  isCompleted: boolean;
  winnerTeamId: string | null;
}

export const SCOTCH_DOUBLES_CONSTANTS = {
  DEFAULT_RACE_TO: 4,
  DEFAULT_CHEMISTRY: 0.70,
  CHEMISTRY_POT_SCALE: 0.10,          // (chemistry - 0.50) * 0.10
  PARTNER_TILT_MAX_SPILLOVER: 0.20,   // 0.20 * (1 - chemistry)
  PARTNER_TILT_POT_RECOVERY: 0.05,    // 0.05 * chemistry
  COACH_TIMEOUT_POT_BOOST: 0.10,      // +10% pot prob during coach timeout
  COACH_TIMEOUT_TILT_RECOVERY: 0.05,  // -0.05 tilt on huddle
  DEFAULT_TIMEOUTS_PER_RACK: 1,
} as const;

/**
 * Scotch Doubles League Adapter simulating 2-player team alternating-shot dynamics.
 */
export class ScotchDoublesAdapter extends BaseLeagueAdapter {
  public readonly discipline: '8-BALL' | '9-BALL' | '10-BALL';
  public readonly raceTo: number;
  public readonly coachingAllowed: boolean;
  public readonly coachTimeoutsPerRack: number;
  public readonly strictRackContinuity: boolean;
  protected _team1Config: ScotchTeamConfig;
  protected _team2Config: ScotchTeamConfig;
  protected _matches: Map<string, ScotchMatchSnapshot>;

  constructor(config: Partial<ScotchDoublesConfig> = {}) {
    const format = config.format ?? 'scotch_doubles';
    const id = config.leagueId ?? 'scotch_doubles_league';
    super(id, format, config);

    this.discipline = config.discipline ?? '8-BALL';
    this.raceTo = config.raceTo ?? SCOTCH_DOUBLES_CONSTANTS.DEFAULT_RACE_TO;
    this.coachingAllowed = config.coachingAllowed ?? true;
    this.coachTimeoutsPerRack = config.coachTimeoutsPerRack ?? SCOTCH_DOUBLES_CONSTANTS.DEFAULT_TIMEOUTS_PER_RACK;
    this.strictRackContinuity = config.strictRackContinuity ?? true;

    this._team1Config = config.team1 ?? { id: 'team_1', name: 'Team 1', playerIds: ['p1_a', 'p1_b'], chemistry: 0.70 };
    this._team2Config = config.team2 ?? { id: 'team_2', name: 'Team 2', playerIds: ['p2_a', 'p2_b'], chemistry: 0.70 };
    this._matches = new Map();
  }

  public override initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void {
    super.initialize(config, context);
    this._matches.clear();
  }

  private initTeamState(cfg: ScotchTeamConfig): ScotchTeamState {
    return {
      id: cfg.id,
      name: cfg.name,
      players: [cfg.playerIds[0], cfg.playerIds[1]],
      nextShooterIndex: 0,
      chemistry: Math.max(0.0, Math.min(1.0, cfg.chemistry ?? SCOTCH_DOUBLES_CONSTANTS.DEFAULT_CHEMISTRY)),
      score: 0,
      timeoutsRemaining: this.coachTimeoutsPerRack,
      totalShots: 0,
      totalFouls: 0,
    };
  }

  public getOrCreateMatch(matchId: string): ScotchMatchSnapshot {
    let match = this._matches.get(matchId);
    if (!match) {
      match = {
        matchId,
        discipline: this.discipline,
        raceTo: this.raceTo,
        team1: this.initTeamState(this._team1Config),
        team2: this.initTeamState(this._team2Config),
        activeTeamId: this._team1Config.id,
        currentRackNumber: 0,
        isCompleted: false,
        winnerTeamId: null,
      };
      this._matches.set(matchId, match);
      this.activeMatches.set(matchId, match as unknown as Record<string, unknown>);
    }
    return match;
  }

  public getActiveShooter(team: ScotchTeamState): string {
    return team.players[team.nextShooterIndex];
  }

  public advanceTeamShooter(team: ScotchTeamState): void {
    team.nextShooterIndex = (team.nextShooterIndex === 0 ? 1 : 0) as 0 | 1;
  }

  public validateShooterOrder(team: ScotchTeamState, shooterId: string): boolean {
    return this.getActiveShooter(team) === shooterId;
  }

  public triggerCoachTimeout(team: ScotchTeamState, context: SimulationContext): boolean {
    if (!this.coachingAllowed || team.timeoutsRemaining <= 0) return false;
    team.timeoutsRemaining--;
    for (const pid of team.players) {
      const agent = context.getAgent?.(pid);
      if (agent && agent instanceof PlayerAgent) {
        agent.recordShot(true, SCOTCH_DOUBLES_CONSTANTS.COACH_TIMEOUT_TILT_RECOVERY);
      }
    }
    return true;
  }

  public applyPartnerTiltSpillover(
    shooterId: string,
    partnerId: string,
    chemistry: number,
    isPot: boolean,
    context: SimulationContext
  ): void {
    const sAgent = context.getAgent?.(shooterId);
    const pAgent = context.getAgent?.(partnerId);

    if (isPot) {
      if (sAgent && sAgent instanceof PlayerAgent) sAgent.recordShot(true);
      if (pAgent && pAgent instanceof PlayerAgent) {
        pAgent.recordShot(true, SCOTCH_DOUBLES_CONSTANTS.PARTNER_TILT_POT_RECOVERY * chemistry);
      }
    } else {
      if (sAgent && sAgent instanceof PlayerAgent) sAgent.recordShot(false);
      if (pAgent && pAgent instanceof PlayerAgent) {
        const spillover = Math.round(SCOTCH_DOUBLES_CONSTANTS.PARTNER_TILT_MAX_SPILLOVER * (1.0 - chemistry) * 10000) / 10000;
        pAgent.recordShot(false, spillover);
      }
    }
  }

  public simulateRack(matchId: string, context: SimulationContext): RackResult {
    const match = this.getOrCreateMatch(matchId);
    match.currentRackNumber++;
    const rackNumber = match.currentRackNumber;
    const prng = context.getPrngStream('match', matchId);

    // Reset timeouts per rack
    match.team1.timeoutsRemaining = this.coachTimeoutsPerRack;
    match.team2.timeoutsRemaining = this.coachTimeoutsPerRack;

    if (!this.strictRackContinuity) {
      match.team1.nextShooterIndex = 0;
      match.team2.nextShooterIndex = 0;
    }

    // Alternating team breaks: odd racks team1, even racks team2
    const breakingTeam = rackNumber % 2 === 1 ? match.team1 : match.team2;
    const nonBreakingTeam = breakingTeam.id === match.team1.id ? match.team2 : match.team1;
    let activeTeam = breakingTeam;
    let opponentTeam = nonBreakingTeam;

    let ballsRemaining = 8; // e.g. 7 solids/stripes + 8-ball
    let shotCount = 0;
    let foulCount = 0;
    let rackWinnerTeam: ScotchTeamState | null = null;
    let ballInHand = false;
    let timeoutBoost = 0.0;

    // Break shot
    shotCount++;
    breakingTeam.totalShots++;
    const breakShooter = this.getActiveShooter(breakingTeam);
    const breakPartner = breakingTeam.players[breakingTeam.nextShooterIndex === 0 ? 1 : 0];
    this.advanceTeamShooter(breakingTeam);

    if (prng.nextBoolean(0.05)) {
      // Scratch on break
      foulCount++;
      breakingTeam.totalFouls++;
      this.applyPartnerTiltSpillover(breakShooter, breakPartner, breakingTeam.chemistry, false, context);
      ballInHand = true;
      activeTeam = nonBreakingTeam;
      opponentTeam = breakingTeam;
    } else {
      this.applyPartnerTiltSpillover(breakShooter, breakPartner, breakingTeam.chemistry, true, context);
      // Pockets 1 ball on break
      ballsRemaining--;
    }

    // Iterative shot loop
    let loopGuard = 0;
    while (!rackWinnerTeam && ballsRemaining > 0 && loopGuard++ < 80) {
      shotCount++;
      activeTeam.totalShots++;
      const currentShooter = this.getActiveShooter(activeTeam);
      const currentPartner = activeTeam.players[activeTeam.nextShooterIndex === 0 ? 1 : 0];

      // Advance immediately: Scotch Doubles strictly alternates every single shot
      this.advanceTeamShooter(activeTeam);

      // Coach timeout check (10% chance if available and high tilt)
      if (this.coachingAllowed && activeTeam.timeoutsRemaining > 0 && prng.nextBoolean(0.12)) {
        this.triggerCoachTimeout(activeTeam, context);
        timeoutBoost = SCOTCH_DOUBLES_CONSTANTS.COACH_TIMEOUT_POT_BOOST;
      } else {
        timeoutBoost = 0.0;
      }

      // Pot probability calculation with chemistry modifier
      const agent = context.getAgent?.(currentShooter);
      const fargo = (agent && agent instanceof PlayerAgent) ? agent.fargoRate : 500;
      const tilt = (agent && agent instanceof PlayerAgent) ? agent.tilt : 0.0;
      const baseProb = 1 / (1 + Math.pow(10, (500 - fargo) / 400));
      const chemDelta = (activeTeam.chemistry - 0.50) * SCOTCH_DOUBLES_CONSTANTS.CHEMISTRY_POT_SCALE;
      let effectivePotProb = baseProb + chemDelta - tilt * 0.15 + timeoutBoost;

      if (ballInHand) {
        effectivePotProb += 0.25;
        ballInHand = false;
      }
      effectivePotProb = Math.max(0.05, Math.min(0.98, effectivePotProb));

      // Check for foul (illegal hit / scratch)
      if (prng.nextBoolean(0.06)) {
        foulCount++;
        activeTeam.totalFouls++;
        this.applyPartnerTiltSpillover(currentShooter, currentPartner, activeTeam.chemistry, false, context);
        ballInHand = true;
        const tmp = activeTeam;
        activeTeam = opponentTeam;
        opponentTeam = tmp;
        continue;
      }

      // Shot execution
      if (prng.nextBoolean(effectivePotProb)) {
        ballsRemaining--;
        this.applyPartnerTiltSpillover(currentShooter, currentPartner, activeTeam.chemistry, true, context);
        if (ballsRemaining === 0) {
          rackWinnerTeam = activeTeam;
          break;
        }
        // Team continues inning with PARTNER shooting next (already advanced!)
      } else {
        this.applyPartnerTiltSpillover(currentShooter, currentPartner, activeTeam.chemistry, false, context);
        // Miss: turn passes to opponent team
        const tmp = activeTeam;
        activeTeam = opponentTeam;
        opponentTeam = tmp;
      }
    }

    if (!rackWinnerTeam) {
      rackWinnerTeam = activeTeam;
    }
    const rackLoserTeam = rackWinnerTeam.id === match.team1.id ? match.team2 : match.team1;
    rackWinnerTeam.score++;

    const isERO = shotCount <= 9 && foulCount === 0;
    const rackResult: RackResult = {
      rackNumber,
      winnerId: rackWinnerTeam.id,
      loserId: rackLoserTeam.id,
      winnerScore: rackWinnerTeam.score,
      loserScore: rackLoserTeam.score,
      durationMs: shotCount * 24000,
      shotCount,
      foulCount,
      achievements: { isERO, isTenZero: false, isEightBallBreak: false, breakAndRun: isERO },
      feats: { ero: isERO, breakAndRun: isERO, eightOnBreak: false, shutout: false },
    };

    const currentRacks = this.matchRacks.get(matchId) ?? [];
    currentRacks.push(rackResult);
    this.matchRacks.set(matchId, currentRacks);
    return rackResult;
  }

  public isMatchComplete(matchId: string, _context: SimulationContext): boolean {
    const match = this._matches.get(matchId);
    if (!match) return false;
    return match.team1.score >= this.raceTo || match.team2.score >= this.raceTo;
  }

  public onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const match = this._matches.get(matchId);
    if (!match) return [];
    const isTeam1Winner = match.team1.score >= this.raceTo;
    const winnerTeam = isTeam1Winner ? match.team1 : match.team2;
    const loserTeam = isTeam1Winner ? match.team2 : match.team1;
    match.isCompleted = true;
    match.winnerTeamId = winnerTeam.id;

    const result: LeagueMatchResult = {
      matchId,
      format: this.format,
      winnerId: winnerTeam.id,
      loserId: loserTeam.id,
      winnerScore: winnerTeam.score,
      loserScore: loserTeam.score,
      racks: this.matchRacks.get(matchId) ?? [],
      isComplete: true,
      durationMs: (this.matchRacks.get(matchId) ?? []).reduce((sum, r) => sum + (r.durationMs ?? 0), 0),
    };
    this.completedMatches.set(matchId, result);

    return [
      context.schedule('MATCH_COMPLETED', this.id, 0, {
        matchId, format: this.format, discipline: this.discipline, winnerId: winnerTeam.id, loserId: loserTeam.id, winnerScore: winnerTeam.score, loserScore: loserTeam.score,
      }),
    ];
  }

  protected override serializeCustomState(): Record<string, unknown> {
    const matchesObj: Record<string, unknown> = {};
    for (const [k, v] of this._matches.entries()) {
      matchesObj[k] = {
        ...v,
        team1: { ...v.team1, players: [...v.team1.players] },
        team2: { ...v.team2, players: [...v.team2.players] },
      };
    }
    return { discipline: this.discipline, raceTo: this.raceTo, matches: matchesObj };
  }

  protected override deserializeCustomState(customState: Record<string, unknown>): void {
    if (!customState || typeof customState !== 'object') return;
    this._matches.clear();
    const matchesObj = customState.matches as Record<string, ScotchMatchSnapshot> | undefined;
    if (matchesObj) {
      for (const [k, v] of Object.entries(matchesObj)) {
        this._matches.set(k, {
          ...v,
          team1: { ...v.team1, players: [v.team1.players[0], v.team1.players[1]] },
          team2: { ...v.team2, players: [v.team2.players[0], v.team2.players[1]] },
        });
      }
    }
  }
}

export function createScotchDoublesAdapter(config: Partial<ScotchDoublesConfig> = {}): ScotchDoublesAdapter {
  return new ScotchDoublesAdapter(config);
}

registerLeagueAdapter('scotch_doubles', (cfg) => new ScotchDoublesAdapter(cfg));
