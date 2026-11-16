/**
 * @file contracts/prng.ts
 * @description PRNG & determinism — split out of the original types.ts to honor the 500-line modularity rule.
 * Re-exported through `../types` so existing imports keep working.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

/* ==========================================================================
   1. PRNG & DETERMINISM TYPES
   ========================================================================== */

/**
 * State snapshot of a deterministic PRNG instance.
 * Allows serialization and bit-exact reconstruction of random streams for time-travel.
 */
export interface PRNGSnapshot {
  /** 32-bit internal state unsigned integer. */
  readonly state: number;
  /** Hierarchical stream identifier (e.g. "root/venue-1/table-3"). */
  readonly streamId: string;
}

/**
 * Deterministic pseudo-random number generator interface supporting
 * 32-bit state save/restore, Box-Muller Gaussian sampling, and hierarchical stream forking.
 */
export interface PRNG {
  /** Local stream identifier (e.g. 'root', 'venue-1', 'table-3'). */
  readonly streamId?: string;
  /** Full hierarchical slash-delimited path from root (e.g. 'root/venue-1/table-3'). */
  readonly path?: string;

  /**
   * Generates a pseudo-random floating-point number in the half-open interval [0, 1).
   * @returns Uniform float where 0 <= x < 1
   */
  next(): number;

  /**
   * Generates a pseudo-random integer in the closed interval [min, max] (both inclusive).
   * @param min - Minimum integer bound
   * @param max - Maximum integer bound (must be >= min)
   * @returns Uniform integer where min <= x <= max
   */
  nextInt(min: number, max: number): number;

  /**
   * Generates a pseudo-random float in the half-open interval [min, max).
   * @param min - Minimum float bound
   * @param max - Maximum float bound (must be >= min)
   * @returns Uniform float where min <= x < max
   */
  nextFloat(min: number, max: number): number;

  /**
   * Generates a boolean with given probability of returning true.
   * Useful for FargoRate pot probability decisions and coin tosses.
   * @param probability - Probability of returning true (0.0 to 1.0, default 0.5)
   * @returns Boolean result
   */
  nextBoolean(probability?: number): boolean;

  /**
   * Generates a normally distributed (Gaussian) float using Box-Muller transform.
   * Useful for modeling player shot speed variance and rating drift.
   * @param mean - Center mean (default 0)
   * @param stdDev - Standard deviation (default 1)
   * @returns Normally distributed float
   */
  nextGaussian(mean?: number, stdDev?: number): number;

  /**
   * Randomly selects a single element from an array.
   * @param items - Non-empty array of items
   * @returns Randomly chosen item
   */
  pick<T>(items: readonly T[]): T;

  /**
   * Returns a new array with elements randomly shuffled using Fisher-Yates algorithm.
   * Does not mutate the source array.
   * @param items - Source array to shuffle
   * @returns New shuffled array
   */
  shuffle<T>(items: readonly T[]): T[];

  /**
   * Forks an independent child PRNG stream derived deterministically from parent state.
   * Invariant: calling fork() does NOT mutate or advance parent state.
   * @param streamId - Identifier for the child stream branch
   * @returns Independent child PRNG instance
   */
  fork(streamId: string): PRNG;

  /**
   * Retrieves current 32-bit internal state integer for snapshotting.
   * @returns 32-bit unsigned integer state
   */
  getState(): number;

  /**
   * Restores 32-bit internal state integer from a previous snapshot.
   * @param state - 32-bit unsigned integer state
   */
  setState(state: number): void;
}
