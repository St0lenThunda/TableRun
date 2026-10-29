/**
 * @file hapticFeedback.ts
 * @description Centralized sensory haptic & vibration engine for TableRun mobile experiences.
 *
 * Architecture & Philosophy:
 * In loud, bustling pool halls with blaring music, players constantly miss on-screen banners.
 * Physical tactile vibration delivers ambient pocket awareness without requiring players
 * to stare at their phone screens.
 *
 * Hybrid Device Support Model:
 * 1. Web Vibration API: Native hardware vibration on Android (Chrome, Samsung Internet, Edge, Firefox).
 * 2. Audio-Tactile Fallback: Synthesized sub-bass transient impulse (110Hz -> 45Hz) via Web Audio API
 *    for iOS Safari / WebKit devices where navigator.vibrate is restricted by Apple.
 * 3. Rate-Limiting: Throttles rapid successive pulses to prevent hardware motor queue stutter.
 * 4. User Preference: Persisted user opt-out toggle stored in localStorage ('tablerun_haptics_enabled').
 */

import { ref } from 'vue';
import { playHapticSubThump, playClickTone } from './audioSynthesizer';
import { logger } from './logger';

const STORAGE_KEY_HAPTICS = 'tablerun_haptics_enabled';

/**
 * Standardized cue-sports haptic vibration patterns (durations in milliseconds).
 * For arrays: Even indices = vibration duration, Odd indices = pause interval.
 */
export const HAPTIC_PATTERNS = {
  /** Ultra-crisp 18ms micro-tick for 1-handed keypad scoring and button taps */
  KEY_TAP: 18,
  /** Medium 45ms confirmation pulse for score commit, next rack, and drawer close */
  CONFIRM: 45,
  /** Triple celebratory pulse for pool feats (10-0 Skunk, ERO Table Run, 8-Ball on Break) */
  FEAT_CELEBRATION: [50, 40, 100],
  /** Urgent rhythmic attention grabber when player is called to an active table */
  TABLE_CALL: [250, 100, 250, 100, 450],
  /** 60ms heartbeat tick during shot clock 10s and 5s warnings */
  CLOCK_TICK: 60,
  /** 800ms heavy rumble when the shot clock expires and foul buzzer sounds */
  CLOCK_EXPIRED: 800,
} as const;

export type HapticPatternName = keyof typeof HAPTIC_PATTERNS;

/** Reactive user preference flag for sensory haptic feedback */
export const isHapticsEnabled = ref<boolean>(loadHapticPreference());

/** Last timestamp a haptic was dispatched, used for hardware debouncing */
let lastHapticTimestamp = 0;
const MIN_HAPTIC_INTERVAL_MS = 25;

/**
 * Loads the user's persisted haptic preference from browser storage.
 * Defaults to true so players immediately experience tactile table calls.
 *
 * @returns boolean - Whether haptic feedback is active
 */
function loadHapticPreference(): boolean {
  if (typeof localStorage === 'undefined') return true;
  const stored = localStorage.getItem(STORAGE_KEY_HAPTICS);
  return stored !== 'false';
}

/**
 * Toggles or explicitly sets haptic feedback preference and persists to localStorage.
 *
 * @param explicitState - Optional boolean to force enabled/disabled
 * @returns boolean - The updated haptics enabled state
 */
export function toggleHaptics(explicitState?: boolean): boolean {
  if (typeof explicitState === 'boolean') {
    isHapticsEnabled.value = explicitState;
  } else {
    isHapticsEnabled.value = !isHapticsEnabled.value;
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_HAPTICS, String(isHapticsEnabled.value));
  }

  logger.info(`[Haptics] Haptic feedback ${isHapticsEnabled.value ? 'enabled' : 'disabled'}`);
  return isHapticsEnabled.value;
}

/**
 * Explicitly sets the user's haptic feedback preference and saves to localStorage.
 *
 * @param enabled - True to enable haptics, false to mute
 */
