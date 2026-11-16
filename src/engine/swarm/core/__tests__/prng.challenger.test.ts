/**
 * @file prng.challenger.test.ts
 * @description Empirical Adversarial Stress Harness for Mulberry32 PRNG and Stream Forking.
 *
 * Rigorously stress-tests:
 * 1. Bit-exact replayability across 100,000 rolls (numeric and string seeds).
 * 2. Parent stream non-interference (zero state mutation or advancement on fork()).
 * 3. Cross-stream sibling isolation (10,000+ roll independence).
 * 4. Chi-squared (χ²) goodness-of-fit uniformity tests:
 *    - 1d6 single die roll (df=5, N=120,000)
 *    - 2d6 multi-die triangular roll (df=10, N=360,000)
 *    - 3d6 multi-die multinomial roll (df=15, N=216,000)
 *    - 100-bin continuous [0, 1) uniform float distribution (df=99, N=100,000)
 *    - 100-bin discrete nextInt(0, 99) distribution (df=99, N=100,000)
 * 5. Time-travel state save/restore invariants under heavy burst cycling.
 * 6. Extreme seed boundary conditions, negative ranges, and type assertions.
 * 7. MurmurHash3 avalanche dispersion and zero-collision check across 10,000 streams.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import { createPRNG, hashStreamId } from '../prng';

/**
 * Computes the Chi-squared statistic for observed vs expected frequencies.
 */
function computeChiSquared(observed: number[], expected: number[]): number {
  if (observed.length !== expected.length) {
    throw new Error('Observed and expected arrays must have the same length');
  }
  let chi2 = 0;
  for (let i = 0; i < observed.length; i++) {
    const o = observed[i]!;
    const e = expected[i]!;
    if (e <= 0) throw new Error(`Expected count must be positive, got ${e}`);
    chi2 += ((o - e) * (o - e)) / e;
  }
  return chi2;
}

/**
 * Calculates Pearson correlation coefficient between two numeric series.
 */
function computePearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  if (n !== y.length || n === 0) return 0;
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i]! - meanX;
    const dy = y[i]! - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

/**
 * Calculates Hamming distance (number of differing bits) between two 32-bit unsigned integers.
 */
function hammingDistance32(a: number, b: number): number {
  let x = (a ^ b) >>> 0;
  let count = 0;
  while (x > 0) {
    count += x & 1;
    x = x >>> 1;
  }
  return count;
}

describe('M1 Challenger — Challenge 1: Bit-Exact Replayability Across 100,000 Rolls', () => {
  it('1.1: produces bit-exact identical outputs across 100,000 continuous next() rolls with numeric seed', () => {
    const seed = 987654321;
    const rngA = createPRNG(seed);
    const rngB = createPRNG(seed);

    let mismatches = 0;
    for (let i = 0; i < 100_000; i++) {
      const valA = rngA.next();
      const valB = rngB.next();
      if (!Object.is(valA, valB)) {
        mismatches++;
        break;
      }
    }

    expect(mismatches).toBe(0);
    expect(rngA.getState()).toBe(rngB.getState());

    // Advance 10,000 more rolls to confirm continued lock-step replay
    for (let i = 0; i < 10_000; i++) {
      expect(rngA.next()).toBe(rngB.next());
    }
  });

  it('1.2: produces bit-exact identical outputs across 100,000 continuous next() rolls with string seed', () => {
    const seed = 'bca-national-championship-las-vegas-2026';
    const rngA = createPRNG(seed);
    const rngB = createPRNG(seed);

    for (let i = 0; i < 100_000; i++) {
      const valA = rngA.next();
      const valB = rngB.next();
      if (valA !== valB) {
        throw new Error(`Divergence at roll ${i}: A=${valA}, B=${valB}`);
      }
    }

    expect(rngA.getState()).toBe(rngB.getState());
  });

  it('1.3: maintains bit-exact determinism across 50,000 mixed API calls (nextInt, nextFloat, nextBoolean, nextGaussian)', () => {
    const seed = 0xdeadbeef;
    const rngA = createPRNG(seed);
    const rngB = createPRNG(seed);

    for (let i = 0; i < 50_000; i++) {
      const mode = i % 5;
      if (mode === 0) {
        expect(rngA.next()).toBe(rngB.next());
      } else if (mode === 1) {
        expect(rngA.nextInt(-100, 100)).toBe(rngB.nextInt(-100, 100));
      } else if (mode === 2) {
        expect(rngA.nextFloat(12.5, 99.9)).toBe(rngB.nextFloat(12.5, 99.9));
      } else if (mode === 3) {
        expect(rngA.nextBoolean(0.65)).toBe(rngB.nextBoolean(0.65));
      } else {
        expect(rngA.nextGaussian(500, 45)).toBe(rngB.nextGaussian(500, 45));
      }
    }

    expect(rngA.getState()).toBe(rngB.getState());
  });

  it('1.4: maintains bit-exact determinism across 5,000 array shuffles and picks', () => {
    const seed = 777123;
    const rngA = createPRNG(seed);
    const rngB = createPRNG(seed);
    const baseArray = Array.from({ length: 16 }, (_, i) => `item_${i}`);

    for (let i = 0; i < 5_000; i++) {
      if (i % 2 === 0) {
        expect(rngA.pick(baseArray)).toBe(rngB.pick(baseArray));
      } else {
        expect(rngA.shuffle(baseArray)).toEqual(rngB.shuffle(baseArray));
      }
    }

    expect(rngA.getState()).toBe(rngB.getState());
  });
});

