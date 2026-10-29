/**
 * @file useTvViewport.ts
 * @description Composable that measures physical and logical screen dimensions,
 * categorizes TV resolution tiers (720p HD, 1080p FHD, 4K UHD), and applies
 * broadcast-standard safe-zone (overscan) insets to prevent banner and scoreboard clipping.
 *
 * In commercial pool halls and sports bars, TVs frequently suffer from two layout issues:
 * 1. Hardware Overscan: 16:9 consumer TVs often zoom the HDMI video feed by 2.5% to 5%,
 *    clipping the outer perimeter (especially the top broadcast header).
 * 2. Constrained Logical Viewports: Budget TV sticks (e.g. onn. Google TV, Fire TV Sticks)
 *    often run WebViews at 960x540 or 1280x720 CSS pixels with high DPR (1.5x or 2.0x).
 */

import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useDisplayStore, type TvOverscanMode } from '../stores/displayStore';

export type TvResolutionTier = 'COMPACT_720P' | 'STANDARD_1080P' | 'ULTRA_4K';

export interface TvViewportTelemetry {
  /** Logical CSS viewport width (e.g. 1280px) */
  viewportWidth: number;
  /** Logical CSS viewport height (e.g. 720px) */
  viewportHeight: number;
  /** Estimated physical hardware display width (e.g. 1920px) */
  physicalWidth: number;
  /** Estimated physical hardware display height (e.g. 1080px) */
  physicalHeight: number;
  /** Device pixel ratio reported by the browser/WebView (e.g. 1.5) */
  devicePixelRatio: number;
  /** Categorized resolution tier for responsive UI sizing */
  resolutionTier: TvResolutionTier;
  /** Effective top safe-zone margin in pixels to mitigate TV bezel overscan */
  safeInsetTopPx: number;
  /** Effective horizontal safe-zone margin in pixels */
  safeInsetXPx: number;
  /** Effective bottom safe-zone margin in pixels */
  safeInsetBottomPx: number;
  /** Whether the user agent indicates a dedicated Smart TV or TV stick */
  isTvDevice: boolean;
  /** Active overscan compensation setting from displayStore */
  overscanMode: TvOverscanMode;
}

