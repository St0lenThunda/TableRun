/**
 * @file useStickRuntime.ts
 * @description "Self-aware stick" runtime: the brain that runs on a provisioned media stick.
 *
 * A normal phone or director laptop has no stick identity, so everything here is inert for
 * them (`isStick` stays false). A stick becomes self-aware when it opens its box-label URL
 * (`?stick=TR-STICK-005&k=<key>`) once; from then on it:
 *
 * 1. Remembers who it is (localStorage) and counts its boots.
 * 2. Sends a heartbeat to the relay every {@link CHECKIN_INTERVAL_MS} and obeys the answer:
 *    suspend / lease updates / venue assignment (Option 5 tap-to-claim).
 * 3. Judges its own license locally with the pure {@link evaluateLicense} engine, so a
 *    stick with its Wi-Fi unplugged still locks when its 35-day lease runs out.
 * 4. Verifies 6-digit KILL / UNLOCK / RENEW codes typed on a TV remote - fully offline.
 *
 * State lives in module-level refs (a singleton) so the lock screen, claim screen and HUD all
 * read the same truth, matching the existing `useTvPairing` pattern.
 */

import { ref, computed } from 'vue';
import { useDisplayStore } from '../stores/displayStore';
import { reconnectSyncChannel } from '../services/syncService';
import { getActiveChannelId } from '../services/syncChannel';
import { postStickCheckin } from '../services/stickService';
import { t as translate } from '../i18n';
import {
  applyCodePurpose,
  applyRemoteControl,
  evaluateLicense,
  parseStickProvisionParams,
  verifyStickCode,
  type LicenseState,
  type StickCodePurpose,
} from '../engine/license/licenseGuard';
import { logger } from '../utils/logger';
import type { StickAssignment, StickControl, StickIdentity } from '../types/stick';

/** localStorage keys (versionless on purpose: they must survive app updates). */
const IDENTITY_KEY = 'tablerun_stick_identity';
const LICENSE_KEY = 'tablerun_stick_license';
const ASSIGNMENT_KEY = 'tablerun_stick_assignment';
const DEVICE_FP_KEY = 'tablerun_stick_device_fp';
const OWNER_PREVIEW_KEY = 'tablerun_owner_tv_preview';
const CODE_BACKOFF_KEY = 'tablerun_stick_code_backoff';
const MAX_CODE_FAILURES_BEFORE_BACKOFF = 3;
const BASE_CODE_BACKOFF_MS = 30_000;
const MAX_CODE_BACKOFF_MS = 15 * 60_000;

/**
 * Heartbeat cadence. 30 s keeps the owner's "online" dot fresh (they treat < 90 s as online)
 * while costing a tiny POST - well inside Netlify's free tier even for dozens of sticks.
 */
export const CHECKIN_INTERVAL_MS = 30_000;

/** How often the lease is re-judged against the clock (a lease only changes by the day). */
const CLOCK_TICK_MS = 60_000;

// ---- Singleton state --------------------------------------------------------------------
const identity = ref<StickIdentity | null>(null);
const licenseState = ref<LicenseState>({ lockedReason: null, leaseExpiresAt: null });
const assignment = ref<StickAssignment | null>(null);
const now = ref<number>(Date.now());
const hudVisible = ref<boolean>(false);
const lastCheckinAt = ref<number | null>(null);
/** Lets staff skip the claim screen and use classic 6-digit TV pairing instead. */
const claimDismissed = ref<boolean>(false);
/** Allows an unlocked #owner session to preview #display locally without a stick. */
const ownerTvPreview = ref<boolean>(readOwnerPreviewFlag());
/** True when running inside the custom TableRun Android TV Kiosk APK. */
const hasNativeBridge = ref<boolean>(detectNativeBridge());

function detectNativeBridge(): boolean {
  return typeof window !== 'undefined' && Boolean(window.TableRunStickBridge?.isKioskApp);
}

