/**
 * @file index.ts
 * @description Core Discrete-Event Simulation (DES) Engine Barrel Exports for TableRun.
 *
 * Exposes:
 * - Deterministic 32-bit Mulberry32 PRNG & MurmurHash3 stream forking
 * - Min-heap priority event queue with monotonic FIFO tie-breaker
 * - Swarm Simulation Context world state aggregate
 * - Centralized Simulation Entity Registry & state snapshotting
 * - Core domain types, events, metrics, and entity contracts
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

export * from './types';
export * from './prng';
export * from './eventQueue';
export * from './simulationRegistry';
export * from './simulationContext';
export * from './snapshotCodec';
export * from './snapshotTimeline';