export function useTvViewport() {
  const displayStore = useDisplayStore();

  const viewportWidth = ref<number>(typeof window !== 'undefined' ? window.innerWidth : 1920);
  const viewportHeight = ref<number>(typeof window !== 'undefined' ? window.innerHeight : 1080);
  const screenWidth = ref<number>(typeof window !== 'undefined' ? window.screen.width : 1920);
  const screenHeight = ref<number>(typeof window !== 'undefined' ? window.screen.height : 1080);
  const dpr = ref<number>(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

  /**
   * Evaluates whether the current browser user agent matches known TV browsers,
   * TV sticks, or digital signage engines (e.g. TV Bro, Fire TV, Google TV, WebOS, Tizen).
   */
  const isTvDevice = computed<boolean>(() => {
    if (typeof navigator === 'undefined' || typeof navigator.userAgent !== 'string') return false;
    const ua = navigator.userAgent.toLowerCase();
    return (
      ua.includes('smarttv') ||
      ua.includes('googletv') ||
      ua.includes('android tv') ||
      ua.includes('tv bro') ||
      ua.includes('aft') || // Amazon Fire TV
      ua.includes('tizen') ||
      ua.includes('web0s') ||
      ua.includes('roku') ||
      ua.includes('crkey') || // Chromecast
      ua.includes('appletv')
    );
  });

  /**
   * Calculates the estimated physical resolution by multiplying screen dimensions by DPR.
   * TV sticks often scale a 1080p canvas into a 960x540 or 1280x720 CSS viewport.
   */
  const physicalWidth = computed<number>(() => Math.round(screenWidth.value * dpr.value));
  const physicalHeight = computed<number>(() => Math.round(screenHeight.value * dpr.value));

  /**
   * Categorizes display into standardized broadcast tiers:
   * - COMPACT_720P: CSS width < 1200px OR height <= 720px OR physical height <= 768px
   * - ULTRA_4K: CSS width >= 2560px OR physical width >= 3840px
   * - STANDARD_1080P: Default 1080p baseline
   */
  const resolutionTier = computed<TvResolutionTier>(() => {
    if (viewportWidth.value < 1200 || viewportHeight.value <= 720 || physicalHeight.value <= 768) {
      return 'COMPACT_720P';
    }
    if (viewportWidth.value >= 2560 || physicalWidth.value >= 3840) {
      return 'ULTRA_4K';
    }
    return 'STANDARD_1080P';
  });

  const isCompactTv = computed<boolean>(() => resolutionTier.value === 'COMPACT_720P');
  const is4kTv = computed<boolean>(() => resolutionTier.value === 'ULTRA_4K');

  /**
   * Computes effective safe insets (in pixels) to compensate for TV hardware overscan.
   *
   * Following SMPTE RP 2046 and EBU R95:
   * - 'NONE': 0px (ideal for computer monitors and modern TVs with 1:1 "Just Scan" active)
   * - 'MINIMAL': 2.5% margin (covers standard consumer HDMI overscan)
   * - 'SAFE': 5.0% margin (full Title Safe Area for legacy or heavily cropped TVs)
   * - 'AUTO': Automatically applies 2.5% if a TV stick is detected or in compact tier, 0px otherwise.
   */
  const effectiveSafeInsets = computed(() => {
    const minDim = Math.min(viewportWidth.value, viewportHeight.value);
    const mode = displayStore.tvOverscanMode;

    let percentage = 0;
    if (mode === 'MINIMAL') {
      percentage = 0.025;
    } else if (mode === 'SAFE') {
      percentage = 0.05;
    } else if (mode === 'AUTO') {
      // Auto-enable 2.5% minimal safe padding when on TV devices, fullscreen, or compact 720p screens
      percentage = isTvDevice.value || isCompactTv.value || displayStore.isFullscreen ? 0.025 : 0;
    }

    const insetPx = Math.round(minDim * percentage);
    // Allow slightly larger top inset (overscan tends to be most noticeable at top broadcast banners)
    return {
      top: insetPx,
      bottom: insetPx,
      x: Math.round(insetPx * 0.8),
    };
  });

  /**
   * Updates CSS variables on the root document element for seamless styling across
   * TV headers, scoreboard cards, and bottom marquees.
   */
  function applyCssVariables() {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const insets = effectiveSafeInsets.value;

    root.style.setProperty('--tv-safe-inset-top', `${insets.top}px`);
    root.style.setProperty('--tv-safe-inset-bottom', `${insets.bottom}px`);
    root.style.setProperty('--tv-safe-inset-x', `${insets.x}px`);

    // Compact TV headers scale from standard 64px down to 52px
    const headerHeight = isCompactTv.value ? '52px' : is4kTv.value ? '76px' : '64px';
    root.style.setProperty('--tv-header-height', headerHeight);
  }

  /**
   * Updates reactive viewport metrics from current window state.
   */
  function updateViewportMetrics() {
    if (typeof window === 'undefined') return;
    viewportWidth.value = window.innerWidth;
    viewportHeight.value = window.innerHeight;
    screenWidth.value = window.screen.width;
    screenHeight.value = window.screen.height;
    dpr.value = window.devicePixelRatio || 1;
    applyCssVariables();
  }

  // Watch for overscan mode changes in store and re-apply CSS variables
  watch(
    () => [displayStore.tvOverscanMode, displayStore.isFullscreen, resolutionTier.value],
    () => {
      applyCssVariables();
    }
  );

  onMounted(() => {
    updateViewportMetrics();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateViewportMetrics);
    }
  });

  onUnmounted(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', updateViewportMetrics);
    }
  });

  const telemetry = computed<TvViewportTelemetry>(() => ({
    viewportWidth: viewportWidth.value,
    viewportHeight: viewportHeight.value,
    physicalWidth: physicalWidth.value,
    physicalHeight: physicalHeight.value,
    devicePixelRatio: dpr.value,
    resolutionTier: resolutionTier.value,
    safeInsetTopPx: effectiveSafeInsets.value.top,
    safeInsetXPx: effectiveSafeInsets.value.x,
    safeInsetBottomPx: effectiveSafeInsets.value.bottom,
    isTvDevice: isTvDevice.value,
    overscanMode: displayStore.tvOverscanMode,
  }));

  return {
    viewportWidth,
    viewportHeight,
    physicalWidth,
    physicalHeight,
    devicePixelRatio: dpr,
    resolutionTier,
    isCompactTv,
    is4kTv,
    isTvDevice,
    effectiveSafeInsets,
    telemetry,
    updateViewportMetrics,
  };
}
