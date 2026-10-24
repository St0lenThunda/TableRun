/**
 * @file useShotClock.ts
 * @description Composable managing BCA/WPA official pool tournament shot clock rules,
 * countdown mechanics, extension banks, match elapsed stopwatch, and synthesized audio cues.
 *
 * Billiards Shot Clock Standards:
 * - Standard shot: 30 seconds (configurable to 40s/60s).
 * - Break shot / opening shot: 60 seconds.
 * - Warning zone: Verbal / audio alert at 10s and 5s countdown.
 * - Foul on expiration: Horn sounds at 0s, resulting in ball-in-hand foul.
 * - Extension: 1 extension permitted per rack/match (+30 seconds).
 */

import { ref, computed, onUnmounted } from 'vue';
import {
  playShotClockWarning,
  playShotClockBuzzer,
  playExtensionDing,
  playClickTone,
} from '../utils/audioSynthesizer';
import {
  hapticShotClockTick,
  hapticShotClockExpired,
} from '../utils/hapticFeedback';

export interface ShotClockOptions {
  /** Initial standard shot duration in seconds (default: 30) */
  defaultDuration?: number;
  /** Break shot duration in seconds (default: 60) */
  breakDuration?: number;
  /** Warning threshold in seconds (default: 10) */
  warningThreshold?: number;
  /** Urgent countdown threshold in seconds (default: 5) */
  urgentThreshold?: number;
  /** Extensions allocated per player (default: 1) */
  extensionsPerPlayer?: number;
  /** Enable keyboard hotkeys (Space, R, B, E) */
  enableHotkeys?: boolean;
}