describe('M1 Challenger — Challenge 2: Parent Stream Non-Interference', () => {
  it('2.1: calling fork() does NOT mutate or advance parent state across 1,000 forking calls', () => {
    const parent = createPRNG(424242);
    const initialParentState = parent.getState();

    // Fork 1,000 distinct child streams
    for (let i = 0; i < 1_000; i++) {
      const child = parent.fork(`venue-fleet-${i}`);
      expect(child).toBeDefined();
      expect(parent.getState()).toBe(initialParentState);
    }

    expect(parent.getState()).toBe(initialParentState);
  });

  it('2.2: interleaving fork() calls does NOT alter parent roll sequence compared to an un-forked control', () => {
    const seed = 555666;
    const parentWithForks = createPRNG(seed);
    const controlParent = createPRNG(seed);

    // Run 50 cycles of (roll 100, fork child, roll 100)
    for (let cycle = 0; cycle < 50; cycle++) {
      for (let r = 0; r < 100; r++) {
        expect(parentWithForks.next()).toBe(controlParent.next());
      }

      // Fork multiple children from parentWithForks
      const childA = parentWithForks.fork(`cycle_${cycle}_branchA`);
      const childB = parentWithForks.fork(`cycle_${cycle}_branchB`);
      expect(childA).toBeDefined();
      expect(childB).toBeDefined();

      for (let r = 0; r < 100; r++) {
        expect(parentWithForks.next()).toBe(controlParent.next());
      }
    }

    expect(parentWithForks.getState()).toBe(controlParent.getState());
  });

  it('2.3: deep hierarchical forking (parent -> venue -> table -> match) preserves all ancestor states', () => {
    const root = createPRNG(1234);
    const rootInitialState = root.getState();

    const venue = root.fork('venue-north');
    expect(root.getState()).toBe(rootInitialState);
    const venueInitialState = venue.getState();

    const table = venue.fork('table-4');
    expect(root.getState()).toBe(rootInitialState);
    expect(venue.getState()).toBe(venueInitialState);
    const tableInitialState = table.getState();

    const match = table.fork('match-finals');
    expect(root.getState()).toBe(rootInitialState);
    expect(venue.getState()).toBe(venueInitialState);
    expect(table.getState()).toBe(tableInitialState);
    expect(match.getState()).toBeDefined();
  });
});

