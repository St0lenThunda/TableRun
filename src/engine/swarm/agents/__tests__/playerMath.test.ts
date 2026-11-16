/**
 * @file playerMath.test.ts
 * @description Unit tests for pure player physics and psychometric equations.
 * Verifies FargoRate logistic potting curves, continuous/discrete stamina decay,
 * tilt updates, shot deliberation duration, and APA skill mapping.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import {
  calculateFargoPotProbability,
  calculateContinuousStaminaDecay,
  calculateDiscreteStaminaDecay,
  calculateTiltUpdate,
  calculateShotDuration,
  fargoToApa,
  apaToFargoDefault,
} from '../playerMath';

describe('PlayerMath — FargoRate Logistic Potting Curves', () => {
  it('evaluates even ratings (500 vs 500) to 0.50 probability at full stamina and zero tilt', () => {
    const prob = calculateFargoPotProbability(500, 500, 1.0, 0.0);
    expect(prob).toBeCloseTo(0.50, 4);
  });

  it('exhibits strict rating monotonicity (Fargo 700 > 500 > 350 vs 500)', () => {
    const pHigh = calculateFargoPotProbability(700, 500);
    const pEven = calculateFargoPotProbability(500, 500);
    const pLow = calculateFargoPotProbability(350, 500);

    expect(pHigh).toBeGreaterThan(pEven);
    expect(pEven).toBeGreaterThan(pLow);
    expect(pHigh).toBeGreaterThan(0.75);
    expect(pLow).toBeLessThan(0.35);
  });

  it('clamps extreme differentials asymptotically to [0.01, 0.99]', () => {
    const extremeUnderdog = calculateFargoPotProbability(200, 850);
    const extremeFavorite = calculateFargoPotProbability(850, 200);

    expect(extremeUnderdog).toBeGreaterThanOrEqual(0.01);
    expect(extremeUnderdog).toBeLessThanOrEqual(0.05);

    expect(extremeFavorite).toBeGreaterThanOrEqual(0.95);
    expect(extremeFavorite).toBeLessThanOrEqual(0.99);
  });

  it('reduces potting probability when stamina is depleted', () => {
    const freshProb = calculateFargoPotProbability(600, 500, 1.0, 0.0);
    const exhaustedProb = calculateFargoPotProbability(600, 500, 0.0, 0.0);

    expect(freshProb).toBeGreaterThan(exhaustedProb);
    expect(exhaustedProb).toBeCloseTo(freshProb * 0.80, 2);
  });

  it('applies tilt penalty up to 0.15 at maximum tilt', () => {
    const calmProb = calculateFargoPotProbability(500, 500, 1.0, 0.0);
    const tiltedProb = calculateFargoPotProbability(500, 500, 1.0, 1.0);

    expect(calmProb).toBeCloseTo(0.50, 2);
    expect(tiltedProb).toBeCloseTo(0.35, 2); // 0.50 - 0.15
  });

  it('evaluates extended physical parameters (difficulty, cut angle, distance, cloth wear)', () => {
    const baseline = calculateFargoPotProbability({ fargoPlayer: 600 });

    const hardShot = calculateFargoPotProbability({
      fargoPlayer: 600,
      difficulty: 0.8,
    });
    expect(hardShot).toBeLessThan(baseline);

    const thinCut = calculateFargoPotProbability({
      fargoPlayer: 600,
      cutAngleDeg: 60,
    });
    expect(thinCut).toBeLessThan(baseline);

    const longShot = calculateFargoPotProbability({
      fargoPlayer: 600,
      distanceFt: 9.0,
    });
    expect(longShot).toBeLessThan(baseline);

    const wornCloth = calculateFargoPotProbability({
      fargoPlayer: 600,
      clothWear: 0.2,
    });
    expect(wornCloth).toBeLessThan(baseline);
  });
});

describe('PlayerMath — Stamina Decay Dynamics', () => {
  it('calculates continuous hourly decay: s(t) = s0 * 0.985^hours', () => {
    const after1Hr = calculateContinuousStaminaDecay(1.0, 1.0);
    expect(after1Hr).toBeCloseTo(0.985, 4);

    const after10Hrs = calculateContinuousStaminaDecay(1.0, 10.0);
    expect(after10Hrs).toBeCloseTo(Math.pow(0.985, 10), 4);

    const zeroTime = calculateContinuousStaminaDecay(0.8, 0);
    expect(zeroTime).toBe(0.8);
  });

  it('clamps continuous stamina strictly between 0.0 and 1.0', () => {
    expect(calculateContinuousStaminaDecay(-0.5, 5)).toBe(0.0);
    expect(calculateContinuousStaminaDecay(1.5, 0)).toBe(1.0);
  });

  it('calculates discrete rack decay with floor clamping at 0.0', () => {
    const s1 = calculateDiscreteStaminaDecay(1.0, 0.05);
    expect(s1).toBeCloseTo(0.95, 4);

    const sDepleted = calculateDiscreteStaminaDecay(0.02, 0.05);
    expect(sDepleted).toBe(0.0);
  });
});

describe('PlayerMath — Tilt Accumulation & Recovery', () => {
  it('accumulates +0.15 tilt on a missed shot', () => {
    const updated = calculateTiltUpdate(0.0, false);
    expect(updated).toBe(0.15);
  });

  it('clamps accumulated tilt at ceiling 1.0 after repeated misses', () => {
    let tilt = 0.0;
    for (let i = 0; i < 10; i++) {
      tilt = calculateTiltUpdate(tilt, false);
    }
    expect(tilt).toBe(1.0);
  });

  it('recovers -0.05 tilt on a successful pot', () => {
    const updated = calculateTiltUpdate(0.40, true);
    expect(updated).toBe(0.35);
  });

  it('clamps recovered tilt at floor 0.0 after repeated pots', () => {
    let tilt = 0.10;
    for (let i = 0; i < 5; i++) {
      tilt = calculateTiltUpdate(tilt, true);
    }
    expect(tilt).toBe(0.0);
  });

  it('supports custom delta overrides', () => {
    const customMiss = calculateTiltUpdate(0.10, false, 0.25);
    expect(customMiss).toBe(0.35);

    const customPot = calculateTiltUpdate(0.50, true, 0.20);
    expect(customPot).toBe(0.30);
  });
});

describe('PlayerMath — Shot Deliberation Duration', () => {
  it('clamps deliberation duration to minimum 5.0 seconds', () => {
    expect(calculateShotDuration(2.0, 1.0, -10)).toBe(5.0);
    expect(calculateShotDuration(-5.0)).toBe(5.0);
  });

  it('adds fatigue delay up to +15.0 seconds as stamina approaches 0.0', () => {
    const freshDuration = calculateShotDuration(20.0, 1.0);
    const exhaustedDuration = calculateShotDuration(20.0, 0.0);

    expect(freshDuration).toBe(20.0);
    expect(exhaustedDuration).toBe(35.0); // 20 + 15
  });

  it('incorporates PRNG jitter correctly', () => {
    const durationWithJitter = calculateShotDuration(25.0, 1.0, 2.3);
    expect(durationWithJitter).toBe(27.3);
  });
});

describe('PlayerMath — FargoRate to APA Skill Level Mapping', () => {
  it('maps FargoRate accurately to APA tiers [2 - 7]', () => {
    expect(fargoToApa(250)).toBe(2);
    expect(fargoToApa(319)).toBe(2);
    expect(fargoToApa(320)).toBe(3);
    expect(fargoToApa(399)).toBe(3);
    expect(fargoToApa(400)).toBe(4);
    expect(fargoToApa(474)).toBe(4);
    expect(fargoToApa(475)).toBe(5);
    expect(fargoToApa(549)).toBe(5);
    expect(fargoToApa(550)).toBe(6);
    expect(fargoToApa(624)).toBe(6);
    expect(fargoToApa(625)).toBe(7);
    expect(fargoToApa(800)).toBe(7);
  });

  it('maps APA skill levels to default FargoRate midpoints', () => {
    expect(apaToFargoDefault(2)).toBe(260);
    expect(apaToFargoDefault(3)).toBe(360);
    expect(apaToFargoDefault(4)).toBe(435);
    expect(apaToFargoDefault(5)).toBe(510);
    expect(apaToFargoDefault(6)).toBe(585);
    expect(apaToFargoDefault(7)).toBe(675);
  });
});
