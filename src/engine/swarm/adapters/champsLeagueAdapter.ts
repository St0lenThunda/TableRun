/**
 * @file champsLeagueAdapter.ts
 * @description Official Champ's 8-Ball League Format Adapter for TableRun Swarm DES.
 * Models 3-player, 4-round, 12-rack match sheet simulation with alternating breaks,
 * VNEA/BCA 10-point must scoring, handicap differentials, feat detection, and dues ledger.
 *
 * Invariants: Strictly < 400 lines, erasableSyntaxOnly, pure engine architecture.
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseLeagueAdapter, registerLeagueAdapter, type LeagueConfig, type RackResult } from './leagueAdapter';
import type { SimulationEvent, SimulationContext } from '../core/types';

export interface ChampsPlayerConfig {
  readonly id: string;
  readonly name: string;
  readonly handicap: number;
  readonly isSub?: boolean;
  readonly fargoRate?: number;
}

export interface ChampsTeamConfig {
  readonly id: string;
  readonly name: string;
  readonly teamNumber: number;
  readonly players: readonly [ChampsPlayerConfig, ChampsPlayerConfig, ChampsPlayerConfig];
}

export interface ChampsMatchConfig extends LeagueConfig {
  readonly matchId: string;
  readonly tableId?: string;
  readonly tableNumber?: number | null;
  readonly weekNumber?: number;
  readonly homeTeam: ChampsTeamConfig;
  readonly awayTeam: ChampsTeamConfig;
  readonly duesAssessed?: boolean;
}

export interface ChampsRackScore {
  readonly rackNumber: number; readonly roundNumber: number; readonly matchupIndex: number;
  readonly homePlayerId: string; readonly awayPlayerId: string; readonly breakerPlayerId: string;
  readonly homeBreaks: boolean; homeScore: number; awayScore: number;
  winnerId: string; loserId: string;
  feats: { ero: boolean; breakAndRun: boolean; eightOnBreak: boolean; shutout: boolean };
}

export interface ChampsRoundTotal {
  readonly roundNumber: number; homeRaw: number; awayRaw: number;
  homeHandicapBonus: number; awayHandicapBonus: number;
  homeTotal: number; awayTotal: number; winner: 'home' | 'away' | 'tie' | null;
}

export interface ChampsMatchState {
  readonly matchId: string; readonly homeTeam: ChampsTeamConfig; readonly awayTeam: ChampsTeamConfig;
  readonly homeTotalHandicap: number; readonly awayTotalHandicap: number;
  readonly homeHandicapPoints: number; readonly awayHandicapPoints: number;
  currentRackIndex: number; readonly rackScores: ChampsRackScore[];
  readonly roundTotals: ChampsRoundTotal[];
  homeRoundWins: number; awayRoundWins: number; tiedRounds: number;
  totalMatchPointsHome: number; totalMatchPointsAway: number;
  isComplete: boolean; winnerTeamId?: string | null;
}

export interface ChampsDuesAccount {
  teamNumber: number;
  teamName: string;
  expectedTotal: number;
  collectedTotal: number;
  balanceOwed: number; // >0 OWING, <0 PREPAID, 0 PAID
  status: 'PAID' | 'OWING' | 'PREPAID';
  payments: Array<{ timestamp: number; amount: number; method: string; notes?: string }>;
}

/**
 * Official Champ's 8-Ball League Format Adapter.
 */
export class ChampsLeagueAdapter extends BaseLeagueAdapter {
  private matches: Map<string, ChampsMatchState>;
  private duesAccounts: Map<number, ChampsDuesAccount>;
  public readonly weeklyEnvelopeAmount: number = 20.0;
  public readonly playerStartFee: number = 35.0;
  public readonly subFirstPlayFee: number = 10.0;

  constructor(id: string = 'champs-adapter', config?: Partial<ChampsMatchConfig>) {
    super(id, 'champs_8ball', config);
    this.matches = new Map();
    this.duesAccounts = new Map();
  }

  public override initialize(config: LeagueConfig | Record<string, unknown>, context: SimulationContext): void {
    super.initialize(config, context);
    this.matches.clear();
    const c = config as Partial<ChampsMatchConfig>;
    if (c.matchId && c.homeTeam && c.awayTeam) {
      this.createMatchSheet(c.matchId, c.homeTeam, c.awayTeam, c.duesAssessed ?? false);
    }
  }

