/**
 * @file useBracketConnectorsAndPinchZoom.test.ts
 * @description Unit tests for useBracketConnectors and usePinchZoom composables.
 *
 * Mocked Dependencies: Vue lifecycle hooks, ResizeObserver, requestAnimationFrame, DOM element rects.
 * Verified Invariants:
 * - useBracketConnectors computes cubic Bezier SVG paths between connected bracket match cards.
 * - usePinchZoom handles two-finger pinch, Ctrl+wheel zoom, fitToView, and cleanup.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ref } from 'vue';
import { useBracketConnectors } from '../useBracketConnectors';
import type { Match } from '../../types/bracket';

const unmountHooks: Array<() => void> = [];
vi.mock('vue', async () => {
  const actual = await vi.importActual<typeof import('vue')>('vue');
  return {
    ...actual,
    onMounted: (cb: () => void) => cb(),
    onUnmounted: (cb: () => void) => {
      unmountHooks.push(cb);
    },
  };
});

describe('useBracketConnectors & usePinchZoom', () => {
  beforeEach(() => {
    unmountHooks.length = 0;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calculates orthogonal cubic Bezier SVG paths for connected matches', async () => {
    const m1El = { getBoundingClientRect: () => ({ left: 20, right: 180, top: 40, height: 60 }) };
    const m2El = { getBoundingClientRect: () => ({ left: 20, right: 180, top: 140, height: 60 }) };
    const targetEl = { getBoundingClientRect: () => ({ left: 260, right: 420, top: 80, height: 80 }) };

    const container = {
      scrollWidth: 1400,
      scrollHeight: 900,
      scrollLeft: 0,
      scrollTop: 0,
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      querySelector: vi.fn((selector: string) => {
        if (selector.includes('m1')) return m1El;
        if (selector.includes('m2')) return m2El;
        if (selector.includes('m3')) return targetEl;
        return null;
      }),
    } as unknown as HTMLElement;

    const matches = ref<Match[]>([
      {
        id: 'm1',
        tournamentId: 't1',
        code: 'W1-M1',
        bracketType: 'WINNERS',
        round: 1,
        matchNumber: 1,
        player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        winnerId: 'p1',
        status: 'COMPLETED',
        nextMatchId: 'm3',
        nextMatchSlot: 1,
      } as Match,
      {
        id: 'm2',
        tournamentId: 't1',
        code: 'W1-M2',
        bracketType: 'WINNERS',
        round: 1,
        matchNumber: 2,
        player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        status: 'IN_PROGRESS',
        nextMatchId: 'm3',
        nextMatchSlot: 2,
      } as Match,
      {
        id: 'm3',
        tournamentId: 't1',
        code: 'W2-M1',
        bracketType: 'WINNERS',
        round: 2,
        matchNumber: 1,
        player1: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: null, score: 0, raceTo: 5, isWinner: false, isBye: false },
        status: 'PENDING',
      } as Match,
    ]);

    const containerRef = ref<HTMLElement | null>(container);
    const { paths, svgWidth, svgHeight, updatePaths } = useBracketConnectors(containerRef, matches);

    await updatePaths();
    expect(svgWidth.value).toBe(1400);
    expect(svgHeight.value).toBe(900);
    expect(paths.value).toHaveLength(2);
    expect(paths.value[0].isAdvanced).toBe(true);
    expect(paths.value[0].pathD).toContain('M 180 70 C');
    expect(paths.value[1].isInProgress).toBe(true);

    // Null container is a safe no-op
    containerRef.value = null;
    await updatePaths();
  });

  it('handles touch pinch, Ctrl+wheel zoom, fitToView, and cleanup in usePinchZoom', async () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    const container = {
      clientWidth: 600,
      clientHeight: 400,
      scrollLeft: 10,
      scrollTop: 10,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 400 }),
      addEventListener: vi.fn((ev: string, cb: (e: unknown) => void) => {
        listeners[ev] = cb;
      }),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;

    const stage = {
      scrollWidth: 1200,
      scrollHeight: 800,
    } as unknown as HTMLElement;

    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: () => void) => {
      cb();
      return 1;
    }));
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();
    class MockResizeObserver {
      observe = observeSpy;
      disconnect = disconnectSpy;
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    vi.resetModules();
    const { usePinchZoom } = await import('../usePinchZoom');

    const onScaleChange = vi.fn();
    const pz = usePinchZoom(ref(container), ref(stage), { onScaleChange });
    expect(observeSpy).toHaveBeenCalledWith(stage);

    // Zoom in / out with container focal point
    pz.zoomIn();
    expect(pz.scale.value).toBe(1.15);
    pz.zoomOut();
    expect(pz.scale.value).toBe(1);

    // Two-finger pinch zoom
    listeners.touchstart?.({
      touches: [
        { clientX: 100, clientY: 100 },
        { clientX: 200, clientY: 100 },
      ],
    });
    listeners.touchmove?.({
      preventDefault: vi.fn(),
      touches: [
        { clientX: 50, clientY: 100 },
        { clientX: 250, clientY: 100 },
      ],
    });
    expect(pz.scale.value).toBe(2);
    listeners.touchend?.({ touches: [] });

    // Ctrl+wheel zoom out & non-ctrl wheel ignored
    listeners.wheel?.({ ctrlKey: false, metaKey: false, deltaY: 100, preventDefault: vi.fn() });
    expect(pz.scale.value).toBe(2);
    listeners.wheel?.({ ctrlKey: true, deltaY: 100, clientX: 300, clientY: 200, preventDefault: vi.fn() });
    expect(pz.scale.value).toBeLessThan(2);

    // fitToView
    pz.fitToView();
    expect(pz.scale.value).toBeLessThan(1);

    unmountHooks.forEach((cb) => cb());
    expect(disconnectSpy).toHaveBeenCalled();
    expect(container.removeEventListener).toHaveBeenCalled();
  });
});
