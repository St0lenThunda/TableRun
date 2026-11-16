/**
 * @file prng.test.ts
 * @description Comprehensive Unit Test Suite for Mulberry32 PRNG and Hierarchical Stream Forking.
 * Verifies determinism, Chi-squared distribution uniformity, state serialization,
 * and complete parent/child cross-stream isolation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { createPRNG, hashStreamId } from '../prng';

describe('Mulberry32 PRNG — Core Determinism & Seeding', () => {
  it('produces bit-exact identical sequences from identical numeric seeds', () => {
    const rngA = createPRNG(4242);
    const rngB = createPRNG(4242);

    const seqA = Array.from({ length: 20 }, () => rngA.next());
    const seqB = Array.from({ length: 20 }, () => rngB.next());

    expect(seqA).toEqual(seqB);
  });

  it('produces bit-exact identical sequences from identical string seeds', () => {
    const rngA = createPRNG('friday-9ball-tournament');
    const rngB = createPRNG('friday-9ball-tournament');

    const seqA = Array.from({ length: 20 }, () => rngA.next());
    const seqB = Array.from({ length: 20 }, () => rngB.next());

    expect(seqA).toEqual(seqB);
  });

  it('produces distinct sequences from different seeds', () => {
    const rngA = createPRNG(100);
    const rngB = createPRNG(101);

    const seqA = Array.from({ length: 10 }, () => rngA.next());
    const seqB = Array.from({ length: 10 }, () => rngB.next());

    expect(seqA).not.toEqual(seqB);
  });

  it('handles seed 0 and negative seeds safely', () => {
    const rngZero = createPRNG(0);
    const val0 = rngZero.next();
    expect(val0).toBeGreaterThanOrEqual(0);
    expect(val0).toBeLessThan(1);

    const rngNeg = createPRNG(-42);
    const valNeg = rngNeg.next();
    expect(valNeg).toBeGreaterThanOrEqual(0);
    expect(valNeg).toBeLessThan(1);
  });
});

describe('Mulberry32 PRNG — Range Bounds & Distributions', () => {
  it('strictly adheres to [0, 1) interval for next()', () => {
    const rng = createPRNG(777);
    for (let i = 0; i < 5000; i++) {
      const val = rng.next();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('generates integers in [min, max] inclusive for nextInt()', () => {
    const rng = createPRNG(888);
    for (let i = 0; i < 1000; i++) {
      const val = rng.nextInt(1, 10);
      expect(Number.isInteger(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(1);
      expect(val).toBeLessThanOrEqual(10);
    }
  });

  it('handles negative bounds and min === max in nextInt()', () => {
    const rng = createPRNG(999);
    expect(rng.nextInt(5, 5)).toBe(5);

    for (let i = 0; i < 100; i++) {
      const negVal = rng.nextInt(-10, -5);
      expect(negVal).toBeGreaterThanOrEqual(-10);
      expect(negVal).toBeLessThanOrEqual(-5);
    }
  });

  it('throws RangeError when min > max in nextInt() or nextFloat()', () => {
    const rng = createPRNG(123);
    expect(() => rng.nextInt(10, 5)).toThrow(RangeError);
    expect(() => rng.nextFloat(10.5, 5.2)).toThrow(RangeError);
  });

  it('generates floats in [min, max) for nextFloat()', () => {
    const rng = createPRNG(555);
    expect(rng.nextFloat(3.5, 3.5)).toBe(3.5);

    for (let i = 0; i < 1000; i++) {
      const f = rng.nextFloat(2.5, 7.5);
      expect(f).toBeGreaterThanOrEqual(2.5);
      expect(f).toBeLessThan(7.5);
    }
  });

  it('passes Chi-squared uniformity test for 6-sided dice rolls (df=5)', () => {
    const rng = createPRNG(1337);
    const N = 60000;
    const counts = [0, 0, 0, 0, 0, 0];

    for (let i = 0; i < N; i++) {
      const roll = rng.nextInt(1, 6);
      counts[roll - 1]++;
    }

    const expected = N / 6;
    const chiSquared = counts.reduce(
      (acc, c) => acc + Math.pow(c - expected, 2) / expected,
      0
    );

    // Critical value for df=5 at alpha=0.01 is 15.09
    expect(chiSquared).toBeLessThan(15.09);
  });

  it('respects probability in nextBoolean()', () => {
    const rng = createPRNG(42);
    expect(rng.nextBoolean(0)).toBe(false);
    expect(rng.nextBoolean(1)).toBe(true);

    let trues = 0;
    const N = 10000;
    for (let i = 0; i < N; i++) {
      if (rng.nextBoolean(0.7)) trues++;
    }
    // Expect ~70% true (allow 66% - 74%)
    expect(trues / N).toBeGreaterThan(0.66);
    expect(trues / N).toBeLessThan(0.74);
  });

  it('generates normally distributed samples via nextGaussian()', () => {
    const rng = createPRNG(2026);
    const N = 10000;
    const targetMean = 500;
    const targetStdDev = 50;

    const samples: number[] = [];
    for (let i = 0; i < N; i++) {
      samples.push(rng.nextGaussian(targetMean, targetStdDev));
    }

    const mean = samples.reduce((a, b) => a + b, 0) / N;
    const variance = samples.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / N;
    const stdDev = Math.sqrt(variance);

    expect(Math.abs(mean - targetMean)).toBeLessThan(3.0);
    expect(Math.abs(stdDev - targetStdDev)).toBeLessThan(3.0);
  });
});

describe('Mulberry32 PRNG — Array Operations', () => {
  it('picks random elements from array and throws on empty array', () => {
    const rng = createPRNG(111);
    const items = ['table-1', 'table-2', 'table-3'];
    for (let i = 0; i < 50; i++) {
      expect(items).toContain(rng.pick(items));
    }
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('shuffles array without mutating original', () => {
    const rng = createPRNG(222);
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = rng.shuffle(original);

    expect(shuffled).toHaveLength(original.length);
    expect(shuffled.slice().sort()).toEqual(original.slice().sort());
    // Original must remain untouched
    expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('handles empty and single-element array shuffles', () => {
    const rng = createPRNG(333);
    expect(rng.shuffle([])).toEqual([]);
    expect(rng.shuffle(['only'])).toEqual(['only']);
  });
});

describe('Mulberry32 PRNG — State Save & Restore (Time-Travel)', () => {
  it('restores exact subsequent sequence from saved state snapshot', () => {
    const rng = createPRNG(5050);

    for (let i = 0; i < 10; i++) rng.next();

    const checkpoint = rng.getState();

    const forwardSeq1 = Array.from({ length: 5 }, () => rng.next());

    rng.setState(checkpoint);

    const forwardSeq2 = Array.from({ length: 5 }, () => rng.next());

    expect(forwardSeq1).toEqual(forwardSeq2);
  });
});

describe('Mulberry32 PRNG — Hierarchical Stream Forking', () => {
  it('preserves parent state when fork() is called (Zero Parent Mutation)', () => {
    const rootA = createPRNG(100);
    const rootB = createPRNG(100);

    const child1 = rootA.fork('venue-1');
    const child2 = rootA.fork('venue-2');
    expect(child1).toBeDefined();
    expect(child2).toBeDefined();

    const seqA = Array.from({ length: 10 }, () => rootA.next());
    const seqB = Array.from({ length: 10 }, () => rootB.next());

    expect(seqA).toEqual(seqB);
  });

  it('guarantees complete cross-stream isolation between child streams', () => {
    const rootA = createPRNG(900);
    const vA = rootA.fork('venue-west');
    vA.fork('table-1');
    const t2A = vA.fork('table-2');

    const rootB = createPRNG(900);
    const vB = rootB.fork('venue-west');
    const t1B = vB.fork('table-1');
    const t2B = vB.fork('table-2');

    // Advance t1B by 1000 steps in runner B
    for (let i = 0; i < 1000; i++) t1B.next();

    // Table 2 in both runners must produce bit-exact identical sequences
    const t2_seqA = Array.from({ length: 20 }, () => t2A.next());
    const t2_seqB = Array.from({ length: 20 }, () => t2B.next());

    expect(t2_seqA).toEqual(t2_seqB);
  });

  it('builds correct hierarchical stream path', () => {
    const root = createPRNG(1, 'sim-root');
    const venue = root.fork('venue-main');
    const table = venue.fork('table-8');
    const agent = table.fork('player-charlie');

    expect(root.path).toBe('sim-root');
    expect(venue.path).toBe('sim-root/venue-main');
    expect(table.path).toBe('sim-root/venue-main/table-8');
    expect(agent.path).toBe('sim-root/venue-main/table-8/player-charlie');
  });

  it('throws TypeError on empty or non-string streamId in fork()', () => {
    const root = createPRNG(1);
    expect(() => root.fork('')).toThrow(TypeError);
    // @ts-expect-error Testing runtime check
    expect(() => root.fork(null)).toThrow(TypeError);
    // @ts-expect-error Testing runtime check
    expect(() => root.fork(123)).toThrow(TypeError);
  });

  it('hashes stream IDs with good dispersion', () => {
    const h1 = hashStreamId('table-1', 42);
    const h2 = hashStreamId('table-2', 42);
    expect(h1).not.toBe(h2);
    expect(h1).toBeGreaterThanOrEqual(0);
    expect(h2).toBeGreaterThanOrEqual(0);
  });
});