function readOwnerPreviewFlag(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(OWNER_PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

function getOrCreateDeviceFingerprint(): string {
  try {
    if (typeof localStorage === 'undefined') return 'fp-ssr';
    const existing = localStorage.getItem(DEVICE_FP_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `fp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_FP_KEY, generated);
    return generated;
  } catch {
    return 'fp-fallback';
  }
}

/** Toggles local owner preview mode for #display testing without a provisioned stick. */
export function setOwnerTvPreview(enabled: boolean): void {
  ownerTvPreview.value = enabled;
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (enabled) sessionStorage.setItem(OWNER_PREVIEW_KEY, '1');
    else sessionStorage.removeItem(OWNER_PREVIEW_KEY);
  } catch {
    // Ignore storage errors
  }
}

let initialized = false;
let checkinTimer: ReturnType<typeof setInterval> | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;

/** Safe JSON read from localStorage (undefined in SSR/tests without DOM storage). */
function readJson<T>(key: string): T | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Safe JSON write; a full/blocked storage must never crash the kiosk. */
function writeJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    logger.warn('[StickRuntime] Could not persist', key);
  }
}

/** Persists identity, license and assignment in one go. */
function persistAll(): void {
  writeJson(IDENTITY_KEY, identity.value);
  writeJson(LICENSE_KEY, licenseState.value);
  writeJson(ASSIGNMENT_KEY, assignment.value);
}

/**
 * Applies the stick's venue placement: follows the venue channel, feed and overscan preset.
 * Only reconnects when the channel actually changes so periodic check-ins stay cheap.
 *
 * @param next - New assignment from the relay (or null when recalled to stock)
 */
async function applyAssignment(next: StickAssignment | null): Promise<void> {
  const previous = assignment.value;
  assignment.value = next;
  writeJson(ASSIGNMENT_KEY, next);
  if (!next) return;

  const display = useDisplayStore();
  if (!previous || previous.defaultFeed !== next.defaultFeed) display.setTvDisplayFeed(next.defaultFeed);
  if (!previous || previous.overscanMode !== next.overscanMode) display.setTvOverscanMode(next.overscanMode);

  if (previous?.venueSlug !== next.venueSlug || getActiveChannelId() !== next.venueSlug) {
    logger.info(`[StickRuntime] Assigned to ${next.venueName}; following channel ${next.venueSlug}`);
    await reconnectSyncChannel(next.venueSlug);
  }
}

/**
 * Merges a relay control record into local state (lock, lease, assignment).
 *
 * @param control - Latest instructions from the relay
 */
async function applyControl(control: StickControl): Promise<void> {
  licenseState.value = applyRemoteControl(licenseState.value, control);
  writeJson(LICENSE_KEY, licenseState.value);
  await applyAssignment(control.assignment);
}

/**
 * Sends one heartbeat and obeys the reply. Failures are silent (offline-first): the stick
 * keeps its last known state and tries again on the next tick.
 */
export async function runStickCheckin(): Promise<void> {
  const id = identity.value;
  if (!id) return;
  const control = await postStickCheckin(id, {
    resolution:
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
    appVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev',
    bootCount: id.bootCount,
    venueSlug: assignment.value?.venueSlug ?? null,
    deviceFp: getOrCreateDeviceFingerprint(),
  });
  if (!control) return;
  lastCheckinAt.value = Date.now();
  await applyControl(control);
}

/**
 * Adopts a freshly scanned provisioning identity. A different stick ID/key wipes any old
 * license and assignment so a re-flashed unit starts clean.
 */
function adoptIdentity(next: { stickId: string; stickKey: string }): void {
  const current = identity.value;
  if (!current || current.stickId !== next.stickId || current.stickKey !== next.stickKey) {
    identity.value = { ...next, firstSeenAt: Date.now(), bootCount: 0 };
    licenseState.value = { lockedReason: null, leaseExpiresAt: null };
    assignment.value = null;
  }
}

/**
 * Removes the secret key from the address bar / history after it has been stored, so it
 * is not exposed on screen or re-adopted on refresh.
 */
function stripProvisionParams(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has('stick') && !url.searchParams.has('k')) return;
  url.searchParams.delete('stick');
  url.searchParams.delete('k');
  window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
}

/**
 * Boots the stick runtime once per page load. Safe to call on every device: it does nothing
 * unless this browser has (or was just given) a stick identity.
 */
export function initStickRuntime(): void {
  if (initialized) return;
  initialized = true;
  hasNativeBridge.value = detectNativeBridge();

  identity.value = readJson<StickIdentity>(IDENTITY_KEY);
  licenseState.value =
    readJson<LicenseState>(LICENSE_KEY) ?? { lockedReason: null, leaseExpiresAt: null };
  assignment.value = readJson<StickAssignment>(ASSIGNMENT_KEY);

  if (typeof window !== 'undefined') {
    const provision = parseStickProvisionParams(window.location.search);
    if (provision) {
      adoptIdentity(provision);
      stripProvisionParams();
    }
  }
  if (!identity.value) return;

  identity.value = { ...identity.value, bootCount: identity.value.bootCount + 1 };
  persistAll();
  logger.info(`[StickRuntime] ${identity.value.stickId} boot #${identity.value.bootCount}`);

  startRuntimeLoops();
}

function startRuntimeLoops(): void {
  stopStickRuntime();
  void runStickCheckin();
  checkinTimer = setInterval(() => void runStickCheckin(), CHECKIN_INTERVAL_MS);
  clockTimer = setInterval(() => {
    now.value = Date.now();
  }, CLOCK_TICK_MS);
}

/**
 * Provisions the current browser directly from owner-beamed credentials (Option B: 6-digit TV enroll).
 *
 * @param stickId - Hardware unit identifier (e.g. 'TR-STICK-005')
 * @param stickKey - Secret HMAC provisioning key
 */
export function provisionStickFromCredentials(stickId: string, stickKey: string): void {
  adoptIdentity({ stickId, stickKey });
  if (!identity.value) return;
  identity.value = { ...identity.value, bootCount: identity.value.bootCount + 1 };
  persistAll();
  logger.info(`[StickRuntime] Enrolled ${identity.value.stickId} via 6-digit TV code`);
  startRuntimeLoops();
}

/** Stops timers (page teardown and tests). */
export function stopStickRuntime(): void {
  if (checkinTimer) clearInterval(checkinTimer);
  if (clockTimer) clearInterval(clockTimer);
  checkinTimer = null;
  clockTimer = null;
}

/** Test helper: returns the singleton to a pristine, un-initialised state. */
export function resetStickRuntimeForTesting(): void {
  stopStickRuntime();
  initialized = false;
  identity.value = null;
  licenseState.value = { lockedReason: null, leaseExpiresAt: null };
  assignment.value = null;
  hudVisible.value = false;
  lastCheckinAt.value = null;
  claimDismissed.value = false;
  ownerTvPreview.value = false;
  hasNativeBridge.value = detectNativeBridge();
  now.value = Date.now();
}

/** Result of typing a code on the stick. */
export interface StickCodeResult {
  /** True when the code matched KILL, UNLOCK or RENEW. */
  ok: boolean;
  /** Which action it authorised (null when ok is false). */
  purpose: StickCodePurpose | null;
  /** Message suitable for showing on the TV. */
  message: string;
}

/**
 * Verifies a typed code and applies it to the license. Works with zero network.
 *
 * @param entered - Raw digits typed on the remote (dashes/spaces tolerated)
 * @returns Outcome plus a localized TV-friendly message
 */
export async function submitStickCode(entered: string): Promise<StickCodeResult> {
  const id = identity.value;
  if (!id) return { ok: false, purpose: null, message: translate('display.stickNotAStick') };

  const actionNow = Date.now();
  const backoff = readJson<{ failures: number; lockedUntil: number }>(CODE_BACKOFF_KEY) ?? {
    failures: 0,
    lockedUntil: 0,
  };
  if (backoff.lockedUntil > actionNow) {
    const waitSec = Math.ceil((backoff.lockedUntil - actionNow) / 1000);
    return {
      ok: false,
      purpose: null,
      message: translate('display.stickBackoffWait', { seconds: waitSec }),
    };
  }

  const purpose = await verifyStickCode(id.stickKey, entered, actionNow);
  if (!purpose) {
    const nextFailures = backoff.failures + 1;
    let nextLockedUntil = 0;
    if (nextFailures >= MAX_CODE_FAILURES_BEFORE_BACKOFF) {
      const exp = nextFailures - MAX_CODE_FAILURES_BEFORE_BACKOFF;
      nextLockedUntil = actionNow + Math.min(MAX_CODE_BACKOFF_MS, BASE_CODE_BACKOFF_MS * Math.pow(2, exp));
    }
    writeJson(CODE_BACKOFF_KEY, { failures: nextFailures, lockedUntil: nextLockedUntil });
    return { ok: false, purpose: null, message: translate('display.stickCodeUnrecognized') };
  }

  writeJson(CODE_BACKOFF_KEY, { failures: 0, lockedUntil: 0 });
  const actionTime = Date.now();
  licenseState.value = applyCodePurpose(licenseState.value, purpose, actionTime);
  writeJson(LICENSE_KEY, licenseState.value);
  now.value = actionTime;

  const messages: Record<StickCodePurpose, string> = {
    KILL: translate('display.stickCodeKillOk'),
    UNLOCK: translate('display.stickCodeUnlockOk'),
    RENEW: translate('display.stickCodeRenewOk'),
  };
  return { ok: true, purpose, message: messages[purpose] };
}

/**
 * Public composable. Returns reactive views of the singleton state plus actions.
 *
 * @returns Reactive stick runtime state and HUD/claim controls
 */
export function useStickRuntime() {
  /** True once this browser has a stick identity. */
  const isStick = computed<boolean>(() => identity.value !== null);
  /** True when #display is authorized (provisioned stick, kiosk APK, or owner preview). */
  const isAuthorizedTvDevice = computed<boolean>(
    () => isStick.value || hasNativeBridge.value || ownerTvPreview.value
  );
  /** Live license judgement (re-evaluated each minute and after every code). */
  const evaluation = computed(() => evaluateLicense(licenseState.value, now.value));
  /** True when the suspended/expired lock screen must cover the display. */
  const isLocked = computed<boolean>(() => isStick.value && evaluation.value.status === 'LOCKED');
  /** True while an in-stock stick waits for the owner to claim it (and staff have not skipped). */
  const needsClaim = computed<boolean>(
    () => isStick.value && !assignment.value && !claimDismissed.value
  );

  return {
    identity,
    assignment,
    evaluation,
    isStick,
    hasNativeBridge,
    isAuthorizedTvDevice,
    ownerTvPreview,
    isLocked,
    needsClaim,
    hudVisible,
    lastCheckinAt,
    setOwnerTvPreview,
    toggleHud: () => {
      hudVisible.value = !hudVisible.value;
    },
    closeHud: () => {
      hudVisible.value = false;
    },
    dismissClaim: () => {
      claimDismissed.value = true;
    },
    reopenClaim: () => {
      claimDismissed.value = false;
      assignment.value = null;
      writeJson(ASSIGNMENT_KEY, null);
      hudVisible.value = false;
    },
    submitStickCode,
  };
}