describe('M1 Challenger — Challenge 3: Cross-Stream Sibling Isolation', () => {
  it('3.1: advancing Child A by 10,000 rolls produces zero side-effects on Child B output', () => {
    const rootA = createPRNG(8888);
    const childA1 = rootA.fork('stream-alpha');
    const childB1 = rootA.fork('stream-beta');

    const rootB = createPRNG(8888);
    // In runner B, childA is NEVER advanced
    rootB.fork('stream-alpha');
    const childB2 = rootB.fork('stream-beta');

    // Hammer childA1 with 10,000 rolls and shuffles
    for (let i = 0; i < 10_000; i++) {
      childA1.next();
      if (i % 100 === 0) childA1.shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    }

    // Now roll childB1 (from runner A) and childB2 (from runner B) for 10,000 rolls
    for (let i = 0; i < 10_000; i++) {
      const valB1 = childB1.next();
      const valB2 = childB2.next();
      if (valB1 !== valB2) {
        throw new Error(`Sibling isolation violated at roll ${i}: B1=${valB1}, B2=${valB2}`);
      }
    }

    expect(childB1.getState()).toBe(childB2.getState());
  });

  it('3.2: sibling streams produce mutually uncorrelated sequences (Pearson |r| < 0.02)', () => {
    const root = createPRNG(9999);
    const childAlpha = root.fork('table-alpha');
    const childBeta = root.fork('table-beta');

    const N = 20_000;
    const samplesAlpha: number[] = new Array(N);
    const samplesBeta: number[] = new Array(N);

    for (let i = 0; i < N; i++) {
      samplesAlpha[i] = childAlpha.next();
      samplesBeta[i] = childBeta.next();
    }

    const correlation = computePearsonCorrelation(samplesAlpha, samplesBeta);
    // Uncorrelated random variables should have near-zero Pearson correlation
    expect(Math.abs(correlation)).toBeLessThan(0.02);
  });

  it('3.3: deeply nested cousin streams remain completely isolated regardless of execution order', () => {
    const root = createPRNG(777);
    const v1 = root.fork('venue-1');
    const v2 = root.fork('venue-2');

    const t1_v1 = v1.fork('table-1');
    const t1_v2 = v2.fork('table-1');

    // Run t1_v1 for 5,000 rolls
    for (let i = 0; i < 5_000; i++) t1_v1.next();

    // Now fork a fresh baseline t1_v2_baseline from independent root clone
    const rootClone = createPRNG(777);
    const v2Clone = rootClone.fork('venue-2');
    const t1_v2_baseline = v2Clone.fork('table-1');

    // t1_v2 and t1_v2_baseline must produce bit-exact identical sequences
    for (let i = 0; i < 5_000; i++) {
      expect(t1_v2.next()).toBe(t1_v2_baseline.next());
    }
  });
});

describe('M1 Challenger — Challenge 4: Chi-Squared (χ²) Goodness-of-Fit Tests', () => {
  it('4.1: single 6-sided die roll passes Chi-squared uniformity (df=5, N=120,000, alpha=0.01)', () => {
    const rng = createPRNG('die-roll-test-seed');
    const N = 120_000;
    const counts = [0, 0, 0, 0, 0, 0];

    for (let i = 0; i < N; i++) {
      const roll = rng.nextInt(1, 6);
      counts[roll - 1]++;
    }

    const expected = new Array(6).fill(N / 6);
    const chi2 = computeChiSquared(counts, expected);

    // Critical value for df = 5 at alpha = 0.01 is 15.086
    expect(chi2).toBeLessThan(15.086);
  });

  it('4.2: multi-die 2d6 triangular roll passes Chi-squared goodness-of-fit (df=10, N=360,000, alpha=0.01)', () => {
    const rng = createPRNG(314159);
    const N = 360_000;
    // Possible sums: 2 through 12 (11 buckets)
    const counts = new Array(11).fill(0);

    for (let i = 0; i < N; i++) {
      const d1 = rng.nextInt(1, 6);
      const d2 = rng.nextInt(1, 6);
      const sum = d1 + d2;
      counts[sum - 2]++;
    }

    // Theoretical probabilities for 2d6: [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1] / 36
    const probs = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((p) => p / 36);
    const expected = probs.map((p) => p * N);

    const chi2 = computeChiSquared(counts, expected);

    // Critical value for df = 10 at alpha = 0.01 is 23.209
    expect(chi2).toBeLessThan(23.209);
  });

  it('4.3: multi-die 3d6 roll passes Chi-squared goodness-of-fit (df=15, N=216,000, alpha=0.01)', () => {
    const rng = createPRNG(271828);
    const N = 216_000;
    // Possible sums: 3 through 18 (16 buckets)
    const counts = new Array(16).fill(0);

    for (let i = 0; i < N; i++) {
      const d1 = rng.nextInt(1, 6);
      const d2 = rng.nextInt(1, 6);
      const d3 = rng.nextInt(1, 6);
      const sum = d1 + d2 + d3;
      counts[sum - 3]++;
    }

    // Number of ways to get each sum from 3 to 18 (out of 216)
    const combos = [1, 3, 6, 10, 15, 21, 25, 27, 27, 25, 21, 15, 10, 6, 3, 1];
    const expected = combos.map((c) => (c / 216) * N);

    const chi2 = computeChiSquared(counts, expected);

    // Critical value for df = 15 at alpha = 0.01 is 30.578
    expect(chi2).toBeLessThan(30.578);
  });

  it('4.4: continuous next() float passes 100-bin Chi-squared uniformity (df=99, N=100,000, alpha=0.01)', () => {
    const rng = createPRNG(1618033);
    const N = 100_000;
    const NUM_BINS = 100;
    const counts = new Array(NUM_BINS).fill(0);

    for (let i = 0; i < N; i++) {
      const val = rng.next();
      const bin = Math.min(NUM_BINS - 1, Math.floor(val * NUM_BINS));
      counts[bin]++;
    }

    const expected = new Array(NUM_BINS).fill(N / NUM_BINS);
    const chi2 = computeChiSquared(counts, expected);

    // Critical value for df = 99 at alpha = 0.01 is ~134.64
    expect(chi2).toBeLessThan(134.64);
  });

  it('4.5: discrete nextInt(0, 99) passes 100-bin Chi-squared uniformity (df=99, N=100,000, alpha=0.01)', () => {
    const rng = createPRNG(42424242);
    const N = 100_000;
    const NUM_BINS = 100;
    const counts = new Array(NUM_BINS).fill(0);

    for (let i = 0; i < N; i++) {
      const val = rng.nextInt(0, 99);
      counts[val]++;
    }

    const expected = new Array(NUM_BINS).fill(N / NUM_BINS);
    const chi2 = computeChiSquared(counts, expected);

    // Critical value for df = 99 at alpha = 0.01 is ~134.64
    expect(chi2).toBeLessThan(134.64);
  });
});

