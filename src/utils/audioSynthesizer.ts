/**
 * @file audioSynthesizer.ts
 * @description Cue-sports Web Audio API sound synthesizer.
 * Generates broadcast-quality sports audio feedback without external audio file dependencies:
 * - Shot clock countdown warning blips
 * - Official tournament buzzer / foul horns
 * - Extension chime notifications
 * - Tactile rack / button clicks
 */

import { ref } from 'vue';
import { logger } from './logger';

/** Global sound effects mute toggle */
export const isSoundMuted = ref(false);

/** Lazy-initialized AudioContext to adhere to browser autoplay policies */
let audioCtx: AudioContext | null = null;

/**
 * Returns an active Web Audio AudioContext, creating and resuming it upon user interaction.
 *
 * @returns AudioContext or null if unsupported in the current environment
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }

  // Modern browsers require resuming the context after a user gesture
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch((err) => {
      logger.warn('AudioContext could not be resumed automatically', err);
    });
  }

  return audioCtx;
}

/**
 * Plays a short, high-tech alert blip for final countdown seconds (e.g., at 10s or 5s).
 *
 * @param frequency - Tone pitch in Hertz (default: 880Hz for 5s, 660Hz for 10s)
 */
export function playShotClockWarning(frequency = 880): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);

    // Fast, crisp exponential volume decay: 100ms
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch (err) {
    logger.warn('Failed to synthesize warning tone', err);
  }
}

/**
 * Synthesizes a sports tournament shot-clock expiration buzzer.
 * Combines two low-frequency tones (160Hz and 220Hz) to produce an authoritative horn.
 */
export function playShotClockBuzzer(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const duration = 0.55; // 550ms authoritative sports buzzer

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(160, now);

    osc2.type = 'square';
    osc2.frequency.setValueAtTime(220, now);

    // Initial attack followed by sustained decay
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);
  } catch (err) {
    logger.warn('Failed to synthesize buzzer sound', err);
  }
}

/**
 * Plays a pleasant ascending two-tone chime when a player calls an extension (+30s).
 */
export function playExtensionDing(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // First ding: C5 (523Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.2, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.18);

    // Second ding: G5 (783.99Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(783.99, now + 0.1);
    gain2.gain.setValueAtTime(0.25, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.35);
  } catch (err) {
    logger.warn('Failed to synthesize extension chime', err);
  }
}

/**
 * Subtle tactile micro-tone for button presses and rack increments.
 */
export function playClickTone(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore micro-click errors
  }
}

/**
 * Synthesizes a deep sub-bass impulse (110Hz -> 45Hz) that creates a tactile speaker vibration sensation
 * for devices (like iOS Safari) that do not support the native Web Vibration API.
 */
export function playHapticSubThump(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.05);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.05);
  } catch {
    // Ignore haptic audio errors
  }
}

/**
 * Synthesizes a crisp, satisfying metallic coin chink / cash register ring.
 * Used when players pay tournament entry dues.
 */
export function playCashChink(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // High harmonic bell/coin ring: 1318.5Hz (E6) & 2093Hz (C7)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1318.5, now);
    osc1.frequency.exponentialRampToValueAtTime(1330, now + 0.15);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(2093, now);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.22);
    osc2.stop(now + 0.22);
  } catch (err) {
    logger.warn('Failed to synthesize cash chink', err);
  }
}

/**
 * Synthesizes the acoustic crack and sub-bass resonance of a cue ball break shot.
 * Used for the dramatic tournament launch ignition sequence.
 */
export function playBreakShotCrack(): void {
  if (isSoundMuted.value) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // 1. Sharp wooden ball-to-ball acoustic transient (filtered noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.08); // 80ms noise burst
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.5, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 2. Heavy sub-bass pool table resonance thud (160Hz -> 48Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(160, now);
    subOsc.frequency.exponentialRampToValueAtTime(48, now + 0.25);

    subGain.gain.setValueAtTime(0.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);

    subOsc.start(now);
    subOsc.stop(now + 0.28);
  } catch (err) {
    logger.warn('Failed to synthesize break shot crack', err);
  }
}

