# 🏆 TableRun Walkthrough: Simultaneous Dual-Lane Double Elimination Bracket & Ambient Focus Glow

**Date**: 2026-10-27  
**Version**: `v0.9.0`  
**Status**: Completed & Verified ✅  

---

## 🎯 Executive Summary

In competitive pool tournaments, the Double Elimination bracket is the standard format. However, viewing both the **Winners** and **Losers** brackets on mobile screens has historically forced users to constantly switch tabs or lose context of player progression across loser drops.

Following an architectural brainstorm and user design selection, TableRun delivers the **Option 3 Hybrid Architecture**:
1. **Floating Sub-Bracket Navigation Dock (`SubBracketPills.vue`)**:
   - Pinned mobile pill controller featuring 4 tactile touch targets (`Winners`, `Both`, `Losers`, `Finals`) with live round badges and `≥ 44×44px` touch targets.
2. **Dual-Lane Simultaneous Canvas (`DualBracketLanes.vue`)**:
   - Stacks the Winners and Losers brackets vertically with independent horizontal pan/scroll containers.
   - Includes illuminated section headers with round counts and 1-tap `Solo` zoom controls.
3. **Ambient Focus Glow & High-Contrast Legibility Engine**:
   - Tapping either lane dynamically illuminates it with an ambient neon focus glow (`#06b6d4` Cyan for Winners, `#f59e0b` Amber for Losers).
   - Solved the dimming legibility trap by locking subdued lane opacity at `0.88`, boosting match card empty slots to `0.75`, and elevating SVG connector paths to `0.65` opacity with dedicated color gradients.
4. **Resilient Direct `#bracket` URL Routing**:
   - Visiting `http://<ip>:5173/#bracket` explicitly sets `mobileDirectorMode` to `'BRACKET'`.
   - Direct visits without local database state automatically seed an 8-player Double Elimination tournament so the bracket is interactive immediately.

---

## 🏗️ Architectural Topology

```mermaid
graph TD
    subgraph "Navigation Layer"
        Pills["SubBracketPills.vue\n[ Winners | Both | Losers | Finals ]"]
        Header["TournamentControls.vue\nDesktop Segmented Switcher"]
    end

    subgraph "State Management (bracketStore.ts)"
        TabState["activeBracketTab\n'WINNERS' | 'BOTH' | 'LOSERS' | 'FINALS'"]
    end

    subgraph "Canvas Presentation"
        Tree["BracketTree.vue"]
        Dual["DualBracketLanes.vue\n(activeBracketTab === 'BOTH')"]
        WL["Winners Bracket Lane\nCyan Ambient Glow + Solo Button"]
        LL["Losers Bracket Lane\nAmber Ambient Glow + Solo Button"]
        Finals["Grand Finals Arena\n(activeBracketTab === 'FINALS')"]
    end

    Pills --> TabState
    Header --> TabState
    TabState --> Tree
    Tree -->|BOTH| Dual
    Dual --> WL
    Dual --> LL
    Tree -->|FINALS| Finals
```

---

## 🔬 Component Breakdown & Metrics

| Component / Utility | Lines of Code | Role & Function |
| :--- | :--- | :--- |
| [`SubBracketPills.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/SubBracketPills.vue) | 204 lines | Floating glassmorphic mobile navigation pills with round counts and `≥ 44px` touch targets. |
| [`DualBracketLanes.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DualBracketLanes.vue) | 416 lines | Stacked dual bracket canvas with lane focus, solo toggles, and ambient neon glow. |
| [`BracketTree.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/BracketTree.vue) | 460 lines | Knockout tree orchestrator with responsive CSS dock media queries and SVG connector overlay. |
| [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) | 478 lines | Top navigation header with responsive segmented controls and tournament operations. |
| [`bracketStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts) | 498 lines | Single source of truth for `activeBracketTab`, tournament seeding, and notifications. |
| [`displayStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/displayStore.ts) | 319 lines | Viewport width tracking, TV/Player mode routes, and direct `#bracket` mobile routing. |

---

## 🧪 Verification & Test Results

- **Unit Tests**: `dualBracket.test.ts` verifies:
  - Defaulting to `'WINNERS'` tab on tournament initialization.
  - Tab state transitions across `'WINNERS'`, `'BOTH'`, `'LOSERS'`, and `'FINALS'`.
  - Rendering 2 distinct `.bracket-lane` containers when `'BOTH'` is selected.
  - Rendering lane headers with correct round counts (`3 Rounds` for Winners, `4 Rounds` for Losers).
- **Full Test Suite**: 212 / 212 unit tests passing cleanly across 31 test suites (`npm test`).
- **Type Checking**: Clean run with zero errors (`npx vue-tsc -b`).
- **Production Build**: Built in 604ms (`npm run build`).
