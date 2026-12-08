/**
 * @file useStickRuntime.test.ts
 * @description Tests for the self-aware stick runtime: provisioning from the label URL,
 * heartbeat + remote control, offline code verification and lease-based locking.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import * as syncService from '../../services/syncService';
import {
  initStickRuntime,
  runStickCheckin,
  submitStickCode,
  resetStickRuntimeForTesting,
  useStickRuntime,
} from '../useStickRuntime';
import { computeOwnerCodes } from '../../engine/license/licenseGuard';
import { useDisplayStore } from '../../stores/displayStore';
import type { StickControl } from '../../types/stick';

const STICK_ID = 'TR-STICK-005';
const STICK_KEY = 'unit_test_stick_key_abcdefgh';

/** Builds a control record with sensible defaults. */
function control(overrides: Partial<StickControl> = {}): StickControl {
  return { suspended: false, autoRenew: false, leaseExpiresAt: null, assignment: null, updatedAt: 1, ...overrides };
}

/** In-memory localStorage (the Vitest environment is plain Node, no DOM). */
function installStorageStub(): void {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  });
}

/**
 * Minimal `window` with a live `location` and a `history.replaceState` that updates it,
 * so URL parsing / key stripping can be asserted without a browser.
 */
function installWindowStub(initialPath: string): void {
  const base = 'https://tablerun.test';
  const win = {
    location: new URL(initialPath, base),
    innerWidth: 1920,
    innerHeight: 1080,
    history: {
      replaceState: (_s: unknown, _t: string, path: string) => {
        win.location = new URL(path, base);
      },
    },
  };
  vi.stubGlobal('window', win);
}

/** Navigates the stub window to a provisioning URL without a page load. */
function setUrl(path: string): void {
  installWindowStub(path);
}

