/**
 * @file index.ts
 * @description Public API barrel export for TableRun Swarm Simulation Runners.
 *
 * Exposes:
 * - MonteCarloRunner: High-throughput batch sweeps with deterministic stream forking
 * - StepRunner: Interactive event-by-event debugger with breakpoints & snapshot rewinding
 * - RealtimeRunner: Wall-clock synchronized loop with variable speed scaling
 * - Statistical distribution math & factory helpers
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

export * from './types';
export * from './monteCarloMetrics';
export { MonteCarloRunner } from './monteCarloRunner';
export { StepRunner } from './stepRunner';
export { RealtimeRunner } from './realtimeRunner';

import { MonteCarloRunner } from './monteCarloRunner';
import { StepRunner } from './stepRunner';
import { RealtimeRunner } from './realtimeRunner';
import type { StepRunnerConfig, RealtimeRunnerConfig } from './types';

/**
 * Creates a new MonteCarloRunner instance.
 *
 * @param defaultSeed - Default master seed for batch execution (default: 42)
 * @returns Instantiated MonteCarloRunner
 */
export function createMonteCarloRunner(defaultSeed?: number): MonteCarloRunner {
  return new MonteCarloRunner(defaultSeed);
}

/**
 * Creates a new StepRunner debugger instance bound to the given context.
 *
 * @param config - Step runner configuration options
 * @returns Instantiated StepRunner
 */
export function createStepRunner(config: StepRunnerConfig): StepRunner {
  return new StepRunner(config);
}

/**
 * Creates a new RealtimeRunner visualizer instance bound to the given context.
 *
 * @param config - Realtime runner configuration options
 * @returns Instantiated RealtimeRunner
 */
export function createRealtimeRunner(config: RealtimeRunnerConfig): RealtimeRunner {
  return new RealtimeRunner(config);
}