export function setHapticsEnabled(enabled: boolean): void {
  toggleHaptics(enabled);
}

/**
 * Determines whether the current device/browser supports the native Web Vibration API.
 *
 * @returns boolean - True if navigator.vibrate is available
 */
export function isVibrationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof navigator.vibrate === 'function';
}

/**
 * Dispatches a sensory haptic pattern.
 * Uses native hardware vibration where supported (Android); falls back to deep sub-bass
 * audio-tactile click on unsupported platforms (iOS Safari).
 *
 * @param pattern - Duration in ms or alternating [vibrate, pause] pattern
 * @param options - Optional flags to customize audio fallback behavior
 * @returns boolean - True if the haptic was successfully dispatched
 */
export function triggerHaptic(
  pattern: number | readonly number[] | number[],
  options: { fallbackAudio?: boolean; force?: boolean } = {}
): boolean {
  // If user disabled haptics, respect their setting unconditionally
  if (!isHapticsEnabled.value) {
    return false;
  }

  const now = Date.now();
  // Prevent hardware motor queue clogging from rapid button mashing unless force requested
  if (now - lastHapticTimestamp < MIN_HAPTIC_INTERVAL_MS && !options.force) {
    return false;
  }
  lastHapticTimestamp = now;

  const fallbackAudio = options.fallbackAudio !== false;

  // 1. Primary Path: Native Web Vibration API (Android / Supported Browsers)
  if (isVibrationSupported()) {
    try {
      const success = navigator.vibrate(pattern as number | number[]);
      if (success) {
        return true;
      }
    } catch (err) {
      logger.warn('[Haptics] navigator.vibrate failed, invoking audio-tactile fallback', err);
    }
  }

  // 2. Hybrid Fallback Path: Sub-bass audio transient (iOS Safari / Desktop / Unsupported)
  if (fallbackAudio) {
    if (typeof pattern === 'number' && pattern <= 25) {
      playClickTone();
    } else {
      playHapticSubThump();
    }
    return true;
  }

  return false;
}

/**
 * Micro-tick feedback for keypad taps in the mobile quick score drawer.
 */
export function hapticKeyTap(): void {
  triggerHaptic(HAPTIC_PATTERNS.KEY_TAP);
}

/**
 * Confirmation feedback for score commits, next rack steps, and signature approvals.
 */
export function hapticConfirm(): void {
  triggerHaptic(HAPTIC_PATTERNS.CONFIRM, { force: true });
}

/**
 * Celebratory double-pulse for table runs (ERO), 10-0 skunks, and 8-ball breaks.
 */
export function hapticFeat(): void {
  triggerHaptic(HAPTIC_PATTERNS.FEAT_CELEBRATION);
}

/**
 * Convenience semantic wrapper for sensory haptic feedback levels.
 *
 * @param level - 'light' | 'medium' | 'heavy' | 'success' | 'warning'
 * @returns boolean - True if haptic was triggered
 */
export function triggerHapticFeedback(
  level: 'light' | 'medium' | 'heavy' | 'success' | 'warning' = 'light'
): boolean {
  switch (level) {
    case 'light':
      return triggerHaptic(HAPTIC_PATTERNS.KEY_TAP);
    case 'medium':
      return triggerHaptic(HAPTIC_PATTERNS.CONFIRM);
    case 'heavy':
      return triggerHaptic(80);
    case 'success':
      return triggerHaptic(HAPTIC_PATTERNS.FEAT_CELEBRATION);
    case 'warning':
      return triggerHaptic([100, 50, 100]);
    default:
      return triggerHaptic(HAPTIC_PATTERNS.KEY_TAP);
  }
}

/** Whether a repeating continuous table call alert is currently active */
export const isAlertActive = ref<boolean>(false);

/** Descriptive table label for the active table call alert (e.g. 'Table 1 (9ft)') */
export const activeAlertTableLabel = ref<string>('');

