# 🎬 Feature Walkthrough: Unrated Walk-in Bar Tournaments

> **Date**: 2026-10-19  
> **Milestone**: Phase 1 — Walk-in Bar Tournament Suite  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

Neighborhood bar tournaments and casual weekly opens rarely have pre-established FargoRate ratings or league numbers. Players walk in off the street, write their names on a bartender's pad, and expect a fast, fair, scratch race without confusing handicap calculations or cluttered card displays.

This release equips **TableRun** with a dedicated **Unrated Bar Tournament Suite**:
1. **🎲 Shuffle Draw (Blind Draw)**: 1-click randomized Round 1 bracket pairing (drawing numbers from a hat) with safety locks once matches start.
2. **🍺 Flat Race Mode**: Scratch tournament mode where all players race to the same score (e.g. Race to 3 or 5), completely suppressing FargoRate and APA Skill Level badges to deliver an uncluttered, room-wide legible bracket.
3. **📋 Quick Paste Sign-up List**: Bulk import walk-in names from notes or napkins in seconds via an expandable drawer and rapid string parser.

---

## 📸 Visual Guided Tour

### 1. The Clean, Uncluttered Flat Race Bracket
![Flat Race Bracket View](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/01_flat_race_bracket.png)

* **Zero Rating Clutter**: Notice how clean each [MatchCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MatchCard.vue) appears. There are no orange FargoRate tags (`[ 835 ]`) or awkward empty spaces.
* **Room-Wide Legibility**: High-contrast player names (`#1 Dave`, `#8 Johnny B`) and rack counts (`0`) stand out prominently so competitors can easily track their station from across a noisy room.
* **Active Status & Connectors**: Dynamic cyan Bezier curves trace player progression paths, while tables assigned via drag-and-drop render animated dashed pulses.

---

### 2. Tournament Rules: Flat Race vs. Handicapped
![Tournament Rules Mode Selector](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/02_tournament_rules_mode.png)

* **Director Selection**: In [TournamentRulesTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentRulesTab.vue), directors choose between:
  * **🍺 Flat Race (Unrated Bar Tourney)**: Walk-ins play equal scratch race. Zero ratings needed.
  * **🎯 Handicapped (Fargo / Skill Levels)**: Equalizer races based on FargoRate or APA skill levels.
* **Adaptive Form Fields**: Selecting Flat Race automatically strips rating input columns from the player roster interface.

---

### 3. Rapid Bulk Sign-up List Paste Drawer
![Paste Sign-up List Drawer](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/03_paste_signup_list.png)

* **Bartender Pad / Napkin Import**: Located directly on Tab 2 of [TournamentSetupModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentSetupModal.vue).
* **Instant Parsing**: The `parseRosterText` utility parses newline-separated or comma-separated names, automatically cleans whitespace, numbers seeds, and populates the registration roster in one click.
* **Minimalist Walk-in Input**: For single walk-in additions, a single input field (`Enter Walk-in Name... (Press Enter)`) enables rapid entry without ever touching the mouse.

---

### 4. 1-Click Blind Draw / Shuffle Draw
* **Header Control Deck**: A warm amber **`🎲 Shuffle Draw`** button is positioned right beside `+ New Tournament`.
* **Fisher-Yates Shuffle**: Re-seeds all players and re-computes the initial bracket tree while preserving table allocations and SVG flow lines.
* **Safety Lock**: Automatically disables as soon as any match in the tournament is completed, preventing accidental re-draws mid-event.

---

### 5. The Unified Hybrid: Option 5 Zen UI (1-Row Director Bar + Floating Shelf)
![Clean Zen Bracket View](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/05_zen_option5_clean.png)

* **52px Master Director Bar**: Replaced 3 stacked horizontal bars (which previously ate 330px+ of vertical space) with a single, unified 52px header. Hosts logo, tournament metadata badges, centered bracket switcher (`Winners` / `Losers` / `Finals`), Table Shelf toggle `[ ⊞ 4 Open • ]`, one-click `[ ⚡ Auto (4) ]` queue dispatcher, `[ 🎲 Shuffle ]`, `[ + New ]`, progress meter, and director overflow menu (`⋮`).
* **Zen Match Cards**: Height dropped 40% (from 135px to ~74px). Color-coded left status edge accents (`#10b981` Ready, `#06b6d4` In Match, `#475569` Final) provide immediate visual status without bulky card footers. The entire card is clickable to score and draggable to tables.
* **100% Vertical Canvas**: With top clutter eliminated, the bracket tree occupies the full viewport with smooth dynamic SVG connecting curves.

