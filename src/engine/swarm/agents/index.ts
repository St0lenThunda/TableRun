/**
 * @file index.ts
 * @description Public Barrel Export for the TableRun Autonomous Agent Swarm Subsystem.
 * Exposes all agent archetypes, state machines, domain configurations, factories,
 * and runtime type guards under TableRun Pure Engine Architecture standards.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (clean barrel <200 lines)
 * - Pure Engine Architecture (Zero Component Math, pure TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit typing)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

// --- Base Agent ---
export { BaseAgent, VALID_STATUS_TRANSITIONS } from './baseAgent';
export type { AgentEventHandler } from './baseAgent';

// --- Player Physics & Math ---
export {
  calculateFargoPotProbability,
  calculateContinuousStaminaDecay,
  calculateDiscreteStaminaDecay,
  calculateTiltUpdate,
  calculateShotDuration,
  fargoToApa,
  apaToFargoDefault,
  PLAYER_PHYSICS_CONSTANTS,
} from './playerMath';
export type { ShotPhysicsParameters } from './playerMath';

// --- Player Agent ---
export { PlayerAgent, DEFAULT_PLAYER_ATTRIBUTES } from './playerAgent';
export type { PlayerAgentConfig } from './playerAgent';

// --- Captain Agent ---
export {
  CaptainAgent,
  fnv1aHex,
  generateCaptainSignatureToken,
  calculateMatchupWinProb,
  optimizeLineup,
} from './captainAgent';
export type {
  CaptainAgentConfig,
  CaptainRosterPlayer,
  TacticalSubProposal,
  GuardHandoverProposal,
} from './captainAgent';

// --- Director Agent ---
export {
  DirectorAgent,
  generatePowerOfTwoPairings,
} from './directorAgent';
export type {
  DirectorAgentConfig,
  ActiveShotClock,
  DisputeRecord,
  DisputeCategory,
  SeedingMethod,
} from './directorAgent';

// --- Venue Operator Agent ---
export {
  VenueOperatorAgent,
  DEFAULT_WEAR_PER_RACK,
  DEFAULT_WEAR_THRESHOLD,
  MIN_CLOTH_WEAR,
  FRESH_CLOTH_WEAR,
  DEFAULT_REFELT_DURATION_MS,
  DEFAULT_BASE_NOISE_DB,
  DEFAULT_PEAK_NOISE_DB,
  MAX_ACOUSTIC_CEILING_DB,
  DEFAULT_MAX_CAPACITY,
  DEFAULT_NOISE_DECAY_RATE,
  DEFAULT_NOISE_REPORT_DELTA_DB,
} from './venueOperatorAgent';
export type {
  VenueOperatorAgentConfig,
  TableMaintenanceRecord,
} from './venueOperatorAgent';

// --- Spectator Agent ---
export {
  SpectatorAgent,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_FIELD_AVERAGE_FARGO,
  DEFAULT_ESTIMATED_PURSE,
  DEFAULT_CHEER_PROBABILITY,
} from './spectatorAgent';
export type {
  SpectatorAgentConfig,
  PurchasedLotRecord,
} from './spectatorAgent';

// --- Core Re-exports for Convenience ---
export type {
  AgentRole,
  AgentStatus,
  AgentStateSnapshot,
  PlayerAttributes,
} from '../core/types';

// --- Factory Functions ---
import { PlayerAgent, type PlayerAgentConfig } from './playerAgent';
import { CaptainAgent, type CaptainAgentConfig } from './captainAgent';
import { DirectorAgent, type DirectorAgentConfig } from './directorAgent';
import { VenueOperatorAgent, type VenueOperatorAgentConfig } from './venueOperatorAgent';
import { SpectatorAgent, type SpectatorAgentConfig } from './spectatorAgent';
import type { BaseAgent as IBaseAgent, PlayerAttributes } from '../core/types';

/**
 * Creates an autonomous PlayerAgent.
 *
 * @param configOrId - Config object or string ID
 * @param nameOrAttrs - Name string or partial attributes
 * @param initialAttrs - Optional initial attributes
 * @returns Instantiated PlayerAgent
 */
export function createPlayerAgent(
  configOrId: PlayerAgentConfig | string,
  nameOrAttrs?: string | Partial<PlayerAttributes>,
  initialAttrs?: Partial<PlayerAttributes>
): PlayerAgent {
  return new PlayerAgent(configOrId, nameOrAttrs, initialAttrs);
}

/**
 * Creates an autonomous CaptainAgent.
 *
 * @param config - Captain configuration options
 * @returns Instantiated CaptainAgent
 */
export function createCaptainAgent(config: CaptainAgentConfig): CaptainAgent {
  return new CaptainAgent(config);
}

/**
 * Creates an autonomous DirectorAgent.
 *
 * @param config - Director configuration options
 * @returns Instantiated DirectorAgent
 */
export function createDirectorAgent(config: DirectorAgentConfig): DirectorAgent {
  return new DirectorAgent(config);
}

/**
 * Creates an autonomous VenueOperatorAgent.
 *
 * @param config - Venue Operator configuration options
 * @returns Instantiated VenueOperatorAgent
 */
export function createVenueOperatorAgent(config: VenueOperatorAgentConfig): VenueOperatorAgent {
  return new VenueOperatorAgent(config);
}

/**
 * Creates an autonomous SpectatorAgent.
 *
 * @param config - Spectator configuration options
 * @returns Instantiated SpectatorAgent
 */
export function createSpectatorAgent(config: SpectatorAgentConfig): SpectatorAgent {
  return new SpectatorAgent(config);
}

// --- Runtime Type Guards ---

/** Checks whether an unknown object is an instance or contract of PlayerAgent. */
export function isPlayerAgent(agent: unknown): agent is PlayerAgent {
  return (
    agent instanceof PlayerAgent ||
    (typeof agent === 'object' && agent !== null && (agent as IBaseAgent).role === 'PLAYER')
  );
}

/** Checks whether an unknown object is an instance or contract of CaptainAgent. */
export function isCaptainAgent(agent: unknown): agent is CaptainAgent {
  return (
    agent instanceof CaptainAgent ||
    (typeof agent === 'object' && agent !== null && (agent as IBaseAgent).role === 'CAPTAIN')
  );
}

/** Checks whether an unknown object is an instance or contract of DirectorAgent. */
export function isDirectorAgent(agent: unknown): agent is DirectorAgent {
  return (
    agent instanceof DirectorAgent ||
    (typeof agent === 'object' && agent !== null && (agent as IBaseAgent).role === 'DIRECTOR')
  );
}

/** Checks whether an unknown object is an instance or contract of VenueOperatorAgent. */
export function isVenueOperatorAgent(agent: unknown): agent is VenueOperatorAgent {
  return (
    agent instanceof VenueOperatorAgent ||
    (typeof agent === 'object' && agent !== null && (agent as IBaseAgent).role === 'VENUE_OPERATOR')
  );
}

/** Checks whether an unknown object is an instance or contract of SpectatorAgent. */
export function isSpectatorAgent(agent: unknown): agent is SpectatorAgent {
  return (
    agent instanceof SpectatorAgent ||
    (typeof agent === 'object' && agent !== null && (agent as IBaseAgent).role === 'SPECTATOR')
  );
}
