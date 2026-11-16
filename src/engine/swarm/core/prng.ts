/**
 * @file prng.ts
 * @description Pure TypeScript Deterministic Pseudo-Random Number Generator (PRNG) with
 * Hierarchical Stream Forking for TableRun Autonomous Role-Based Swarm Simulation.
 *
 * Implements a 32-bit Mulberry32 PRNG paired with MurmurHash3-based stream derivation.
 * Guarantees:
 * 1. Bit-exact replay across identical seeds.
 * 2. Complete stream isolation: child branches never mutate or advance parent streams.
 * 3. Fast O(1) state snapshotting and restoration for discrete-event simulation time travel.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { PRNG } from './types';

/**
 * Hashes a string identifier with a 32-bit seed using MurmurHash3 (32-bit x86).
 * Provides avalanche-grade bit dispersion to ensure child streams have uncorrelated
 * seeds even if child stream names differ by only a single character (e.g. 'table-1' vs 'table-2').
 *
 * @param key - String to hash
 * @param seed - 32-bit unsigned integer seed
 * @returns 32-bit unsigned integer hash
 */
export function hashStreamId(key: string, seed: number = 0): number {
  let h = seed >>> 0;
  const c1 = 0xcc9e2d51;
  const c2 = 0x1b873593;
  const len = key.length;

  for (let i = 0; i < len; i++) {
    let k = key.charCodeAt(i);
    k = Math.imul(k, c1);
    k = (k << 15) | (k >>> 17);
    k = Math.imul(k, c2);

    h ^= k;
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) >>> 0;
  }

  h ^= len;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Mulberry32 32-bit Pseudo-Random Number Generator.
 *
 * Mulberry32 produces high-quality, uniformly distributed 32-bit numbers with a period
 * of 2^32 (~4.29 billion). It operates entirely in 32-bit integer arithmetic via Math.imul,
 * ensuring zero floating-point precision loss.
 */
export class Mulberry32PRNG implements PRNG {
  public readonly streamId: string;
  public readonly path: string;
  private state: number;

  /**
   * Initializes a new Mulberry32 PRNG stream.
   *
   * @param seed - Initial seed (number or string). If string, hashed via hashStreamId.
   * @param streamId - Local stream name (defaults to 'root')
   * @param path - Hierarchical stream path (defaults to streamId)
   */
  constructor(
    seed: number | string = 0,
    streamId: string = 'root',
    path?: string
  ) {
    this.streamId = streamId;
    this.path = path ?? streamId;
    if (typeof seed === 'string') {
      this.state = hashStreamId(seed, 0);
    } else {
      this.state = (Math.floor(seed) >>> 0);
    }
  }

  /**
   * Generates a pseudo-random floating-point number in [0, 1).
   *
   * @returns Uniform float where 0 <= x < 1
   */
  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Generates an integer in the closed range [min, max] (both inclusive).
   *
   * @param min - Inclusive lower bound
   * @param max - Inclusive upper bound
   * @returns Uniform integer where min <= x <= max
   * @throws {RangeError} If min > max
   */
  public nextInt(min: number, max: number): number {
    const low = Math.floor(min);
    const high = Math.floor(max);
    if (low > high) {
      throw new RangeError(`min (${min}) cannot be greater than max (${max})`);
    }
    if (low === high) {
      return low;
    }
    return low + Math.floor(this.next() * (high - low + 1));
  }

  /**
   * Generates a float in the half-open range [min, max).
   *
   * @param min - Inclusive lower bound
   * @param max - Exclusive upper bound
   * @returns Uniform float where min <= x < max
   * @throws {RangeError} If min > max
   */
  public nextFloat(min: number, max: number): number {
    if (min > max) {
      throw new RangeError(`min (${min}) cannot be greater than max (${max})`);
    }
    if (min === max) {
      return min;
    }
    return min + this.next() * (max - min);
  }

  /**
   * Generates a boolean based on the given probability of returning true.
   *
   * @param probability - Probability of true (0.0 to 1.0, default: 0.5)
   * @returns Boolean result
   */
  public nextBoolean(probability: number = 0.5): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  /**
   * Generates a normally distributed float via Box-Muller transform.
   *
   * @param mean - Center mean (default: 0)
   * @param stdDev - Standard deviation (default: 1)
   * @returns Normally distributed float
   */
  public nextGaussian(mean: number = 0, stdDev: number = 1): number {
    const u1 = Math.max(1e-15, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  /**
   * Randomly selects an element from an array.
   *
   * @param items - Array of items to pick from
   * @returns Randomly selected item
   * @throws {RangeError} If items array is empty
   */
  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from empty array');
    }
    const index = Math.floor(this.next() * items.length);
    return items[index]!;
  }

  /**
   * Returns a new array with elements shuffled via Fisher-Yates algorithm.
   * Does NOT mutate the input array.
   *
   * @param items - Source array to shuffle
   * @returns New shuffled array
   */
  public shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const temp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = temp;
    }
    return copy;
  }

  /**
   * Forks an independent child stream without mutating parent state.
   *
   * @param childStreamId - Identifier for the child stream branch
   * @returns New independent PRNG instance
   * @throws {TypeError} If childStreamId is not a non-empty string
   */
  public fork(childStreamId: string): PRNG {
    if (!childStreamId || typeof childStreamId !== 'string') {
      throw new TypeError(`childStreamId must be a non-empty string, received: ${String(childStreamId)}`);
    }
    const childSeed = hashStreamId(childStreamId, this.state);
    const childPath = `${this.path}/${childStreamId}`;
    return new Mulberry32PRNG(childSeed, childStreamId, childPath);
  }

  /**
   * Gets current 32-bit state unsigned integer for serialization.
   *
   * @returns 32-bit unsigned integer
   */
  public getState(): number {
    return this.state >>> 0;
  }

  /**
   * Restores 32-bit state unsigned integer from snapshot.
   *
   * @param state - 32-bit unsigned integer state
   */
  public setState(state: number): void {
    this.state = (Math.floor(state) >>> 0);
  }
}

/**
 * Factory function creating a new PRNG stream.
 *
 * @param seed - Numeric or string seed (default: 0)
 * @param streamId - Local stream identifier (default: 'root')
 * @param path - Full hierarchical stream path (default: streamId)
 * @returns PRNG instance
 */
export function createPRNG(
  seed: number | string = 0,
  streamId: string = 'root',
  path?: string
): PRNG {
  return new Mulberry32PRNG(seed, streamId, path ?? streamId);
}

export default Mulberry32PRNG;
