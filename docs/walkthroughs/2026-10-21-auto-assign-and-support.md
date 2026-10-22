# 🎬 Feature Walkthrough: Auto-Assign Default, 30-Player Demo & Help/Support

> **Date**: 2026-10-21  
> **Milestone**: Phase 2 — Multi-Display Ecosystem & Smart Allocation  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

In fast-paced, high-volume pool halls and tavern tournaments, table downtime ("dead tables") wastes money, delays schedules, and frustrates players. Previously, tournament directors had to manually click "Auto" or drag matches to tables after every finished rack.

This release equips **TableRun** with an event-driven **Smart Table Allocation Engine**, a 30-player tournament preset, and an integrated **Diagnostic Support System**:
1. **⚡ Auto-Assign Tables by Default**: Open tables are automatically paired with ready matches the millisecond a match finishes or a tournament launches ([`ADR-004`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md)).
2. **👥 30-Player Double Elimination Demo Preset**: Instant full-field bracket demonstration with 32 registered pro names and automatic Round 1 `BYE` handling.
3. **🆘 Help & Support Flow with Telemetry Diagnostics**: 1-click support modal generating auto-attached tournament diagnostics, directing queries to `antonio.moses79+tablerunsupport@gmail.com`.

---

## 📸 Visual Guided Tour

### 1. Director Overflow Menu & Auto-Assign Switch
![Director Overflow Menu](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/14_auto_assign_director_menu.png)

* **Default-ON Master Switch**: In [DirectorOverflowMenu.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue), the `⚡ Auto-Assign Tables` toggle is set to **ON** by default with an emerald status indicator.
* **Persistent Preference**: Toggling Auto-Assign OFF immediately writes to `localStorage.getItem('tablerun_auto_assign')`, ensuring director preferences survive page reloads and browser restarts.
* **1-Click 30-Player Preset**: Located directly in the menu deck, allowing directors to load realistic multi-round brackets in seconds.

---

### 2. Auto-Assigned Tables & Active Allocator Shelf
![Live Bracket with Auto-Assigned Tables](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/16_table_shelf_auto_assigned.png)

* **Seamless Table Allocation**: Notice how Table 1 through Table 4 are automatically placed into `IN_MATCH` status. Match cards display clear emerald table pills (`Table 1`, `Table 2`, etc.).
* **Zero Director Clicks**: When match `W1-M1` completes, Table 1 is immediately liberated and the next waiting match from the `readyQueue` is placed on it without human intervention.
* **Re-entrancy Guarded**: Operates under an internal mutex (`isAutoAssigning`) to prevent cascading event storms when match updates trigger Vue watchers.

---

### 3. Integrated Help & Support Telemetry Modal
![Help & Support Modal with Diagnostics Card](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/15_help_support_diagnostics.png)

* **Tournament Diagnostics Card**: Displays real-time tournament telemetry—active tournament ID, match counts, registered player counts, active queue size, and sync status.
* **Pre-Formatted Mailto Link**: The **Email Support** button auto-populates a support email to `antonio.moses79+tablerunsupport@gmail.com` with the diagnostic JSON payload pre-attached in the body.
* **Quick Copy Diagnostics**: Enables directors in noisy rooms to copy system state to their clipboard for instant text or email dispatch.

---

## 🏛️ Architectural Blueprint

- **State Management & Watchers**:
  - [`tableStore.ts:L241-L290`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L241-L290): Deep reactive watcher on `bracketStore.matches` detecting finished matches (`COMPLETED` or `BYE`) and auto-liberating tables.
  - [`tableStore.ts:L298-L309`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L298-L309): Secondary watcher on `activeTournament.id` filling open tables on initial tournament creation or restoration.
  - [`tableStore.ts:L232`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L232): `isAutoAssigning` mutex preventing re-entrancy loops.
- **Component Decomposition**:
  - [`DirectorOverflowMenu.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue) (225 lines): Houses menu triggers, preset chips, and auto-assign toggles.
  - [`HelpSupportModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/HelpSupportModal.vue) (234 lines): Clean modal overlay for support queries.
  - [`TournamentDiagnosticsCard.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/TournamentDiagnosticsCard.vue) (178 lines): Dedicated sub-component rendering live system health telemetry.
- **Roster & Demo Presets**:
  - [`demoPlayers.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/demoPlayers.ts): 32-player pro roster (`DEFAULT_30_DEMO_PLAYERS`).
  - [`PlayerRosterTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/PlayerRosterTab.vue): Added rapid-load chips (`8 / 16 / 30 Names`).

---

## ✅ Verification & Quality Gates

- [x] **Unit Tests**: 84/84 tests passing across 12 test suites (covering default-on auto-assign, queue re-fill, and 30-player brackets with 2 BYEs).
- [x] **Type Safety**: `vue-tsc -b` passed with 0 errors.
- [x] **Anti-God Component Rule**: All touched files strictly < 400 lines (threshold 500 lines).
- [x] **Browser Verified**: Captured live screenshots via Chrome DevTools MCP and browser automation.
