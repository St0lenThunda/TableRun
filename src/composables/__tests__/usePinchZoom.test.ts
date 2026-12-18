/**
 * @file usePinchZoom.test.ts
 * @description Unit tests for pinch/zoom math helpers and zoom controls.
 */

import { describe, it, expect } from 'vitest';
import { ref } from 'vue';
import { clampZoomScale, getTouchDistance, usePinchZoom } from '../usePinchZoom';

describe('usePinchZoom helpers', () => {
  it('computes Euclidean distance between two touch points', () => {
    const dist = getTouchDistance({ clientX: 0, clientY: 0 }, { clientX: 30, clientY: 40 });
    expect(dist).toBe(50);
  });

  it('clamps zoom scale cleanly between minScale and maxScale', () => {
    expect(clampZoomScale(0.1)).toBe(0.35);
    expect(clampZoomScale(3.5)).toBe(2.0);
    expect(clampZoomScale(1.154)).toBe(1.15);
    expect(clampZoomScale(Number.NaN)).toBe(1);
  });

  it('supports zoomIn, zoomOut, and resetZoom within bounds', () => {
    const containerRef = ref<HTMLElement | null>(null);
    const stageRef = ref<HTMLElement | null>(null);
    const { scale, zoomIn, zoomOut, resetZoom } = usePinchZoom(containerRef, stageRef);

    expect(scale.value).toBe(1);
    zoomIn();
    expect(scale.value).toBe(1.15);
    zoomOut();
    expect(scale.value).toBe(1);
    zoomOut();
    expect(scale.value).toBe(0.85);
    resetZoom();
    expect(scale.value).toBe(1);
  });
});
