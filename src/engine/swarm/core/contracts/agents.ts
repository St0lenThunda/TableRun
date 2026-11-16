/**
 * @file contracts/agents.ts
 * @description Agent roles & state-machine contracts — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SimulationEvent } from './events';
import type { SimulationContext } from './context';

/* ==========================================================================
   3. AGENT ROLES & STATE MACHINE CONTRACTS
   ========================================================================== */

/** Role archetypes participating in the swarm simulation. */
export type AgentRole =
  | 'PLAYER'
  | 'CAPTAIN'
  | 'DIRECTOR'
  | 'VENUE_OPERATOR'
  | 'SPECTATOR'
  | 'REFEREE';

/** Lifecycle status of an autonomous simulation agent. */
export type AgentStatus =
  | 'IDLE'
  | 'ACTIVE'
  | 'WAITING'
  | 'SUSPENDED'
  | 'FATIGUED'
  | 'TERMINATED';

/** Serializable snapshot of an agent's internal state. */
export interface AgentStateSnapshot {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  readonly status?: string | AgentStatus;
  readonly currentState?: string;
  readonly stamina?: number;
  readonly tilt?: number;
  readonly activeMatchId?: string | null;
  readonly activeTableId?: string | null;
  readonly activeVenueId?: string | null;
  readonly attributes: Record<string, unknown>;
  readonly data?: Record<string, unknown>;
}

/** Player agent psychological and skill attributes. */
export interface PlayerAttributes {
  [key: string]: unknown;
  /** Global FargoRate rating (200 - 850). */
  fargoRate: number;
  /** APA league skill level (2 - 7). */
  apaLevel: number;
  /** Average shot decision speed in seconds (15 - 45s). */
  shotSpeedSec: number;
  /** Current stamina level [0.0 - 1.0]. */
  stamina: number;
  /** Current psychological tilt level [0.0 - 1.0]. */
  tilt: number;
}

/** Contract implemented by all autonomous agents in the swarm. */
export interface BaseAgent {
  readonly id: string;
  readonly role: AgentRole;
  readonly name: string;
  /** Processes a discrete event and produces subsequent scheduled events. */
  handleEvent(event: SimulationEvent, context: SimulationContext): SimulationEvent[];
  /** Captures current state snapshot for serialization and time-travel. */
  getStateSnapshot(): AgentStateSnapshot;
  /** Restores state from snapshot. */
  restoreStateSnapshot?(snapshot: AgentStateSnapshot): void;
}
