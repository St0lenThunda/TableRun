# ADR-028: Bracket Pinch-Zoom, Pan Viewport & Transform-Aware SVG Connectors

**Date**: 2026-12-18  
**Status**: Accepted  
**Related**: ADR-010, ADR-018  

## Context
Large double-elimination brackets (16 to 32+ players) exceed mobile and tablet viewport dimensions in both axes. Poolside directors and players inspecting brackets on phones need smooth two-finger pinch-zoom, single-finger pan, and accessible zoom controls without distorting SVG progression lines.

## Decision
1. **Composable Zoom & Pan Controller (`src/composables/usePinchZoom.ts`)**: Manage `scale` (`0.4`–`2.0`), `translateX`, and `translateY` using Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) and wheel/trackpad pinch gestures (`ctrlKey` / `metaKey`), keeping all touch targets `>= 44×44px`.
2. **Transform-Aware SVG Connector Calibration (`src/composables/useBracketConnectors.ts`)**: Divide `getBoundingClientRect()` deltas by the active `scale` factor so cubic Bezier progression curves align accurately with match cards at any zoom level.
3. **Floating Poolside Zoom Controls (`src/components/bracket/BracketZoomControls.vue`)**: Render `-`, percentage readout/reset, and `+` buttons inside `BracketTree.vue` with `touch-action: none` on the interactive viewport.

## Rationale
- Pointer-event pinch/pan avoids external gesture library overhead and works 100% offline.
- Dividing DOM rect measurements by `scale` preserves exact connector alignment without rebuilding SVG paths in CSS pixels manually.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Native Pointer Events + `scale` rect normalization** (Chosen) | Zero dependencies; works on mobile touch and desktop trackpads | Requires dividing DOM deltas by active `scale` | Low |
| **Browser native CSS `zoom` property** | Auto-scales layout rects | Inconsistent across Safari/Firefox; triggers full layout reflow on every frame | Medium |

## Consequences
- **Positive**: Directors can inspect full 32-player brackets with one-handed pan and two-finger pinch-zoom.
- **Negative**: `BracketTree.vue` containers must keep `touch-action: none` on the zoom canvas to prevent browser double-tap zoom conflicts.

## Impact
- `src/composables/usePinchZoom.ts`
- `src/composables/__tests__/usePinchZoom.test.ts`
- `src/composables/useBracketConnectors.ts`
- `src/components/bracket/BracketZoomControls.vue`
- `src/components/bracket/BracketTree.vue`
- `src/components/bracket/bracketTree.css`