/** Mocks the relay's check-in endpoint with the given control record. */
function mockRelay(reply: StickControl | null): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () =>
    reply
      ? ({ ok: true, json: async () => ({ ok: true, control: reply }) } as Response)
      : ({ ok: false, json: async () => ({}) } as Response)
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('useStickRuntime', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    installStorageStub();
    setUrl('/');
    resetStickRuntimeForTesting();
    vi.restoreAllMocks();
    vi.spyOn(syncService, 'reconnectSyncChannel').mockResolvedValue(true);
  });

  afterEach(() => {
    resetStickRuntimeForTesting();
    vi.unstubAllGlobals();
  });

  it('stays inert on devices that were never provisioned', () => {
    const fetchMock = mockRelay(control());
    initStickRuntime();
    expect(useStickRuntime().isStick.value).toBe(false);
    expect(useStickRuntime().isLocked.value).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('adopts the box-label identity, hides the key from the URL and counts boots', async () => {
    mockRelay(control());
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}#display`);
    initStickRuntime();

    const stick = useStickRuntime();
    expect(stick.isStick.value).toBe(true);
    expect(stick.identity.value?.stickId).toBe(STICK_ID);
    expect(stick.identity.value?.bootCount).toBe(1);
    expect(window.location.search).not.toContain('k=');
    expect(localStorage.getItem('tablerun_stick_identity')).toContain(STICK_ID);

    // Reload: identity persists and boot count increments
    resetStickRuntimeForTesting();
    setUrl('/#display');
    initStickRuntime();
    expect(useStickRuntime().identity.value?.bootCount).toBe(2);
  });

  it('shows the claim screen until the relay delivers an assignment', async () => {
    mockRelay(control());
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    initStickRuntime();
    await runStickCheckin();
    expect(useStickRuntime().needsClaim.value).toBe(true);

    useStickRuntime().dismissClaim();
    expect(useStickRuntime().needsClaim.value).toBe(false);
  });

  it('applies a venue assignment: channel, feed and overscan', async () => {
    mockRelay(
      control({
        assignment: {
          venueSlug: 'champs-billiards',
          venueName: "Champ's Billiards",
          screenName: 'North TV',
          defaultFeed: 'LEAGUE',
          overscanMode: 'SAFE',
        },
      })
    );
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    initStickRuntime();
    await runStickCheckin();

    const display = useDisplayStore();
    expect(syncService.reconnectSyncChannel).toHaveBeenCalledWith('champs-billiards');
    expect(display.tvDisplayFeed).toBe('LEAGUE');
    expect(display.tvOverscanMode).toBe('SAFE');
    expect(useStickRuntime().needsClaim.value).toBe(false);
    expect(useStickRuntime().assignment.value?.venueName).toBe("Champ's Billiards");
  });

  it('locks on remote suspend and unlocks when the owner reinstates', async () => {
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    mockRelay(control({ suspended: true }));
    initStickRuntime();
    await runStickCheckin();
    expect(useStickRuntime().isLocked.value).toBe(true);
    expect(useStickRuntime().evaluation.value.reason).toBe('REMOTE_SUSPEND');

    mockRelay(control({ suspended: false }));
    await runStickCheckin();
    expect(useStickRuntime().isLocked.value).toBe(false);
  });

  it('locks when the lease has already expired, even with no relay', async () => {
    mockRelay(null); // offline
    // An already-provisioned stick (identity persisted from an earlier boot), no URL params
    localStorage.setItem(
      'tablerun_stick_identity',
      JSON.stringify({ stickId: STICK_ID, stickKey: STICK_KEY, firstSeenAt: 1, bootCount: 4 })
    );
    localStorage.setItem(
      'tablerun_stick_license',
      JSON.stringify({ lockedReason: null, leaseExpiresAt: Date.now() - 1000 })
    );
    initStickRuntime();
    await runStickCheckin();
    expect(useStickRuntime().isLocked.value).toBe(true);
    expect(useStickRuntime().evaluation.value.reason).toBe('LEASE_EXPIRED');
  });

  it('kills, unlocks and renews with owner codes - fully offline', async () => {
    mockRelay(null);
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    initStickRuntime();
    const codes = await computeOwnerCodes(STICK_KEY, Date.now());

    expect((await submitStickCode('000000')).ok).toBe(false);

    const killed = await submitStickCode(codes.KILL);
    expect(killed).toMatchObject({ ok: true, purpose: 'KILL' });
    expect(useStickRuntime().isLocked.value).toBe(true);

    const unlocked = await submitStickCode(codes.UNLOCK);
    expect(unlocked).toMatchObject({ ok: true, purpose: 'UNLOCK' });
    expect(useStickRuntime().isLocked.value).toBe(false);

    await submitStickCode(codes.KILL);
    const renewed = await submitStickCode(codes.RENEW);
    expect(renewed.purpose).toBe('RENEW');
    expect(useStickRuntime().isLocked.value).toBe(false);
    expect(useStickRuntime().evaluation.value.daysRemaining).toBe(35);
  });

  it('keeps an offline renewal when the relay later reports an older lease', async () => {
    mockRelay(null);
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    initStickRuntime();
    const codes = await computeOwnerCodes(STICK_KEY, Date.now());
    await submitStickCode(codes.RENEW);

    mockRelay(control({ leaseExpiresAt: Date.now() + 86_400_000 })); // only 1 day
    await runStickCheckin();
    expect(useStickRuntime().evaluation.value.daysRemaining).toBe(35);
  });

  it('rejects codes when not a stick', async () => {
    const result = await submitStickCode('123456');
    expect(result.ok).toBe(false);
  });

  it('applies persistent backoff after 3 wrong TV code attempts', async () => {
    mockRelay(null);
    setUrl(`/?stick=${STICK_ID}&k=${STICK_KEY}`);
    initStickRuntime();
    const codes = await computeOwnerCodes(STICK_KEY, Date.now());

    expect((await submitStickCode('000001')).ok).toBe(false);
    expect((await submitStickCode('000002')).ok).toBe(false);
    expect((await submitStickCode('000003')).ok).toBe(false);

    // 4th attempt (even with valid KILL code) is blocked during backoff
    const blocked = await submitStickCode(codes.KILL);
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toMatch(/Too many failed codes/);
  });

  it('authorizes #display only for provisioned sticks, kiosk APK bridge, or owner preview', () => {
    const stick = useStickRuntime();
    expect(stick.isAuthorizedTvDevice.value).toBe(false);

    stick.setOwnerTvPreview(true);
    expect(stick.isAuthorizedTvDevice.value).toBe(true);
    stick.setOwnerTvPreview(false);
    expect(stick.isAuthorizedTvDevice.value).toBe(false);

    (window as Window & { TableRunStickBridge?: { isKioskApp: boolean } }).TableRunStickBridge = {
      isKioskApp: true,
    };
    initStickRuntime();
    expect(stick.hasNativeBridge.value).toBe(true);
    expect(stick.isAuthorizedTvDevice.value).toBe(true);
    delete (window as Window & { TableRunStickBridge?: { isKioskApp: boolean } }).TableRunStickBridge;
  });
});
