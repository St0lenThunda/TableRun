/**
 * @file useStickyAndOwnerStickSync.test.ts
 * @description Unit tests for useStickyStuckObserver and useOwnerStickSync composables.
 *
 * Mocked Dependencies: Vue lifecycle hooks, DOM scroll/computedStyle, fetch, ownerStore.
 * Verified Invariants:
 * - useStickyStuckObserver detects sticky top offset and applies hysteresis buffer cleanly.
 * - useOwnerStickSync polls stick statuses, pushes stick controls, and claims 6-digit TV codes.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { setActivePinia, createPinia } from 'pinia';
import { useStickyStuckObserver } from '../useStickyStuckObserver';
import { useOwnerStickSync } from '../useOwnerStickSync';
import { useOwnerStore } from '../../stores/ownerStore';
import * as stickService from '../../services/stickService';

let unmountCallbacks: Array<() => void> = [];
vi.mock('vue', async () => {
  const actual = await vi.importActual<typeof import('vue')>('vue');
  return {
    ...actual,
    onMounted: (cb: () => void) => cb(),
    onBeforeUnmount: (cb: () => void) => {
      unmountCallbacks.push(cb);
    },
    onUnmounted: (cb: () => void) => {
      unmountCallbacks.push(cb);
    },
    getCurrentInstance: () => ({}),
  };
});

describe('useStickyStuckObserver & useOwnerStickSync', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setActivePinia(createPinia());
  });

  it('tracks sticky stuck/unstuck state transitions with scroll parent hysteresis', async () => {
    let scrollHandler: (() => void) = () => {};
    let currentTop = 100;
    let parentTop = 100;
    let parentBottom = 600;

    const scrollParent = {
      scrollHeight: 800,
      clientHeight: 400,
      parentElement: null,
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        if (ev === 'scroll') scrollHandler = cb;
      }),
      removeEventListener: vi.fn(),
    };
    const parentEl = {
      scrollHeight: 400,
      clientHeight: 400,
      parentElement: scrollParent,
      getBoundingClientRect: () => ({ top: parentTop, bottom: parentBottom }),
    };
    const targetEl = {
      parentElement: parentEl,
      getBoundingClientRect: () => ({ top: currentTop, bottom: currentTop + 40 }),
    } as unknown as HTMLElement;

    vi.stubGlobal('document', { body: {}, documentElement: {} });
    vi.stubGlobal('window', {
      getComputedStyle: vi.fn((node: unknown) => {
        if (node === scrollParent) return { overflowY: 'auto', overflow: 'auto' };
        if (node === parentEl) return { overflowY: 'visible', overflow: 'visible' };
        return { top: '12px' };
      }),
      requestAnimationFrame: vi.fn((cb: () => void) => {
        queueMicrotask(cb);
        return 1;
      }),
      cancelAnimationFrame: vi.fn(),
    });

    const targetRef = ref<HTMLElement | null>(targetEl);
    const { isStuck } = useStickyStuckObserver(targetRef, 8);
    expect(isStuck.value).toBe(false);

    // Scroll until top <= 13px while parent extends below
    currentTop = 12;
    parentTop = -20;
    scrollHandler?.();
    await Promise.resolve();
    expect(isStuck.value).toBe(true);

    // Scroll back up past hysteresis (parentTop > 12 - 8 = 4)
    parentTop = 20;
    scrollHandler?.();
    await Promise.resolve();
    expect(isStuck.value).toBe(false);

    unmountCallbacks.forEach((cb) => cb());
    unmountCallbacks = [];
  });

  it('polls stick statuses, pushes controls, and claims TV enroll codes via useOwnerStickSync', async () => {
    const ownerStore = useOwnerStore();
    const device = await ownerStore.createHardwareDevice({
      name: 'Bar TV 1',
      serialNumber: 'TR-STICK-101',
      deviceType: 'ONN_GOOGLE_TV',
      status: 'IN_STOCK',
      assignedScreen: 'DISPLAY',
      preconfigured: false,
    });
    ownerStore.hardwareList[0].stickKey = 'stick-secret-key-12345';

    const fetchSpy = vi.spyOn(stickService, 'fetchStickStatuses').mockResolvedValue([
      {
        stickId: 'TR-STICK-101',
        report: { appVersion: '0.28.0', bootCount: 3, lastSeenAt: Date.now(), resolution: '1920x1080', venueSlug: 'champs' },
        control: { suspended: false, autoRenew: true, leaseExpiresAt: Date.now() + 86_400_000, assignment: null, updatedAt: Date.now() },
      },
    ]);
    const pushSpy = vi.spyOn(stickService, 'pushStickControl').mockResolvedValue(true);
    const claimSpy = vi.spyOn(stickService, 'claimStickEnrollCode').mockResolvedValue({ ok: true });

    const sync = useOwnerStickSync({ poll: false });
    await sync.pollOnce();
    expect(fetchSpy).toHaveBeenCalled();
    expect(sync.lastPollAt.value).not.toBeNull();

    expect(await sync.pushControl('missing-id')).toBe(false);
    expect(await sync.pushControl(device.id)).toBe(true);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    expect((await sync.enrollTvWithCode('missing-id', '123456')).ok).toBe(false);
    const enrollRes = await sync.enrollTvWithCode(device.id, '123456');
    expect(enrollRes.ok).toBe(true);
    expect(claimSpy).toHaveBeenCalledWith('123456', 'TR-STICK-101', expect.any(String));
  });
});