  /** Constructs a 4-round, 12-rack match sheet with handicap bonuses. */
  public createMatchSheet(
    matchId: string,
    homeTeam: ChampsTeamConfig,
    awayTeam: ChampsTeamConfig,
    assessDues: boolean = false
  ): ChampsMatchState {
    const homeTotalHdcp = homeTeam.players.reduce((sum, p) => sum + p.handicap, 0);
    const awayTotalHdcp = awayTeam.players.reduce((sum, p) => sum + p.handicap, 0);
    const diff = Math.abs(homeTotalHdcp - awayTotalHdcp);
    const homeBonus = homeTotalHdcp < awayTotalHdcp ? diff : 0;
    const awayBonus = awayTotalHdcp < homeTotalHdcp ? diff : 0;

    const roundTotals: ChampsRoundTotal[] = [1, 2, 3, 4].map((roundNum) => ({
      roundNumber: roundNum,
      homeRaw: 0,
      awayRaw: 0,
      homeHandicapBonus: homeBonus,
      awayHandicapBonus: awayBonus,
      homeTotal: homeBonus,
      awayTotal: awayBonus,
      winner: null,
    }));

    const state: ChampsMatchState = {
      matchId,
      homeTeam,
      awayTeam,
      homeTotalHandicap: homeTotalHdcp,
      awayTotalHandicap: awayTotalHdcp,
      homeHandicapPoints: homeBonus,
      awayHandicapPoints: awayBonus,
      currentRackIndex: 0,
      rackScores: [],
      roundTotals,
      homeRoundWins: 0,
      awayRoundWins: 0,
      tiedRounds: 0,
      totalMatchPointsHome: homeBonus * 4,
      totalMatchPointsAway: awayBonus * 4,
      isComplete: false,
      winnerTeamId: null,
    };

    this.matches.set(matchId, state);
    if (assessDues) {
      this.assessWeeklyDues(homeTeam.teamNumber, homeTeam.name, 1);
      this.assessWeeklyDues(awayTeam.teamNumber, awayTeam.name, 1);
    }
    return state;
  }

  /** Computes round, matchup, player indices and alternating break for rackIndex (0..11). */
  public getMatchupTopology(rackIndex: number): {
    roundNumber: number;
    matchupIndex: number;
    homePlayerIndex: number;
    awayPlayerIndex: number;
    homeBreaks: boolean;
  } {
    const roundNumber = Math.floor(rackIndex / 3) + 1;
    const matchupIndex = rackIndex % 3;
    const homePlayerIndex = matchupIndex;
    let awayPlayerIndex: number;
    if (roundNumber === 1 || roundNumber === 4) awayPlayerIndex = matchupIndex;
    else if (roundNumber === 2) awayPlayerIndex = (matchupIndex + 1) % 3;
    else awayPlayerIndex = (matchupIndex + 2) % 3;
    const homeBreaks = roundNumber === 1 || roundNumber === 3;
    return { roundNumber, matchupIndex, homePlayerIndex, awayPlayerIndex, homeBreaks };
  }

