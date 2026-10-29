/**
 * @file useTvViewport.test.ts
 * @description Unit tests for useTvViewport composable:
 * resolution tier categorization, physical display calculation, overscan safe-inset
 * calculation, and adaptive CSS variable application.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTvViewport } from '../useTvViewport';
import { useDisplayStore } from '../../stores/displayStore';

describe('useTvViewport Composable', () => {
  let originalWindow: typeof globalThis.window;
  let originalDocument: typeof globalThis.document;

  function mockWindowSize(width: number, height: number, dprVal = 1) {
    const mockRootStyle = {
      properties: {} as Record<string, string>,
      setProperty(key: string, val: string) {
        this.properties[key] = val;
      },
      getPropertyValue(key: string) {
        return this.properties[key] || '';
      },
    };

    (globalThis as unknown as { window: unknown }).window = {
      innerWidth: width,
      innerHeight: height,
      devicePixelRatio: dprVal,
      screen: {
        width,
        height,
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };

    (globalThis as unknown as { document: unknown }).document = {
      documentElement: {
        style: mockRootStyle,
      },
    };
  }

  beforeEach(() => {
    setActivePinia(createPinia());
    originalWindow = globalThis.window;
    originalDocument = globalThis.document;
    mockWindowSize(1920, 1080, 1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
  });

  it('initializes with default metrics in testing environment', () => {
    const { viewportWidth, viewportHeight, resolutionTier, telemetry } = useTvViewport();

    expect(viewportWidth.value).toBe(1920);
    expect(viewportHeight.value).toBe(1080);
    expect(resolutionTier.value).toBe('STANDARD_1080P');
    expect(telemetry.value.resolutionTier).toBe('STANDARD_1080P');
  });

  it('correctly categorizes compact 720p viewports', () => {
    mockWindowSize(1280, 720, 1);

    const { resolutionTier, isCompactTv, updateViewportMetrics } = useTvViewport();
    updateViewportMetrics();

    expect(resolutionTier.value).toBe('COMPACT_720P');
    expect(isCompactTv.value).toBe(true);
  });

  it('correctly categorizes standard 1080p full HD viewports', () => {
    mockWindowSize(1920, 1080, 1);

    const { resolutionTier, isCompactTv, is4kTv, updateViewportMetrics } = useTvViewport();
    updateViewportMetrics();

    expect(resolutionTier.value).toBe('STANDARD_1080P');
    expect(isCompactTv.value).toBe(false);
    expect(is4kTv.value).toBe(false);
  });

  it('correctly categorizes 4K UHD displays', () => {
    mockWindowSize(3840, 2160, 1);

    const { resolutionTier, is4kTv, updateViewportMetrics } = useTvViewport();
    updateViewportMetrics();

    expect(resolutionTier.value).toBe('ULTRA_4K');
    expect(is4kTv.value).toBe(true);
  });

  it('computes safe insets accurately based on overscan mode', () => {
    mockWindowSize(1920, 1080, 1);

    const displayStore = useDisplayStore();
    const { effectiveSafeInsets, updateViewportMetrics } = useTvViewport();
    updateViewportMetrics();

    // Mode: NONE (0%)
    displayStore.setTvOverscanMode('NONE');
    expect(effectiveSafeInsets.value.top).toBe(0);

    // Mode: MINIMAL (2.5% of 1080 = 27px)
    displayStore.setTvOverscanMode('MINIMAL');
    expect(effectiveSafeInsets.value.top).toBe(27);

    // Mode: SAFE (5.0% of 1080 = 54px)
    displayStore.setTvOverscanMode('SAFE');
    expect(effectiveSafeInsets.value.top).toBe(54);
  });

  it('cycles overscan modes via displayStore', () => {
    const displayStore = useDisplayStore();

    displayStore.setTvOverscanMode('AUTO');
    displayStore.cycleTvOverscanMode();
    expect(displayStore.tvOverscanMode).toBe('MINIMAL');

    displayStore.cycleTvOverscanMode();
    expect(displayStore.tvOverscanMode).toBe('SAFE');

    displayStore.cycleTvOverscanMode();
    expect(displayStore.tvOverscanMode).toBe('NONE');

    displayStore.cycleTvOverscanMode();
    expect(displayStore.tvOverscanMode).toBe('AUTO');
  });
});
