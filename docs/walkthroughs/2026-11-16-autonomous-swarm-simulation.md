# 🎬 Feature Walkthrough: Autonomous Discrete-Event Swarm Simulator (`#swarm`)
> **Date**: 2026-11-16 · **Milestone**: v0.18.0 · **Status**: Verified ✅

## 🎯 Summary
Directors and developers need a way to watch, pause, step, and stress-test multi-venue tournament and league operations without staging physical tables or waiting in real time. The `#swarm` playground pairs a deterministic `Mulberry32` Discrete-Event Simulation (DES) engine with a **3-venue per-venue floorplan** (`Champ's Billiards & Sports Lounge`, `Rack 'Em Up Sports Bar`, `Cue Club Championship Lounge`), a 7-variation floating playback deck, a live `LIVE FEED` play-by-play ticker, and direct synchronization into TableRun's reactive Pinia stores (`bracketStore`, `tableStore`, `champsLeagueStore`, `ownerStore`, `displayStore`).

## 📸 Tour
### 1. Per-Venue Pool Hall Floorplan, Live Feed & 7-Variation Deck (`#swarm`)
![Per-venue #swarm floorplan with 3 venues, live table scores, live feed, and 7-format control deck](assets/swarm_01_floorplan_entry.png)
*Opening `#swarm` initializes an 11-table multi-venue fleet seeded at `42`, featuring per-venue status pills (`Champ's Billiards & Sports Lounge` `3 Tables`, `Rack 'Em Up Sports Bar` `4 Tables`, `Cue Club Championship Lounge` `4 Tables`), live room capacity (`6 / 64`), ambient acoustics (`49 dB QUIET`), `9ft Tournament` tables showing active player matchups (`Joshua Filler 0 – 1 Skyler Wood...`, `Jayson Shaw 0 – 1 Ko Pin Yi`, `Fednor Gorst 0 – 0 Eklent Kaci`), countdown shot clocks, cloth felt wear/speed meters, the `LIVE FEED` event strip, and the docked Control Deck (`0.25x`–`100x` speeds, `Monte Carlo (100)`, and 7 format variations).*

### 2. Split View: Live 2D Floorplan + Reactive Tournament Bracket (`SINGLE_ELIMINATION`)
![Split Floor and Live UI view showing table floorplan alongside live BracketTree progression](assets/swarm_02_stepping_and_speed.png)
*Switching to `Split: Floor + Live UI` displays the interactive pool hall floorplan side-by-side with TableRun's live [BracketTree.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/BracketTree.vue) component. Each rack event ticked by the DES advances match scores and table badges (`W1-M1` Table 1 `(9ft)`, `W1-M2` Table 2 `(9ft)`, `W1-M3` Table 3 `(9ft)`) in real time across `ROUND 1`, `ROUND 2`, and `WINNERS FINALS`.*

### 3. Split View: Live League Matrix Scoring (`CHAMPS_8BALL`)
![Split Floor and Live UI view running 8-Ball League with live ChampsMatrixView scoresheet](assets/swarm_05_league_split.png)
*Selecting the `League` chip (`CHAMPS_8BALL`) transitions the simulator into a 4-round `Rack 'Em Up (Home)` vs `Corner Hustlers (Away)` team league night (`Total Handicap: 22` vs `18`, `+4 / round` differential). As tables complete racks and acoustics climb (`67 dB MODERATE`), the right pane updates [ChampsMatrixView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue) live with round-by-round player scores (`Alex 10`, `Tony 2`, `Logan 10`, `Kyle 10`) and captain attestation checkpoints.*

### 4. Live Bar TV Kiosk Output (`BarTvDisplay`)
![Live Bar TV kiosk view at completion of 4-round Champ's 8-Ball League simulation](assets/swarm_06_live_tv.png)
*Switching to `Live Bar TV` streams the running simulation directly into [BarTvDisplay.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue) (`84` vs `85`, `ROUND 4 OF 4`, final `Table 1–3 (9ft)` cards, and `COMPLETED` virtual clock `00:00:29.102`), validating TV kiosk legibility and score rollups under simulated match completions.*

### 5. Entity Telemetry & Stats Inspector Drawer
![Slide-over Swarm Stats Inspector drawer displaying Table 1 telemetry](assets/swarm_03_stats_inspector.png)
*Tapping the expand/inspect trigger on any table card opens the glassmorphic `SwarmStatsInspector` modal drawer with four dedicated telemetry tabs (`Agent`, `Table`, `Format`, and `Monte Carlo`), displaying table dimensions (`9ft`), venue assignment (`v-primary`), cloth degradation (`100%`), cloth speed (`1`), and active fixture status.*

## 🏛️ Architecture
- **Stores & Live Composable Bridge**: [swarmStore.ts](file:///Users/thunda/Desktop/Development/TableRun/src/stores/swarmStore.ts) (`473` lines) holds the `SimulationContext`, `RealtimeRunner`, and `StepRunner` in `shallowRef` containers alongside reactive `liveTableMeta` and `liveActivityLog` telemetry; [useLiveVenueSwarm.ts](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useLiveVenueSwarm.ts) (`326` lines) synchronizes the 3-venue fleet and drives `bracketStore`, `tableStore`, `champsLeagueStore`, `ownerStore`, and `displayStore` from DES events (verified by [useLiveVenueSwarm.test.ts](file:///Users/thunda/Desktop/Development/TableRun/src/composables/__tests__/useLiveVenueSwarm.test.ts), `65` lines).
- **Components Extracted**: [SwarmPlaygroundView.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/swarm/SwarmPlaygroundView.vue) (`196` lines) orchestrates Watch Mode panes (`2D Floorplan`, `Split: Floor + Live UI`, `Live Bar TV`), `LIVE FEED`, [SwarmFloorVisualizer.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/swarm/SwarmFloorVisualizer.vue) (`366` lines), [SwarmControlDeck.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/swarm/SwarmControlDeck.vue) (`390` lines), and [SwarmStatsInspector.vue](file:///Users/thunda/Desktop/Development/TableRun/src/components/swarm/SwarmStatsInspector.vue) (`390` lines).
- **SSOT & Data Flow**: `#swarm` hash route in [App.vue](file:///Users/thunda/Desktop/Development/TableRun/src/App.vue) → `useLiveVenueSwarm` (`useSwarmStore` + venue/tournament/league stores) → `RealtimeRunner` / `StepRunner` tick → synced 2D Floorplan + live `BracketTree` / `ChampsMatrixView` / `BarTvDisplay`.

## ✅ Gates
- [x] Tests: `1386` passed across `111` files (`npm run test:fast --silent -- --reporter=dot --silent`, `1.88s`)
- [x] TypeScript: `npx vue-tsc -b` exited `0` (`VUE_TSC_OK`)
- [x] Component Size Gate: all Swarm `.vue` files `<= 390` lines (`<= 400` rule); `swarmStore.ts` `473` lines (`< 480`)
- [x] Browser verified: inspected at `1280×800` via Chrome DevTools MCP across `2D Floorplan`, `Split: Floor + Live UI` (`SINGLE_ELIMINATION` & `CHAMPS_8BALL`), and `Live Bar TV` (`CHAMPS_8BALL`) while live-streaming on `http://localhost:5173/#swarm`
