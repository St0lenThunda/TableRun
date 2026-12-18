/**
 * @file usePinchZoom.ts
 * @description Composable for poolside two-finger pinch-to-zoom, trackpad pinch
 * (Ctrl/Meta + wheel), and button-driven zoom/fit controls on a scrollable container.
 */

import { ref, onMounted, onUnmounted, type Ref } from 'vue';

export interface PinchZoomOptions {
  minScale?: number;
  maxScale?: number;
  step?: number;
  onScaleChange?: (scale: number) => void;
}

/**
 * Computes the Euclidean distance between two touch points.
 */
export function getTouchDistance(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number },
): number {
  const dx = t2.clientX - t1.clientX;
  const dy = t2.clientY - t1.clientY;
  return Math.hypot(dx, dy);
}

/**
 * Clamps a zoom scale value within [minScale, maxScale].
 */
export function clampZoomScale(value: number, minScale = 0.35, maxScale = 2.0): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(maxScale, Math.max(minScale, Math.round(value * 100) / 100));
}

/**
 * Hook that adds two-finger pinch-to-zoom, trackpad Ctrl+wheel zoom, and
 * programmatic zoom/reset/fit helpers to a scrollable bracket viewport.
 *
 * @param containerRef - Scrollable viewport element ref
 * @param stageRef - Scaled inner stage element ref
 * @param options - Optional min/max/step bounds and change callback
 */
export function usePinchZoom(
  containerRef: Ref<HTMLElement | null>,
  stageRef: Ref<HTMLElement | null>,
  options: PinchZoomOptions = {},
) {
  const minScale = options.minScale ?? 0.35;
  const maxScale = options.maxScale ?? 2.0;
  const step = options.step ?? 0.15;

  const scale = ref<number>(1);
  const naturalWidth = ref<number>(0);
  const naturalHeight = ref<number>(0);

  let startPinchDist = 0;
  let startPinchScale = 1;
  let isPinching = false;
  let resizeObserver: ResizeObserver | null = null;

  function measureStage(): void {
    const stage = stageRef.value;
    if (!stage) return;
    naturalWidth.value = stage.scrollWidth;
    naturalHeight.value = stage.scrollHeight;
  }

  function applyScale(nextRaw: number, focalClientX?: number, focalClientY?: number): void {
    const next = clampZoomScale(nextRaw, minScale, maxScale);
    const prev = scale.value;
    if (next === prev) return;

    const container = containerRef.value;
    if (container && focalClientX !== undefined && focalClientY !== undefined) {
      const rect = container.getBoundingClientRect();
      const offsetX = focalClientX - rect.left;
      const offsetY = focalClientY - rect.top;
      const ratio = next / prev;
      const targetLeft = (container.scrollLeft + offsetX) * ratio - offsetX;
      const targetTop = (container.scrollTop + offsetY) * ratio - offsetY;
      scale.value = next;
      requestAnimationFrame(() => {
        container.scrollLeft = Math.max(0, targetLeft);
        container.scrollTop = Math.max(0, targetTop);
      });
    } else {
      scale.value = next;
    }

    options.onScaleChange?.(next);
  }

  function zoomIn(): void {
    const container = containerRef.value;
    if (container) {
      const rect = container.getBoundingClientRect();
      applyScale(scale.value + step, rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else {
      applyScale(scale.value + step);
    }
  }

  function zoomOut(): void {
    const container = containerRef.value;
    if (container) {
      const rect = container.getBoundingClientRect();
      applyScale(scale.value - step, rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else {
      applyScale(scale.value - step);
    }
  }

  function resetZoom(): void {
    applyScale(1);
  }

  function fitToView(): void {
    const container = containerRef.value;
    const stage = stageRef.value;
    if (!container || !stage) return;
    const stageW = stage.scrollWidth || naturalWidth.value;
    const stageH = stage.scrollHeight || naturalHeight.value;
    if (!stageW || !stageH) return;
    const fitW = (container.clientWidth - 16) / stageW;
    const fitH = (container.clientHeight - 16) / stageH;
    applyScale(Math.min(1, fitW, fitH));
    container.scrollLeft = 0;
    container.scrollTop = 0;
  }

  function handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 2) {
      isPinching = true;
      startPinchDist = getTouchDistance(e.touches[0], e.touches[1]);
      startPinchScale = scale.value;
    }
  }

  function handleTouchMove(e: TouchEvent): void {
    if (!isPinching || e.touches.length !== 2 || startPinchDist <= 0) return;
    e.preventDefault();
    const currentDist = getTouchDistance(e.touches[0], e.touches[1]);
    const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    applyScale(startPinchScale * (currentDist / startPinchDist), midX, midY);
  }

  function handleTouchEnd(e: TouchEvent): void {
    if (e.touches.length < 2) {
      isPinching = false;
      startPinchDist = 0;
    }
  }

  function handleWheel(e: WheelEvent): void {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.006;
    applyScale(scale.value + delta, e.clientX, e.clientY);
  }

  onMounted(() => {
    const container = containerRef.value;
    const stage = stageRef.value;
    measureStage();

    if (typeof ResizeObserver !== 'undefined' && stage) {
      resizeObserver = new ResizeObserver(() => measureStage());
      resizeObserver.observe(stage);
    }

    if (container) {
      container.addEventListener('touchstart', handleTouchStart, { passive: true });
      container.addEventListener('touchmove', handleTouchMove, { passive: false });
      container.addEventListener('touchend', handleTouchEnd, { passive: true });
      container.addEventListener('touchcancel', handleTouchEnd, { passive: true });
      container.addEventListener('wheel', handleWheel, { passive: false });
    }
  });

  onUnmounted(() => {
    resizeObserver?.disconnect();
    const container = containerRef.value;
    if (container) {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
      container.removeEventListener('wheel', handleWheel);
    }
  });

  return {
    scale,
    naturalWidth,
    naturalHeight,
    zoomIn,
    zoomOut,
    resetZoom,
    fitToView,
    measureStage,
  };
}
