/**
 * @file index.ts
 * @description Public API barrel export for the TableRun Swarm Environment Subsystem.
 * Exposes physical billiard table entities, multi-venue fleet management, dynamic
 * venue router, acoustic and wear degradation physics, and high-level factory constructors.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (strictly <500 lines, target <400 lines)
 * - Pure Engine Architecture (Zero DOM/Vue math, 100% headless TypeScript)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit types, strict no-any)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

// Re-export core contracts
export type {
  TableSize,
  TablePhysicalSize,
  TableState,
  TableStatus,
  TableOperationalStatus,
  TableStateSnapshot,
  TableEntity,
  VenueStateSnapshot,
  VenueEnvironment,
  Fixture,
  TableAssignment,
  VenueRouter,
} from '../core/types';

// Subsystem 1: Physical Table Entity & Dimensions
export {
  TableEntityImpl,
  SwarmTableEntity,
  createTableEntity,
  TABLE_DIMENSIONS,
  FRESH_CLOTH_WEAR,
  MIN_CLOTH_WEAR,
  DEFAULT_WEAR_PER_RACK,
  DEFAULT_MAINTENANCE_THRESHOLD,
  PRISTINE_CLOTH_SPEED,
  WORN_CLOTH_SPEED,
  TableError,
  IllegalTableStateTransitionError,
} from './tableEntity';
export type {
  TableEntityConfig,
  TableDimensions,
  ClothCondition,
} from './tableEntity';

// Subsystem 2: Venue Fleet Environment & Room Acoustics
export {
  VenueEnvironmentImpl,
  SwarmVenueEnvironment,
  createVenueEnvironment,
  DEFAULT_BASE_NOISE_DB,
  DEFAULT_PEAK_NOISE_DB,
  MAX_ACOUSTIC_CEILING_DB,
  DEFAULT_CAPACITY_PER_TABLE,
  DEFAULT_NOISE_DECAY_RATE,
  DEFAULT_NOISE_REPORT_DELTA_DB,
} from './venueEnvironment';
export type {
  VenueEnvironmentConfig,
} from './venueEnvironment';

// Subsystem 3: Venue Router, Table Packing & Emergency Relocation
export {
  VenueRouterImpl,
  SwarmVenueRouter,
  createVenueRouter,
  isByeFixture,
  assignTableToFixture,
  calculateTravelDistance,
  invertScheduleHalf,
  relocateMatch,
} from './venueRouter';
export type {
  VenueRouterConfig,
  RelocationRequest,
  RelocationResult,
  VenueDistanceMap,
} from './venueRouter';