describe('M1 Challenger — Challenge 5: Time-Travel State Save/Restore Under Stress', () => {
  it('5.1: restores exact subsequent sequence from arbitrary roll checkpoint', () => {
    const rng = createPRNG('time-travel-test');

    // Advance 25,000 steps
    for (let i = 0; i < 25_000; i++) rng.next();

    // Take snapshot
    const checkpointState = rng.getState();

    // Record next 5,000 rolls
    const segmentOriginal: number[] = [];
    for (let i = 0; i < 5_000; i++) {
      segmentOriginal.push(rng.next());
    }

    // Roll 10,000 more forward
    for (let i = 0; i < 10_000; i++) rng.next();

    // Rewind back to checkpoint
    rng.setState(checkpointState);

    // Record replay rolls
    const segmentReplay: number[] = [];
    for (let i = 0; i < 5_000; i++) {
      segmentReplay.push(rng.next());
    }

    expect(segmentOriginal).toEqual(segmentReplay);
  });

  it('5.2: survives 50 cyclic rewind jumps back to the same snapshot without drift', () => {
    const rng = createPRNG(90210);
    for (let i = 0; i < 1_000; i++) rng.next();

    const anchorState = rng.getState();
    const goldenNext100 = Array.from({ length: 100 }, () => rng.next());

    for (let cycle = 0; cycle < 50; cycle++) {
      rng.setState(anchorState);
      const testNext100 = Array.from({ length: 100 }, () => rng.next());
      expect(testNext100).toEqual(goldenNext100);
      // Advance random distance before resetting again
      for (let j = 0; j < (cycle * 13) % 200; j++) rng.next();
    }
  });

  it('5.3: preserves streamId and path across state snapshots', () => {
    const root = createPRNG(1, 'root-sim');
    const child = root.fork('table-99');

    expect(child.streamId).toBe('table-99');
    expect(child.path).toBe('root-sim/table-99');

    const snap = child.getState();
    child.setState(snap);

    expect(child.streamId).toBe('table-99');
    expect(child.path).toBe('root-sim/table-99');
  });
});