/** Interval handle for repeating rhythmic vibrations */
let alertIntervalTimer: ReturnType<typeof setInterval> | null = null;

/** Safety timeout handle to prevent draining battery if device is unattended */
let alertSafetyTimeout: ReturnType<typeof setTimeout> | null = null;
const ALERT_TIMEOUT_MS = 60000; // 60 seconds max
const ALERT_INTERVAL_MS = 2200; // Buzz pattern every 2.2 seconds

/**
 * Starts continuous repeating vibration and audio alerts for an active table call.
 * The vibration repeats every 2.2 seconds and ONLY STOPS when confirmed by the user.
 *
 * @param tableLabel - Name or number of the table called (e.g., 'Table 1 (9ft)')
 * @returns boolean - True if alert started
 */
export function startContinuousAlert(tableLabel: string = 'Active Table'): boolean {
  if (!isHapticsEnabled.value) {
    return false;
  }

  // Clear any existing alert loop
  if (isAlertActive.value || alertIntervalTimer) {
    stopContinuousAlert(false);
  }

  isAlertActive.value = true;
  activeAlertTableLabel.value = tableLabel;

  // Immediate first pulse
  triggerHaptic(HAPTIC_PATTERNS.TABLE_CALL, { force: true });

  // Start repeating interval
  alertIntervalTimer = setInterval(() => {
    triggerHaptic(HAPTIC_PATTERNS.TABLE_CALL, { force: true });
  }, ALERT_INTERVAL_MS);

  // Safety ceiling (60s) in case device is abandoned
  alertSafetyTimeout = setTimeout(() => {
    logger.warn('[Haptics] Table call alert auto-stopped after 60s safety timeout.');
    stopContinuousAlert(false);
  }, ALERT_TIMEOUT_MS);

  logger.info(`[Haptics] Continuous table call alert started for ${tableLabel}.`);
  return true;
}

/**
 * Confirms and silences the active table call alert.
 * Stops the repeating vibration, cancels hardware motor vibration, and provides
 * a tactile confirmation click.
 */
export function confirmAlert(): void {
  stopContinuousAlert(true);
}

/**
 * Internal method to stop the repeating table call alert.
 *
 * @param provideFeedback - Whether to dispatch a confirmation haptic tick
 */
export function stopContinuousAlert(provideFeedback: boolean = false): void {
  const wasActive = alertIntervalTimer !== null || isAlertActive.value;

  if (alertIntervalTimer) {
    clearInterval(alertIntervalTimer);
    alertIntervalTimer = null;
  }
  if (alertSafetyTimeout) {
    clearTimeout(alertSafetyTimeout);
    alertSafetyTimeout = null;
  }

  // Cancel any active motor vibration immediately if alert was active
  if (wasActive && isVibrationSupported()) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }

  isAlertActive.value = false;
  activeAlertTableLabel.value = '';

  if (provideFeedback) {
    hapticConfirm();
  }

  logger.info('[Haptics] Continuous alert silenced.');
}

/**
 * Dispatches continuous rhythmic vibration alert when a player's match is assigned to a table.
 * Repeats every 2.2s until confirmed by the player.
 *
 * @param tableLabel - Optional table label for display
 */
export function hapticTableCall(tableLabel?: string): void {
  startContinuousAlert(tableLabel || 'Table Call');
}

/**
 * Short heartbeat pulse for shot clock 10s and 5s warnings.
 */
export function hapticShotClockTick(): void {
  triggerHaptic(HAPTIC_PATTERNS.CLOCK_TICK);
}

/**
 * Heavy long rumble when the shot clock expires and foul buzzer sounds.
 */
export function hapticShotClockExpired(): void {
  triggerHaptic(HAPTIC_PATTERNS.CLOCK_EXPIRED, { force: true });
}

/**
 * Resets the internal rate-limiting timestamp (primarily used in automated unit tests).
 */
export function _resetHapticDebounce(): void {
  lastHapticTimestamp = 0;
  stopContinuousAlert(false);
}