---

### 6. Floating Slide-Down Table Shelf
![Floating Table Shelf Open](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/06_zen_shelf_open.png)
![Zen Matches Assigned to Tables](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/07_zen_assigned_matches.png)

* **Teleported Drawer**: [TableAssignmentDock.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableAssignmentDock.vue) teleports directly to `<body>` as a floating glass shelf (`top: 52px; z-index: 95;`). When closed, it takes **0px** of layout space.
* **Instant Queue Pairing**: Clicking `[ ⚡ Auto-Assign Queue (4) ]` instantly allocates queued matches to free tables. Cards update with glowing cyan accents (`((•)) Table 2 (9ft)`) and animated dashed SVG paths.

---

### 7. Interactive Table Indicators & Allocator Quick View
![Unassigned Table Indicators in Bracket](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/08_zen_table_indicators.png)
![Table Quick View Modal in Allocator](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/10_table_quick_view_centered.png)
![Table Quick View Live Match Progression](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/11_table_quick_view_in_match.png)
![Assigned Table Pill in Bracket Card](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/13_bracket_table_assigned_pill.png)

* **Dual-Action Drag & Drop Workflow**:
  1. **Match Card Drag**: Picking up any ready match card automatically reveals the floating table shelf, providing immediate visual drop targets without requiring directors to open the shelf first.
  2. **Table Card Drag**: When the shelf is open, directors can drag any open table card directly down onto a ready match in the bracket tree.
* **Interactive Bracket Indicators**:
  * **Ready Matches**: Feature an emerald `[ + Table ? ]` pill in the micro-header. Clicking it expands the shelf and launches the **Table Quick View** with 1-click `[ ⚡ Assign ]` buttons for all queued matches.
  * **Assigned Matches**: Display a glowing cyan `((•)) Table 1 (9ft)` pill. Clicking it opens the table's live Quick View with direct scorekeeping, table relocation (`[ ⇄ Move Table ]`), and unassignment (`[ ✕ Release ]`).

---

## 🏛️ Architectural Blueprint

### Anti-God Component Compliance
To prevent monolithic components and maintain the **< 500 lines per file** strict standard, all large modals and control decks were decomposed into single-responsibility sub-components:

| File | Lines | Domain Responsibility |
| :--- | :---: | :--- |
| [TournamentSetupModal.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentSetupModal.vue) | 386 | Modal dialog orchestrator and launch triggers |
| [TournamentRulesTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentRulesTab.vue) | 183 | Format, discipline, race targets, and handicap mode |
| [PlayerRosterTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/PlayerRosterTab.vue) | 452 | Walk-in quick entry, paste drawer, and roster table |
| [VenueTablesTab.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/VenueTablesTab.vue) | 231 | Venue table inventory, sizes, and operational statuses |
| [TournamentControls.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) | 392 | 1-Row Master Director Bar (Logo, tabs, actions, meter) |
| [DirectorOverflowMenu.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue) | 194 | Preset tournaments, diagnostics, and reset menu |
| [TableAssignmentDock.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableAssignmentDock.vue) | 381 | Floating slide-down venue table shelf & drop zones |
| [TableQuickView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue) | 288 | Centered table quick-view modal (move, score, release, assign) |
| [MatchCard.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MatchCard.vue) | 404 | Broadcast-grade Zen match card with interactive table indicators |
| [BracketTree.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/BracketTree.vue) | 416 | Full-height bracket tree canvas with dynamic SVG connectors |
| [App.vue](file:///Users/thunda/Desktop/Development/TableRun/src/App.vue) | 60 | Clean root orchestrator mounting master bar & bracket tree |

### Single Source of Truth (SSOT)
* Canonical tournament state resides exclusively in [bracketStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts).
* Table assignments reside exclusively in [tableStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts).
* All state mutations persist locally to **Dexie.js IndexedDB** (`src/db/index.ts`).

---

## ✅ Verification & Quality Gates

- [x] **Automated Tests**: 17 / 17 unit tests passing (`npm test` via Vitest).
- [x] **Type Safety**: `npx vue-tsc -b` completes with 0 errors.
- [x] **Production Bundle**: `npm run build` compiles in 290ms (clean bundle).
- [x] **Anti-God Threshold**: All 31 source files strictly under 500 lines (maximum is 452 lines).
- [x] **Visual Parity**: Verified in Chrome DevTools MCP with table indicators, auto-revealing drag, and centered Quick View.
