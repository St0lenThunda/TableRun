/**
 * @file useShotClockExtra.test.ts
 * @description Extra branch coverage for useShotClock keyboard hotkeys, stopwatch, and cleanup.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useShotClock } from '../useShotClock';

vi.mock('vue', async () => {
  const actual = await vi.importActual<typeof import('vue')>('vue');
  return {
    ...actual,
    onUnmounted: (cb: () => void) => cb(),
  };
});

describe('useShotClock extra hotkeys & lifecycle coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('registers and handles keyboard hotkeys (Space, KeyR, KeyB, KeyE) and ignores inputs', () => {
    const keyListeners: Array<(e: unknown) => void> = [];
    vi.stubGlobal('window', {
      addEventListener: vi.fn((ev: string, cb: (e: unknown) => void) => {
        if (ev === 'keydown') keyListeners.push(cb);
      }),
      removeEventListener: vi.fn(),
    });
    class MockInput {}
    class MockTextArea {}
    vi.stubGlobal('HTMLInputElement', MockInput);
    vi.stubGlobal('HTMLTextAreaElement', MockTextArea);

    const clock = useShotClock({ enableHotkeys: true, defaultDuration: 30, breakDuration: 60 });
    expect(keyListeners.length).toBeGreaterThan(0);
    const onKey = keyListeners[0];

    // Ignored when target is an HTMLInputElement
    onKey({ code: 'Space', target: new MockInput(), preventDefault: vi.fn() });
    expect(clock.isRunning.value).toBe(false);

    // Space toggles start
    const prevent = vi.fn();
    onKey({ code: 'Space', target: {}, preventDefault: prevent });
    expect(prevent).toHaveBeenCalled();
    expect(clock.isRunning.value).toBe(true);

    // KeyE calls extension
    onKey({ code: 'KeyE', target: {}, preventDefault: prevent });
    expect(clock.isExtensionActive.value).toBe(true);

    // KeyB resets to break
    onKey({ code: 'KeyB', target: {}, preventDefault: prevent });
    expect(clock.timeRemaining.value).toBe(60);

    // KeyR resets to standard
    onKey({ code: 'KeyR', shiftKey: false, target: {}, preventDefault: prevent });
    expect(clock.timeRemaining.value).toBe(30);

    clock.resetRackExtensions();
    expect(clock.isExtensionActive.value).toBe(false);

    clock.cleanup();
    vi.useRealTimers();
  });
});