  /** Simulates rack using PRNG, evaluating feats, 10-point must scoring, and round progression. */
  public override simulateRack(matchId: string, context: SimulationContext): RackResult {
    const match = this.matches.get(matchId);
    if (!match) throw new Error(`[ChampsLeagueAdapter] Match '${matchId}' not found.`);
    if (match.isComplete || match.currentRackIndex >= 12) {
      throw new Error(`[ChampsLeagueAdapter] Match '${matchId}' is already completed.`);
    }

    const rackIndex = match.currentRackIndex;
    const { roundNumber, matchupIndex, homePlayerIndex, awayPlayerIndex, homeBreaks } =
      this.getMatchupTopology(rackIndex);

    const homePlayer = match.homeTeam.players[homePlayerIndex];
    const awayPlayer = match.awayTeam.players[awayPlayerIndex];
    const breaker = homeBreaks ? homePlayer : awayPlayer;
    const prng = context.getPrngStream('champs', matchId);

    const breakerFargo = breaker.fargoRate ?? 500;
    const prob8OB = 0.015;
    const probERO = Math.max(0.01, Math.min(0.35, 0.05 * Math.pow(10, (breakerFargo - 500) / 350)));

    let homeScore = 0;
    let awayScore = 0;
    let isERO = false;
    let isEightBallBreak = false;
    let isShutout = false;
    let winnerId = '';
    let loserId = '';

    if (prng.nextBoolean(prob8OB)) {
      isEightBallBreak = true;
      isShutout = true;
      if (homeBreaks) { homeScore = 10; awayScore = 0; winnerId = homePlayer.id; loserId = awayPlayer.id; }
      else { awayScore = 10; homeScore = 0; winnerId = awayPlayer.id; loserId = homePlayer.id; }
    } else if (prng.nextBoolean(probERO)) {
      isERO = true;
      isShutout = true;
      if (homeBreaks) { homeScore = 10; awayScore = 0; winnerId = homePlayer.id; loserId = awayPlayer.id; }
      else { awayScore = 10; homeScore = 0; winnerId = awayPlayer.id; loserId = homePlayer.id; }
    } else {
      const probHomeWin = 1 / (1 + Math.pow(10, (awayPlayer.handicap - homePlayer.handicap) / 5));
      const homeWins = prng.nextBoolean(probHomeWin);
      const loserBalls = Math.max(0, Math.min(7, prng.nextInt(0, 7)));
      if (homeWins) {
        homeScore = 10;
        awayScore = loserBalls;
        winnerId = homePlayer.id;
        loserId = awayPlayer.id;
      } else {
        awayScore = 10;
        homeScore = loserBalls;
        winnerId = awayPlayer.id;
        loserId = homePlayer.id;
      }
      if (loserBalls === 0) isShutout = true;
    }

    match.rackScores.push({
      rackNumber: rackIndex + 1, roundNumber, matchupIndex,
      homePlayerId: homePlayer.id, awayPlayerId: awayPlayer.id,
      breakerPlayerId: breaker.id, homeBreaks, homeScore, awayScore,
      winnerId, loserId,
      feats: { ero: isERO, breakAndRun: isERO, eightOnBreak: isEightBallBreak, shutout: isShutout },
    });
    match.currentRackIndex++;

    const roundTotal = match.roundTotals[roundNumber - 1];
    roundTotal.homeRaw += homeScore;
    roundTotal.awayRaw += awayScore;
    roundTotal.homeTotal = roundTotal.homeRaw + roundTotal.homeHandicapBonus;
    roundTotal.awayTotal = roundTotal.awayRaw + roundTotal.awayHandicapBonus;

    if (match.currentRackIndex % 3 === 0) {
      if (roundTotal.homeTotal > roundTotal.awayTotal) { roundTotal.winner = 'home'; match.homeRoundWins++; }
      else if (roundTotal.awayTotal > roundTotal.homeTotal) { roundTotal.winner = 'away'; match.awayRoundWins++; }
      else { roundTotal.winner = 'tie'; match.tiedRounds++; }
    }

    match.totalMatchPointsHome = match.roundTotals.reduce((sum, r) => sum + r.homeTotal, 0);
    match.totalMatchPointsAway = match.roundTotals.reduce((sum, r) => sum + r.awayTotal, 0);

    const rackResult: RackResult = {
      rackNumber: rackIndex + 1, winnerId, loserId,
      winnerScore: winnerId === homePlayer.id ? homeScore : awayScore,
      loserScore: winnerId === homePlayer.id ? awayScore : homeScore,
      durationMs: prng.nextInt(180000, 480000), ballsPottedWinner: 8,
      ballsPottedLoser: winnerId === homePlayer.id ? awayScore : homeScore,
      achievements: { isERO, isTenZero: isShutout, isEightBallBreak, breakAndRun: isERO, shutout: isShutout },
      feats: { ero: isERO, breakAndRun: isERO, eightOnBreak: isEightBallBreak, shutout: isShutout },
    };

    const currentRacks = this.matchRacks.get(matchId) ?? [];
    currentRacks.push(rackResult);
    this.matchRacks.set(matchId, currentRacks);

    if (match.currentRackIndex >= 12) {
      match.isComplete = true;
      if (match.homeRoundWins > match.awayRoundWins) match.winnerTeamId = match.homeTeam.id;
      else if (match.awayRoundWins > match.homeRoundWins) match.winnerTeamId = match.awayTeam.id;
      else if (match.totalMatchPointsHome > match.totalMatchPointsAway) match.winnerTeamId = match.homeTeam.id;
      else if (match.totalMatchPointsAway > match.totalMatchPointsHome) match.winnerTeamId = match.awayTeam.id;
      else match.winnerTeamId = null;

      this.completedMatches.set(matchId, {
        matchId, format: this.format, winnerId: match.winnerTeamId ?? 'TIE',
        loserId: match.winnerTeamId === null ? 'TIE' : (match.winnerTeamId === match.homeTeam.id ? match.awayTeam.id : match.homeTeam.id),
        winnerScore: Math.max(match.homeRoundWins, match.awayRoundWins),
        loserScore: Math.min(match.homeRoundWins, match.awayRoundWins),
        racks: this.matchRacks.get(matchId) ?? [], isComplete: true,
      });
    }

    return rackResult;
  }

  public override isMatchComplete(matchId: string, _context: SimulationContext): boolean {
    const match = this.matches.get(matchId);
    return match ? match.isComplete : false;
  }

