/**
 * @file index.ts
 * @description Public API barrel export for the TableRun Swarm League & Format Adapters.
 * Re-exports universal contracts, BaseLeagueAdapter, registry & factory methods,
 * BracketAdapter, ChampsLeagueAdapter, RotationPoolAdapter, ScotchDoublesAdapter, and CalcuttaAdapter.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

// Core Contracts Re-export
export type {
  SimulationLeagueFormat,
  LeagueConfig,
  RackAchievements,
  RackResult,
  LeagueStateSnapshot,
  SimulationLeagueAdapter,
  CalcuttaPurse,
} from '../core/types';

import { registerLeagueAdapter } from './leagueAdapter';
import { BracketAdapter, type BracketAdapterConfig } from './bracketAdapter';
import {
  ChampsLeagueAdapter,
  type ChampsPlayerConfig,
  type ChampsTeamConfig,
  type ChampsMatchConfig,
  type ChampsRackScore,
  type ChampsRoundTotal,
  type ChampsMatchState,
  type ChampsDuesAccount,
} from './champsLeagueAdapter';
import {
  RotationPoolAdapter,
  createRotationPoolAdapter,
  ROTATION_POOL_CONSTANTS,
  type RotationDiscipline,
  type PushOutStatus,
  type RotationPoolConfig,
  type PushOutState,
  type RotationRackState,
  type RotationMatchSnapshot,
} from './rotationPoolAdapter';
import {
  ScotchDoublesAdapter,
  createScotchDoublesAdapter,
  SCOTCH_DOUBLES_CONSTANTS,
  type ScotchTeamConfig,
  type ScotchDoublesConfig,
  type ScotchTeamState,
  type ScotchMatchSnapshot,
} from './scotchDoublesAdapter';
import {
  CalcuttaAdapter,
  type CalcuttaLotConfig,
  type CalcuttaAdapterConfig,
  type CalcuttaLotState,
  type CalcuttaPayoutTier,
  type CalcuttaSummary,
} from './calcuttaAdapter';

// Universal League Adapter Registry & Base Contract
export {
  BaseLeagueAdapter,
  createLeagueAdapter,
  registerLeagueAdapter,
  registerLeagueAdapterFactory,
  unregisterLeagueAdapter,
  hasLeagueAdapter,
  getRegisteredLeagueFormats,
  clearLeagueAdapterRegistry,
  normalizeLeagueFormat,
} from './leagueAdapter';
export type {
  LeagueFormat,
  LeagueAdapterFactory,
  LeagueMatchResult,
  LeagueStanding,
} from './leagueAdapter';

// Format Adapters
export {
  BracketAdapter,
  ChampsLeagueAdapter,
  RotationPoolAdapter,
  createRotationPoolAdapter,
  ROTATION_POOL_CONSTANTS,
  ScotchDoublesAdapter,
  createScotchDoublesAdapter,
  SCOTCH_DOUBLES_CONSTANTS,
  CalcuttaAdapter,
};

export type {
  BracketAdapterConfig,
  ChampsPlayerConfig,
  ChampsTeamConfig,
  ChampsMatchConfig,
  ChampsRackScore,
  ChampsRoundTotal,
  ChampsMatchState,
  ChampsDuesAccount,
  RotationDiscipline,
  PushOutStatus,
  RotationPoolConfig,
  PushOutState,
  RotationRackState,
  RotationMatchSnapshot,
  ScotchTeamConfig,
  ScotchDoublesConfig,
  ScotchTeamState,
  ScotchMatchSnapshot,
  CalcuttaLotConfig,
  CalcuttaAdapterConfig,
  CalcuttaLotState,
  CalcuttaPayoutTier,
  CalcuttaSummary,
};

/**
 * Re-registers all 7 canonical format adapters in the universal registry.
 * Useful if clearLeagueAdapterRegistry() has been called.
 */
export function registerAllCanonicalAdapters(): void {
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
  registerLeagueAdapter('champs_8ball', (cfg) => new ChampsLeagueAdapter(cfg.leagueId, cfg as Partial<ChampsMatchConfig>));
  registerLeagueAdapter('rotation_9ball', (cfg) => new RotationPoolAdapter({ ...cfg, discipline: '9-BALL' }));
  registerLeagueAdapter('rotation_10ball', (cfg) => new RotationPoolAdapter({ ...cfg, discipline: '10-BALL' }));
  registerLeagueAdapter('scotch_doubles', (cfg) => new ScotchDoublesAdapter(cfg));
  registerLeagueAdapter('calcutta', (cfg) => new CalcuttaAdapter(cfg.leagueId, cfg as Partial<CalcuttaAdapterConfig>));
}
