/**
 * @file useShotClock.test.ts
 * @description Unit tests for official tournament shot clock composable and countdown mechanics.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useShotClock } from '../useShotClock';

describe('useShotClock Composable', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('initializes with default 30-second standard countdown', () => {
    const clock = useShotClock({ defaultDuration: 30 });
    expect(clock.timeRemaining.value).toBe(30);
    expect(clock.formattedCountdown.value).toBe('30');
    expect(clock.isRunning.value).toBe(false);
    expect(clock.isPaused.value).toBe(false);
    expect(clock.isExpired.value).toBe(false);
    expect(clock.player1Extensions.value).toBe(1);
    expect(clock.player2Extensions.value).toBe(1);
    clock.cleanup();
  });

  it('starts countdown and tracks elapsed match stopwatch', () => {
    const clock = useShotClock({ defaultDuration: 30 });
    clock.start();

    expect(clock.isRunning.value).toBe(true);

    // Fast-forward 5 seconds
    vi.advanceTimersByTime(5000);

    expect(clock.timeRemaining.value).toBeLessThanOrEqual(25.1);
    expect(clock.matchElapsedSeconds.value).toBe(5);
    expect(clock.formattedMatchElapsed.value).toBe('00:05');

    clock.cleanup();
  });

  it('pauses and resumes without resetting time remaining', () => {
    const clock = useShotClock({ defaultDuration: 30 });
    clock.start();

    vi.advanceTimersByTime(10000); // 10s elapsed
    const remainingBeforePause = clock.timeRemaining.value;
    expect(remainingBeforePause).toBeLessThanOrEqual(20.1);

    clock.pause();
    expect(clock.isRunning.value).toBe(false);
    expect(clock.isPaused.value).toBe(true);

    // Time does not decrease while paused
    vi.advanceTimersByTime(5000);
    expect(clock.timeRemaining.value).toBe(remainingBeforePause);

    // Resume
    clock.start();
    expect(clock.isRunning.value).toBe(true);
    expect(clock.isPaused.value).toBe(false);

    clock.cleanup();
  });

  it('triggers warning and urgent states as clock winds down', () => {
    const clock = useShotClock({ defaultDuration: 30, warningThreshold: 10, urgentThreshold: 5 });
    clock.start();

    // Fast-forward to 9 seconds remaining
    vi.advanceTimersByTime(21000);
    expect(clock.isWarning.value).toBe(true);
    expect(clock.isUrgent.value).toBe(false);

    // Fast-forward to 4 seconds remaining
    vi.advanceTimersByTime(5000);
    expect(clock.isWarning.value).toBe(false);
    expect(clock.isUrgent.value).toBe(true);

    // Fast-forward to time expired
    vi.advanceTimersByTime(5000);
    expect(clock.isExpired.value).toBe(true);
    expect(clock.isRunning.value).toBe(false);
    expect(clock.timeRemaining.value).toBe(0);

    clock.cleanup();
  });

  it('handles 60-second break reset', () => {
    const clock = useShotClock({ defaultDuration: 30, breakDuration: 60 });
    clock.resetToBreak();

    expect(clock.timeRemaining.value).toBe(60);
    expect(clock.formattedCountdown.value).toBe('60');

    clock.cleanup();
  });

  it('grants +30s extension and deducts from active player extension bank', () => {
    const clock = useShotClock({ defaultDuration: 30, extensionsPerPlayer: 1 });
    clock.activeShooter.value = 1;
    clock.start();

    vi.advanceTimersByTime(20000); // 10 seconds remaining
    expect(clock.player1Extensions.value).toBe(1);

    const success = clock.callExtension(1);
    expect(success).toBe(true);
    expect(clock.player1Extensions.value).toBe(0);
    // 10s + 30s = ~40s
    expect(clock.timeRemaining.value).toBeGreaterThan(38);
    expect(clock.isExtensionActive.value).toBe(true);

    // Cannot call another extension if bank is exhausted
    const secondCall = clock.callExtension(1);
    expect(secondCall).toBe(false);

    clock.cleanup();
  });

  it('switches active shooter and resets to standard 30s', () => {
    const clock = useShotClock({ defaultDuration: 30 });
    clock.activeShooter.value = 1;
    clock.start();

    vi.advanceTimersByTime(15000); // 15s elapsed
    expect(clock.timeRemaining.value).toBeLessThanOrEqual(15.1);

    clock.switchShooter(2);
    expect(clock.activeShooter.value).toBe(2);
    expect(clock.timeRemaining.value).toBe(30);
    expect(clock.isRunning.value).toBe(true);

    clock.cleanup();
  });
});