describe('M1 Challenger — Challenge 6: Boundary Conditions, Pathological Inputs & Type Rigor', () => {
  it('6.1: handles extreme seed values (0, negative, uint32 max, overflow, NaN, Infinity) without crashing', () => {
    const edgeSeeds = [
      0,
      -1,
      -2147483648,
      4294967295, // 0xFFFFFFFF
      4294967296, // 2^32
      Number.MAX_SAFE_INTEGER,
      NaN,
      Infinity,
      -Infinity,
    ];

    for (const seed of edgeSeeds) {
      const rng = createPRNG(seed);
      expect(typeof rng.getState()).toBe('number');
      const val = rng.next();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('6.2: handles nextInt() edge bounds (min === max, negative ranges, full 32-bit range)', () => {
    const rng = createPRNG(10101);

    // min === max
    expect(rng.nextInt(0, 0)).toBe(0);
    expect(rng.nextInt(-42, -42)).toBe(-42);
    expect(rng.nextInt(1000, 1000)).toBe(1000);

    // negative ranges
    for (let i = 0; i < 500; i++) {
      const v1 = rng.nextInt(-10, -5);
      expect(v1).toBeGreaterThanOrEqual(-10);
      expect(v1).toBeLessThanOrEqual(-5);

      const v2 = rng.nextInt(-50, 50);
      expect(v2).toBeGreaterThanOrEqual(-50);
      expect(v2).toBeLessThanOrEqual(50);
    }
  });

  it('6.3: throws RangeError when min > max in nextInt() and nextFloat()', () => {
    const rng = createPRNG(20202);
    expect(() => rng.nextInt(10, 9)).toThrow(RangeError);
    expect(() => rng.nextInt(100, -100)).toThrow(RangeError);
    expect(() => rng.nextFloat(5.5, 5.4)).toThrow(RangeError);
  });

  it('6.4: nextFloat handles min === max cleanly', () => {
    const rng = createPRNG(30303);
    expect(rng.nextFloat(7.5, 7.5)).toBe(7.5);
    expect(rng.nextFloat(-2.25, -2.25)).toBe(-2.25);
  });

  it('6.5: nextBoolean strictly bounds edge probabilities', () => {
    const rng = createPRNG(40404);
    expect(rng.nextBoolean(0)).toBe(false);
    expect(rng.nextBoolean(-0.5)).toBe(false);
    expect(rng.nextBoolean(1)).toBe(true);
    expect(rng.nextBoolean(1.5)).toBe(true);
  });

  it('6.6: pick() throws RangeError on empty array and works on singleton', () => {
    const rng = createPRNG(50505);
    expect(() => rng.pick([])).toThrow(RangeError);
    expect(rng.pick(['solo'])).toBe('solo');
  });

  it('6.7: shuffle() handles empty, singleton, and does not mutate source array', () => {
    const rng = createPRNG(60606);
    expect(rng.shuffle([])).toEqual([]);
    expect(rng.shuffle(['only'])).toEqual(['only']);

    const source = Object.freeze([10, 20, 30, 40, 50]);
    const shuffled = rng.shuffle(source);
    expect(shuffled).toHaveLength(5);
    expect(shuffled.slice().sort()).toEqual([10, 20, 30, 40, 50]);
    // Freeze check confirms non-mutation
  });

  it('6.8: fork() rejects invalid streamId arguments with TypeError', () => {
    const root = createPRNG(1);
    expect(() => root.fork('')).toThrow(TypeError);
    // @ts-expect-error Testing invalid runtime types
    expect(() => root.fork(null)).toThrow(TypeError);
    // @ts-expect-error Testing invalid runtime types
    expect(() => root.fork(undefined)).toThrow(TypeError);
    // @ts-expect-error Testing invalid runtime types
    expect(() => root.fork(1234)).toThrow(TypeError);
    // @ts-expect-error Testing invalid runtime types
    expect(() => root.fork({})).toThrow(TypeError);
  });
});

describe('M1 Challenger — Challenge 7: MurmurHash3 Avalanche & Collision Resistance', () => {
  it('7.1: zero hash collisions across 10,000 realistic stream identifier names', () => {
    const seenHashes = new Set<number>();
    const seed = 0x12345678;

    let totalStreams = 0;
    // Generate 100 venues, each with 20 tables, each with 5 player streams
    for (let v = 1; v <= 100; v++) {
      for (let t = 1; t <= 20; t++) {
        for (let p = 1; p <= 5; p++) {
          const streamName = `venue_${v}_table_${t}_player_${p}`;
          const hash = hashStreamId(streamName, seed);
          expect(seenHashes.has(hash)).toBe(false);
          seenHashes.add(hash);
          totalStreams++;
        }
      }
    }

    expect(totalStreams).toBe(10_000);
    expect(seenHashes.size).toBe(10_000);
  });

  it('7.2: exhibits good avalanche bit dispersion (Hamming distance between adjacent strings is ~16 bits)', () => {
    const seed = 0xabcdef01;
    const bitFlips: number[] = [];

    // Compare 1,000 pairs of adjacent stream names differing by 1 character
    for (let i = 0; i < 1_000; i++) {
      const s1 = `stream_branch_alpha_${i}`;
      const s2 = `stream_branch_alphb_${i}`; // single character difference ('a' vs 'b')

      const h1 = hashStreamId(s1, seed);
      const h2 = hashStreamId(s2, seed);

      const distance = hammingDistance32(h1, h2);
      bitFlips.push(distance);
    }

    const avgBitFlips = bitFlips.reduce((a, b) => a + b, 0) / bitFlips.length;

    // Ideal avalanche is 16 bits flipped (50% of 32 bits).
    // Acceptable statistical range: [14.0, 18.0]
    expect(avgBitFlips).toBeGreaterThan(14.0);
    expect(avgBitFlips).toBeLessThan(18.0);
  });
});
