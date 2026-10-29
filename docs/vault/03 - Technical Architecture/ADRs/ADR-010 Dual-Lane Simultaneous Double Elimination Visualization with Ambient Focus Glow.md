# ADR-010: Dual-Lane Simultaneous Double Elimination Visualization with Ambient Focus Glow

**Status**: Accepted · **Date**: 2026-10-27

## Context
Double Elimination tournaments are the golden standard in competitive cue-sports (BCA, APA, WPA, USAPL). However, visualizing both the Winners and Losers brackets on handheld smartphones, tablets, and mobile director kiosks presents significant UI/UX challenges:
1. **The Mobile Viewport Truncation**:
   - The Losers bracket contains twice as many rounds as the Winners bracket and requires complex crossover drops from defeated players in Winners rounds.
   - Traditional desktop tournament software handles this by placing the Losers bracket off-screen, forcing players and directors to navigate across tabs or pan hundreds of viewport pixels.
   - On mobile devices (`< 768px`), users could not see where a player was placed in the Losers bracket while examining the Winners bracket, leading to confusion during tournament operations.
2. **The "Dimming / Low Legibility" Usability Trap**:
   - Initial attempts to display both brackets simultaneously attempted aggressive opacity reduction (subduing the inactive lane to 0.45 opacity with blur and desaturation).
   - This compounded with existing slot transparency (0.35 opacity on empty match rows) and subdued connector lines (0.22 opacity), causing empty rows, names, and connectors to virtually disappear (effective contrast ratio below 1.5:1), failing WCAG AA legibility standards.
3. **Touch Targets and Mode Routing**:
   - Directors navigating to `/#bracket` on mobile viewports were inadvertently defaulted to the Floor view rather than the visual bracket tree, obscuring the new bracket features.

---

## Decision

We enacted the **Option 3 Hybrid Architecture: 3-Way Mode Switcher with Dual Stacked Lanes & Ambient Focus Glow**:

1. **Floating Sub-Bracket Navigation Dock (`SubBracketPills.vue`)**:
   - Created a mobile glassmorphic floating pill controller fixed at the top of the bracket canvas.
   - Provides 4 tactile touch targets (`≥ 44×44px` per WCAG Touch Target standard):
     - **Winners**: Solo display of the Winners bracket with Cyan glow accent (`#06b6d4`).
     - **Both**: Simultaneous dual-canvas display with stacked Winners and Losers lanes.
     - **Losers**: Solo display of the Losers bracket with Amber glow accent (`#f59e0b`).
     - **Finals**: Grand Finals and True Finals championship arena with Gold trophy badge.
   - Includes real-time round counts on each pill (e.g. `3` rounds for Winners, `4` for Losers).
   - Responsive CSS media queries (`@media (max-width: 768px)`) ensure instant display on mobile viewports while yielding to the desktop segmented control on wider viewports.

2. **Simultaneous Dual-Lane Canvas (`DualBracketLanes.vue`)**:
   - When **Both** is active, renders `<DualBracketLanes>`, stacking the Winners and Losers brackets vertically with independent horizontal pan/scroll containers.
   - Each lane features an integrated status banner:
     - **Winners**: Cyan pill badge, round count, and 1-tap `Solo` zoom button.
     - **Losers**: Amber pill badge, round count, and 1-tap `Solo` zoom button.
   - Between the lanes sits an illuminated divider: `DOUBLE ELIMINATION DUAL CANVAS`.

3. **Ambient Focus Glow & High-Contrast Legibility Engine**:
   - Tapping either lane shifts focus (`BALANCED`, `WINNERS`, or `LOSERS`).
   - The focused lane gains an ambient neon focus glow (`box-shadow: 0 0 28px rgba(6, 182, 212, 0.22)` for Winners; `rgba(245, 158, 11, 0.22)` for Losers).
   - The subdued lane retains high contrast:
     - Opacity is locked at **`0.88`** (raised from `0.45`), with zero desaturation or blur.
     - MatchCard empty/pending slots are raised to **`0.75`** opacity (up from `0.35`).
     - Connector SVG lines use elevated opacity (**`0.65`** up from `0.22`) and distinct color gradients (`#winnersGrad` cyan and `#losersGrad` amber).

4. **Resilient Route Navigation (`displayStore.ts`, `App.vue`)**:
   - Explicit URL hash `#bracket` automatically routes mobile director mode to `'BRACKET'`, ensuring direct links open the visual tree rather than the floor table view.
   - Direct visits to `/#bracket` without existing tournament state auto-seed an 8-player Double Elimination demo tournament so viewers are never stranded on blank views.

---

## Consequences

- **Pros**:
  - Directors and players can see the entire double-elimination state at a glance on any smartphone or tablet.
  - Zero lag: CSS media queries handle transitions across breakpoints dynamically.
  - Full legibility: All names, seeds, scores, and connector paths meet WCAG AA contrast requirements.
  - Anti-God Component compliance: Separated logic into `DualBracketLanes.vue` (416 lines), `SubBracketPills.vue` (204 lines), and `BracketTree.vue` (460 lines), keeping every component strictly `< 500 lines`.
- **Cons / Mitigations**:
  - Dual lanes require vertical screen space on mobile phones; mitigated by independent lane horizontal scrolling and 1-tap `Solo` buttons to zoom in immediately when needed.