export function useShotClock(options: ShotClockOptions = {}) {
  const standardDuration = ref(options.defaultDuration ?? 30);
  const breakDuration = ref(options.breakDuration ?? 60);
  const warningThreshold = options.warningThreshold ?? 10;
  const urgentThreshold = options.urgentThreshold ?? 5;
  const initialExtensions = options.extensionsPerPlayer ?? 1;

  // Clock State
  const timeRemaining = ref(standardDuration.value);
  const isRunning = ref(false);
  const isPaused = ref(false);
  const isExpired = ref(false);

  // Participant Extensions & Active Shooter
  const activeShooter = ref<1 | 2 | null>(null);
  const player1Extensions = ref(initialExtensions);
  const player2Extensions = ref(initialExtensions);
  const isExtensionActive = ref(false);

  // Match Elapsed Stopwatch (counts upwards in seconds)
  const matchElapsedSeconds = ref(0);

  // Internal timer handles
  let countdownTimerId: number | null = null;
  let stopwatchTimerId: number | null = null;
  let lastTimestamp = 0;

  // ==========================================
  // COMPUTED PROPERTIES
  // ==========================================

  /** Formatted countdown string (e.g., "30", "09", "00") */
  const formattedCountdown = computed(() => {
    const s = Math.ceil(timeRemaining.value);
    return s < 10 ? `0${Math.max(0, s)}` : `${s}`;
  });

  /** Formatted match stopwatch elapsed string (e.g., "14:28") */
  const formattedMatchElapsed = computed(() => {
    const total = Math.floor(matchElapsedSeconds.value);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    const formattedMins = mins < 10 ? `0${mins}` : `${mins}`;
    const formattedSecs = secs < 10 ? `0${secs}` : `${secs}`;
    return `${formattedMins}:${formattedSecs}`;
  });

  /** Percentage of countdown remaining for SVG progress ring (0 to 100) */
  const progressPercent = computed(() => {
    const total = isExtensionActive.value
      ? standardDuration.value + 30
      : standardDuration.value;
    if (total <= 0) return 0;
    return Math.min(100, Math.max(0, (timeRemaining.value / total) * 100));
  });

  /** Whether the shot is entering the final warning zone (<= 10 seconds) */
  const isWarning = computed(() => {
    return isRunning.value && timeRemaining.value <= warningThreshold && timeRemaining.value > urgentThreshold;
  });

  /** Whether the shot is in the urgent countdown zone (<= 5 seconds) */
  const isUrgent = computed(() => {
    return isRunning.value && timeRemaining.value <= urgentThreshold && timeRemaining.value > 0;
  });

  // Track the last alerted second to avoid repeat audio blips
  let lastAlertedSecond: number | null = null;

  // ==========================================
  // TIMER TICK LOGIC
  // ==========================================

  function onTimerTick() {
    const now = performance.now();
    const delta = (now - lastTimestamp) / 1000;
    lastTimestamp = now;

    if (isRunning.value && !isPaused.value) {
      timeRemaining.value = Math.max(0, timeRemaining.value - delta);

      const currentSecond = Math.ceil(timeRemaining.value);

      // Warning blips & haptic pulses at key thresholds
      if (currentSecond !== lastAlertedSecond) {
        if (currentSecond === warningThreshold) {
          playShotClockWarning(660); // 660Hz medium alert
          hapticShotClockTick();
          lastAlertedSecond = currentSecond;
        } else if (currentSecond <= urgentThreshold && currentSecond > 0) {
          playShotClockWarning(880); // 880Hz urgent high alert
          hapticShotClockTick();
          lastAlertedSecond = currentSecond;
        }
      }

      // Check if time has completely expired
      if (timeRemaining.value <= 0) {
        timeRemaining.value = 0;
        isRunning.value = false;
        isExpired.value = true;
        stopCountdownTimer();
        playShotClockBuzzer(); // Official Sports Buzzer
        hapticShotClockExpired();
      }
    }
  }

  function startCountdownTimer() {
    stopCountdownTimer();
    lastTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    countdownTimerId = setInterval(onTimerTick, 50) as unknown as number; // High-frequency 50ms tick for buttery SVG animations
  }

  function stopCountdownTimer() {
    if (countdownTimerId !== null) {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
    }
  }

  function startStopwatch() {
    if (stopwatchTimerId === null) {
      stopwatchTimerId = setInterval(() => {
        matchElapsedSeconds.value += 1;
      }, 1000) as unknown as number;
    }
  }

  function stopStopwatch() {
    if (stopwatchTimerId !== null) {
      clearInterval(stopwatchTimerId);
      stopwatchTimerId = null;
    }
  }

  // ==========================================
  // ACTIONS
  // ==========================================

  /**
   * Starts or resumes the shot clock countdown and match stopwatch.
   */
  function start(): void {
    if (timeRemaining.value <= 0) {
      reset(standardDuration.value);
    }
    isRunning.value = true;
    isPaused.value = false;
    isExpired.value = false;
    startCountdownTimer();
    startStopwatch();
  }

  /**
   * Pauses the shot clock (e.g., during ball cleaning, dispute, or referee timeout).
   */
  function pause(): void {
    isRunning.value = false;
    isPaused.value = true;
    stopCountdownTimer();
    playClickTone();
  }

  /**
   * Toggles between Start and Pause.
   */
  function toggle(): void {
    if (isRunning.value) {
      pause();
    } else {
      start();
    }
  }

  /**
   * Resets the shot clock to standard duration (or custom duration).
   *
   * @param duration - Target duration in seconds (default: standard 30s)
   */
  function reset(duration: number = standardDuration.value): void {
    stopCountdownTimer();
    timeRemaining.value = duration;
    isRunning.value = false;
    isPaused.value = false;
    isExpired.value = false;
    isExtensionActive.value = false;
    lastAlertedSecond = null;
    playClickTone();
  }

  /**
   * Resets to 60-second break shot duration (official BCA/WPA rule for opening rack).
   */
  function resetToBreak(): void {
    reset(breakDuration.value);
  }

  /**
   * Calls an official +30s Extension for the active shooter.
   *
   * @param shooterSlot - Player slot (1 or 2) calling the extension
   */
  function callExtension(shooterSlot?: 1 | 2): boolean {
    const slot = shooterSlot ?? activeShooter.value;

    if (slot === 1) {
      if (player1Extensions.value <= 0) return false;
      player1Extensions.value--;
    } else if (slot === 2) {
      if (player2Extensions.value <= 0) return false;
      player2Extensions.value--;
    }

    timeRemaining.value += 30;
    isExtensionActive.value = true;
    isExpired.value = false;
    playExtensionDing();

    if (!isRunning.value) {
      start();
    }
    return true;
  }

  /**
   * Switches the active shooter at the table and resets clock to 30s.
   *
   * @param slot - Target player slot (1 or 2)
   */
  function switchShooter(slot?: 1 | 2): void {
    if (slot !== undefined) {
      activeShooter.value = slot;
    } else {
      activeShooter.value = activeShooter.value === 1 ? 2 : 1;
    }
    reset(standardDuration.value);
    start();
  }

  /**
   * Resets rack extensions (e.g. at the start of a new rack).
   */
  function resetRackExtensions(): void {
    player1Extensions.value = initialExtensions;
    player2Extensions.value = initialExtensions;
    isExtensionActive.value = false;
  }

  /**
   * Stops all timers and releases event listeners.
   */
  function cleanup(): void {
    stopCountdownTimer();
    stopStopwatch();
    if (options.enableHotkeys) {
      removeKeyboardShortcuts();
    }
  }

  // ==========================================
  // KEYBOARD SHORTCUTS
  // ==========================================

  function handleKeydown(event: KeyboardEvent) {
    // Avoid hijacking keystrokes when typing in inputs or textareas
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      toggle();
    } else if (event.code === 'KeyR' && !event.shiftKey) {
      event.preventDefault();
      reset(standardDuration.value);
    } else if (event.code === 'KeyB' || (event.code === 'KeyR' && event.shiftKey)) {
      event.preventDefault();
      resetToBreak();
    } else if (event.code === 'KeyE') {
      event.preventDefault();
      callExtension();
    }
  }

  function setupKeyboardShortcuts() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeydown);
    }
  }

  function removeKeyboardShortcuts() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleKeydown);
    }
  }

  if (options.enableHotkeys) {
    setupKeyboardShortcuts();
  }

  onUnmounted(() => {
    cleanup();
  });

  return {
    // State
    timeRemaining,
    standardDuration,
    breakDuration,
    isRunning,
    isPaused,
    isExpired,
    isWarning,
    isUrgent,
    isExtensionActive,
    activeShooter,
    player1Extensions,
    player2Extensions,
    matchElapsedSeconds,

    // Formatted Getters
    formattedCountdown,
    formattedMatchElapsed,
    progressPercent,

    // Actions
    start,
    pause,
    toggle,
    reset,
    resetToBreak,
    callExtension,
    switchShooter,
    resetRackExtensions,
    cleanup,
    setupKeyboardShortcuts,
    removeKeyboardShortcuts,
  };
}
