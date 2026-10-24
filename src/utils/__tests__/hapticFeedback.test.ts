/**
 * @file hapticFeedback.test.ts
 * @description Unit tests for TableRun sensory haptic engine and hybrid device fallbacks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isHapticsEnabled,
  isVibrationSupported,
  toggleHaptics,
  setHapticsEnabled,
  triggerHaptic,
  HAPTIC_PATTERNS,
  hapticKeyTap,
  hapticConfirm,
  hapticFeat,
  hapticTableCall,
  hapticShotClockTick,
  hapticShotClockExpired,
  isAlertActive,
  activeAlertTableLabel,
  startContinuousAlert,
  confirmAlert,
  stopContinuousAlert,
  _resetHapticDebounce,
} from '../hapticFeedback';
import * as audioSynth from '../audioSynthesizer';

describe('hapticFeedback Engine', () => {
  let mockStorage: Record<string, string> = {};
  const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalLocalStorageDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  beforeEach(() => {
    mockStorage = {};

    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: vi.fn((key: string) => mockStorage[key] ?? null),
        setItem: vi.fn((key: string, value: string) => {
          mockStorage[key] = value;
        }),
        removeItem: vi.fn((key: string) => {
          delete mockStorage[key];
        }),
        clear: vi.fn(() => {
          mockStorage = {};
        }),
      },
      configurable: true,
      writable: true,
    });

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        vibrate: vi.fn().mockReturnValue(true),
      },
      configurable: true,
      writable: true,
    });

    setHapticsEnabled(true);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalLocalStorageDesc) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorageDesc);
    }
    if (originalNavigatorDesc) {
      Object.defineProperty(globalThis, 'navigator', originalNavigatorDesc);
    }
    vi.restoreAllMocks();
  });

  it('detects vibration API support accurately', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        vibrate: vi.fn().mockReturnValue(true),
      },
      configurable: true,
      writable: true,
    });
    expect(isVibrationSupported()).toBe(true);

    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });
    expect(isVibrationSupported()).toBe(false);
  });

  it('toggles haptic preference and persists to localStorage', () => {
    expect(isHapticsEnabled.value).toBe(true);

    const newState = toggleHaptics();
    expect(newState).toBe(false);
    expect(isHapticsEnabled.value).toBe(false);
    expect(globalThis.localStorage.getItem('tablerun_haptics_enabled')).toBe('false');

    const nextState = toggleHaptics();
    expect(nextState).toBe(true);
    expect(isHapticsEnabled.value).toBe(true);
    expect(globalThis.localStorage.getItem('tablerun_haptics_enabled')).toBe('true');
  });

  it('explicitly sets haptic enabled state', () => {
    setHapticsEnabled(false);
    expect(isHapticsEnabled.value).toBe(false);
    expect(globalThis.localStorage.getItem('tablerun_haptics_enabled')).toBe('false');

    setHapticsEnabled(true);
    expect(isHapticsEnabled.value).toBe(true);
    expect(globalThis.localStorage.getItem('tablerun_haptics_enabled')).toBe('true');
  });

  it('executes native navigator.vibrate when supported', () => {
    const mockVibrate = vi.fn().mockReturnValue(true);
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: mockVibrate },
      configurable: true,
      writable: true,
    });

    const result = triggerHaptic(HAPTIC_PATTERNS.KEY_TAP, { force: true });
    expect(result).toBe(true);
    expect(mockVibrate).toHaveBeenCalledWith(18);
  });

  it('falls back to audio-tactile sub-thump when navigator.vibrate is missing (iOS Safari)', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });

    const subThumpSpy = vi.spyOn(audioSynth, 'playHapticSubThump').mockImplementation(() => {});

    const result = triggerHaptic(HAPTIC_PATTERNS.TABLE_CALL, { force: true });
    expect(result).toBe(true);
    expect(subThumpSpy).toHaveBeenCalled();
  });

  it('falls back to playClickTone for micro key taps when vibration is missing', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });

    const clickToneSpy = vi.spyOn(audioSynth, 'playClickTone').mockImplementation(() => {});

    const result = triggerHaptic(HAPTIC_PATTERNS.KEY_TAP, { force: true });
    expect(result).toBe(true);
    expect(clickToneSpy).toHaveBeenCalled();
  });

  it('does not trigger vibration or audio fallback when user has opted out', () => {
    setHapticsEnabled(false);

    const mockVibrate = vi.fn().mockReturnValue(true);
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: mockVibrate },
      configurable: true,
      writable: true,
    });
    const subThumpSpy = vi.spyOn(audioSynth, 'playHapticSubThump').mockImplementation(() => {});

    const result = triggerHaptic(HAPTIC_PATTERNS.TABLE_CALL, { force: true });
    expect(result).toBe(false);
    expect(mockVibrate).not.toHaveBeenCalled();
    expect(subThumpSpy).not.toHaveBeenCalled();
  });

  it('triggers specific cue-sports patterns via helper methods', () => {
    const mockVibrate = vi.fn().mockReturnValue(true);
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: mockVibrate },
      configurable: true,
      writable: true,
    });

    _resetHapticDebounce();
    hapticKeyTap();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.KEY_TAP);

    _resetHapticDebounce();
    hapticConfirm();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.CONFIRM);

    _resetHapticDebounce();
    hapticFeat();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.FEAT_CELEBRATION);

    _resetHapticDebounce();
    hapticTableCall();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.TABLE_CALL);

    _resetHapticDebounce();
    hapticShotClockTick();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.CLOCK_TICK);

    _resetHapticDebounce();
    hapticShotClockExpired();
    expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.CLOCK_EXPIRED);
  });

  describe('Continuous Table Call Alert & Confirmation Lifecycle', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      stopContinuousAlert(false);
      vi.useRealTimers();
    });

    it('starts continuous vibration and updates reactive state', () => {
      const mockVibrate = vi.fn().mockReturnValue(true);
      Object.defineProperty(globalThis, 'navigator', {
        value: { vibrate: mockVibrate },
        configurable: true,
        writable: true,
      });

      const started = startContinuousAlert('Table 4 (Diamond Pro)');
      expect(started).toBe(true);
      expect(isAlertActive.value).toBe(true);
      expect(activeAlertTableLabel.value).toBe('Table 4 (Diamond Pro)');

      // Immediate first pulse
      expect(mockVibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.TABLE_CALL);

      // Advance by 2.2s -> Second pulse
      vi.advanceTimersByTime(2200);
      expect(mockVibrate).toHaveBeenCalledTimes(2);

      // Advance another 2.2s -> Third pulse
      vi.advanceTimersByTime(2200);
      expect(mockVibrate).toHaveBeenCalledTimes(3);
    });

    it('cancels continuous alert and silences hardware motor on confirmAlert()', () => {
      const mockVibrate = vi.fn().mockReturnValue(true);
      Object.defineProperty(globalThis, 'navigator', {
        value: { vibrate: mockVibrate },
        configurable: true,
        writable: true,
      });

      startContinuousAlert('Table 2');
      expect(isAlertActive.value).toBe(true);

      // Confirm alert
      confirmAlert();

      // State reset
      expect(isAlertActive.value).toBe(false);
      expect(activeAlertTableLabel.value).toBe('');

      // navigator.vibrate(0) called to silence motor queue
      expect(mockVibrate).toHaveBeenCalledWith(0);

      // Feedback confirmation pulse dispatched
      expect(mockVibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.CONFIRM);

      // Advancing timer should not trigger any more table call vibrations
      const callsBefore = mockVibrate.mock.calls.length;
      vi.advanceTimersByTime(5000);
      expect(mockVibrate.mock.calls.length).toBe(callsBefore);
    });

    it('auto-terminates after 60s safety timeout if unattended', () => {
      const mockVibrate = vi.fn().mockReturnValue(true);
      Object.defineProperty(globalThis, 'navigator', {
        value: { vibrate: mockVibrate },
        configurable: true,
        writable: true,
      });

      startContinuousAlert('Table 1');
      expect(isAlertActive.value).toBe(true);

      // Fast forward 60 seconds
      vi.advanceTimersByTime(60000);
      expect(isAlertActive.value).toBe(false);
      expect(mockVibrate).toHaveBeenCalledWith(0);
    });
  });
});