  public override onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const match = this.matches.get(matchId);
    if (!match) return [];
    this.completedMatches.set(matchId, {
      matchId, format: this.format, winnerId: match.winnerTeamId ?? 'TIE',
      loserId: match.winnerTeamId === null ? 'TIE' : (match.winnerTeamId === match.homeTeam.id ? match.awayTeam.id : match.homeTeam.id),
      winnerScore: Math.max(match.homeRoundWins, match.awayRoundWins),
      loserScore: Math.min(match.homeRoundWins, match.awayRoundWins),
      racks: this.matchRacks.get(matchId) ?? [], isComplete: true,
    });
    return [
      context.schedule('MATCH_COMPLETED', matchId, 0, {
        matchId, format: this.format, homeTeamId: match.homeTeam.id, awayTeamId: match.awayTeam.id,
        homeRoundWins: match.homeRoundWins, awayRoundWins: match.awayRoundWins, tiedRounds: match.tiedRounds,
        totalMatchPointsHome: match.totalMatchPointsHome, totalMatchPointsAway: match.totalMatchPointsAway,
        winnerTeamId: match.winnerTeamId,
      }),
    ];
  }

  public getMatchState(matchId: string): ChampsMatchState | undefined {
    return this.matches.get(matchId);
  }

  // --- DUES LEDGER DOMAIN METHODS ---

  public assessWeeklyDues(teamNumber: number, teamName: string, weeksCount: number = 1): ChampsDuesAccount {
    const acc = this.getOrCreateDuesAccount(teamNumber, teamName);
    acc.expectedTotal += weeksCount * this.weeklyEnvelopeAmount;
    this.updateDuesStatus(acc);
    return acc;
  }

  public assessSeasonStart(teamNumber: number, teamName: string, regularCount: number = 3, subCount: number = 0): ChampsDuesAccount {
    const acc = this.getOrCreateDuesAccount(teamNumber, teamName);
    acc.expectedTotal += regularCount * this.playerStartFee + subCount * this.subFirstPlayFee;
    this.updateDuesStatus(acc);
    return acc;
  }

  public recordDuesPayment(teamNumber: number, amount: number, method: string = 'CASH_ENVELOPE', notes?: string): ChampsDuesAccount {
    const acc = this.getOrCreateDuesAccount(teamNumber, `Team ${teamNumber}`);
    acc.collectedTotal += amount;
    acc.payments.push({ timestamp: Date.now(), amount, method, notes });
    this.updateDuesStatus(acc);
    return acc;
  }

  public getDuesAccount(teamNumber: number): ChampsDuesAccount | undefined {
    return this.duesAccounts.get(teamNumber);
  }

  public getAllDuesAccounts(): ChampsDuesAccount[] {
    return Array.from(this.duesAccounts.values());
  }

  private getOrCreateDuesAccount(teamNumber: number, teamName: string): ChampsDuesAccount {
    let acc = this.duesAccounts.get(teamNumber);
    if (!acc) {
      acc = { teamNumber, teamName, expectedTotal: 0, collectedTotal: 0, balanceOwed: 0, status: 'PAID', payments: [] };
      this.duesAccounts.set(teamNumber, acc);
    }
    return acc;
  }

  private updateDuesStatus(acc: ChampsDuesAccount): void {
    acc.balanceOwed = Math.round((acc.expectedTotal - acc.collectedTotal) * 100) / 100;
    acc.status = acc.balanceOwed > 0 ? 'OWING' : acc.balanceOwed < 0 ? 'PREPAID' : 'PAID';
  }

  // --- STATE SNAPSHOT SERIALIZATION & REWIND ---

  protected override serializeCustomState(): Record<string, unknown> {
    return {
      matches: Array.from(this.matches.entries()).map(([k, v]) => [k, { ...v, rackScores: v.rackScores.map((r) => ({ ...r, feats: { ...r.feats } })), roundTotals: v.roundTotals.map((r) => ({ ...r })) }]),
      duesAccounts: Array.from(this.duesAccounts.entries()).map(([k, v]) => [k, { ...v, payments: v.payments.map((p) => ({ ...p })) }]),
    };
  }

  protected override deserializeCustomState(customState: Record<string, unknown>): void {
    this.matches.clear();
    const rawMatches = customState.matches as Array<[string, ChampsMatchState]> | undefined;
    if (rawMatches) {
      for (const [k, v] of rawMatches) {
        this.matches.set(k, { ...v, rackScores: v.rackScores.map((r) => ({ ...r, feats: { ...r.feats } })), roundTotals: v.roundTotals.map((r) => ({ ...r })) });
      }
    }
    this.duesAccounts.clear();
    const rawDues = customState.duesAccounts as Array<[number, ChampsDuesAccount]> | undefined;
    if (rawDues) {
      for (const [k, v] of rawDues) {
        this.duesAccounts.set(k, { ...v, payments: v.payments.map((p) => ({ ...p })) });
      }
    }
  }
}

// Auto-register Champ's 8-Ball format in universal registry
registerLeagueAdapter('champs_8ball', (cfg) => new ChampsLeagueAdapter(cfg.leagueId, cfg as Partial<ChampsMatchConfig>));
