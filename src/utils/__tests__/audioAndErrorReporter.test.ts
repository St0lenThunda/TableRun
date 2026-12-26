/**
 * @file audioAndErrorReporter.test.ts
 * @description Unit tests for audioSynthesizer.ts and errorReporter.ts.
 *
 * Mocked Dependencies: window.AudioContext, Vue App errorHandler, window error/rejection listeners.
 * Verified Invariants:
 * - All 6 Web Audio synthesized sound functions execute cleanly, respect mute, and resume suspended contexts.
 * - Global error reporter captures Vue, window, and promise errors and enforces the 50-record cap.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  isSoundMuted,
  playShotClockWarning,
  playShotClockBuzzer,
  playExtensionDing,
  playClickTone,
  playHapticSubThump,
  playCashChink,
  playBreakShotCrack,
} from '../audioSynthesizer';
import {
  initGlobalErrorReporter,
  getRecentClientErrors,
  clearRecentClientErrors,
} from '../errorReporter';
import type { App } from 'vue';

function createMockAudioContext(state: 'running' | 'suspended' = 'running') {
  const osc = {
    type: 'sine',
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const gain = {
    gain: {
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  };
  const buffer = {
    getChannelData: vi.fn(() => new Float32Array(64)),
  };
  const source = {
    buffer: null as unknown,
    connect: vi.fn(),
    start: vi.fn(),
  };
  const filter = {
    type: 'bandpass',
    frequency: { setValueAtTime: vi.fn() },
    Q: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
  };

  return {
    state,
    currentTime: 10,
    sampleRate: 44100,
    destination: {},
    resume: vi.fn(async () => {}),
    createOscillator: vi.fn(() => osc),
    createGain: vi.fn(() => gain),
    createBuffer: vi.fn(() => buffer),
    createBufferSource: vi.fn(() => source),
    createBiquadFilter: vi.fn(() => filter),
  };
}

describe('audioSynthesizer & errorReporter', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    isSoundMuted.value = false;
    clearRecentClientErrors();
  });

  it('synthesizes all cue-sports audio cues and respects mute flag', () => {
    const mockCtx = createMockAudioContext('suspended');
    class MockAudioContext {
      constructor() {
        return mockCtx as unknown as MockAudioContext;
      }
    }
    vi.stubGlobal('window', {
      AudioContext: MockAudioContext,
      addEventListener: vi.fn(),
    });

    playShotClockWarning(660);
    playShotClockBuzzer();
    playExtensionDing();
    playClickTone();
    playHapticSubThump();
    playCashChink();
    playBreakShotCrack();

    expect(mockCtx.resume).toHaveBeenCalled();
    expect(mockCtx.createOscillator).toHaveBeenCalled();
    expect(mockCtx.createBufferSource).toHaveBeenCalled();

    const callsBeforeMute = mockCtx.createOscillator.mock.calls.length;
    isSoundMuted.value = true;
    playShotClockWarning();
    playShotClockBuzzer();
    playExtensionDing();
    playClickTone();
    playHapticSubThump();
    playCashChink();
    playBreakShotCrack();
    expect(mockCtx.createOscillator.mock.calls.length).toBe(callsBeforeMute);
  });

  it('captures Vue, window, and unhandledrejection errors in a 50-item ring buffer', () => {
    const listeners: Record<string, Array<(ev: unknown) => void>> = {};
    vi.stubGlobal('window', {
      addEventListener: vi.fn((type: string, cb: (ev: unknown) => void) => {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(cb);
      }),
    });

    const fakeApp = { config: { errorHandler: undefined } } as unknown as App;
    initGlobalErrorReporter(fakeApp);
    // Second call is a no-op
    initGlobalErrorReporter(fakeApp);

    fakeApp.config.errorHandler?.(new Error('Vue boom'), null, 'render');
    listeners.error?.[0]?.({ error: 'Window string boom', filename: 'app.ts', lineno: 42 });
    listeners.unhandledrejection?.[0]?.({ reason: { unknown: true } });

    const records = getRecentClientErrors();
    expect(records).toHaveLength(3);
    expect(records[0].source).toBe('promise');
    expect(records[1].source).toBe('window');
    expect(records[2].source).toBe('vue');
    expect(records[2].message).toBe('Vue boom');

    // Enforce 50-record cap
    for (let i = 0; i < 55; i++) {
      fakeApp.config.errorHandler?.(new Error(`Overflow ${i}`), null, 'tick');
    }
    expect(getRecentClientErrors()).toHaveLength(50);

    clearRecentClientErrors();
    expect(getRecentClientErrors()).toHaveLength(0);
  });
});
