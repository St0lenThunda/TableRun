# 06 · Swarm Simulator & Internal Diagnostics *(Complete Edition Only)*

**Previous:** [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) · [Manual Index](./README.md)

> **Audience & Isolation Notice:** This chapter is exclusive to the **Complete Edition**. It documents the `#swarm` discrete-event simulator, `TvDiagnosticModal` telemetry, `DirectorOverflowMenu` test/demo toggles, factory dev-purge flows, and Vite dev-only LAN SSE endpoints. None of these tools are required for normal match-night venue operations.

---

## 1. `#swarm` Discrete-Event Pool Hall Simulator

![Swarm Simulator 2D Floorplan and Control Deck](./assets/screenshots/06-swarm-simulator.png)

Open **`<origin>/#swarm`** to launch `SwarmPlaygroundView.vue`—a seeded discrete-event simulator that stress-tests brackets, leagues, table bottlenecks, and late-night chops without touching live venue data. Tap **`Back to Tournament`** in the top bar to exit back to `#bracket` or `#landing`.

### Watch Modes & Live Activity Feed
- **`2D Floorplan`** (`SwarmFloorVisualizer`): Interactive top-down pool hall view with live table status, shooter positions, and queue flow.
- **`Split: Floor + Live UI`**: Side-by-side view pairing the 2D hall with live TableRun UI components (including `ChampsMatrixView` during league runs).
- **`Live Bar TV`**: Previews simulated match throughput directly inside the Bar TV broadcast layout.
- **`LIVE FEED`**: Real-time scrolling ticker capped at the latest 4 simulation events.

### Multi-Venue Fleet & Hall Environment
`useLiveVenueSwarm.ts` simulates up to 3 concurrent venues with realistic physical parameters (`Room Capacity`, `Ambient Acoustics` `45–85+ dB` 5-bar VU meter, and `Cloth Felt` wear % / speed):
1. **Primary / Active Venue** (up to `6` tables)
2. **`Rack 'Em Up Sports Bar`** (`4` tables: `7ft`/`8ft` bar boxes)
3. **`Cue Club Championship Lounge`** (`4` tables: `9ft`/`10ft` pro tables)

### 5 Agent Archetypes (`src/engine/swarm/agents/index.ts`)
| Archetype | Simulated Behaviors |
|---|---|
| **`PlayerAgent`** | FargoRate & APA skill levels, stamina decay, tilt probability, shot deliberation speed |
| **`CaptainAgent`** | Lineup ordering, co-captain dual approvals, mid-match substitutions |
| **`DirectorAgent`** | Table dispatch, shot clock enforcement, late-night chop evaluation |
| **`VenueOperatorAgent`** | Table open/close cadence, bar-tab/sponsor pacing, stick check-in simulation |
| **`SpectatorAgent`** | Portal traffic, QR scans, bracket refresh load |

---

## 2. Simulator Controls, Monte Carlo & Snapshot Timeline

### `SwarmControlDeck`
- **Transport**: **`Play`** / **`Pause`**, **`Step Forward`** (single discrete event), and two-tap **`Reset`** (first click enters **`Confirm?`** and auto-reverts after **`3.5s`** if not confirmed).
- **Speed Multipliers (`VALID_SPEED_MULTIPLIERS`)**: **`0.25x`**, **`0.5x`**, **`1x`**, **`2x`**, **`5x`**, **`10x`**, **`25x`**, **`50x`**, **`100x`**.
- **Deterministic PRNG Seed**: Displays numeric **`Seed`** (`100000`–`999999`) + **`Roll Random Seed`** for exact reproducible runs.
- **7 Supported Formats**:
  1. **`Single`** (`single_elimination`)
  2. **`Double`** (`double_elimination`)
  3. **`League`** (`champs_8ball`)
  4. **`9-Ball`** (`rotation_9ball`)
  5. **`10-Ball`** (`rotation_10ball`)
  6. **`Scotch`** (`scotch_doubles`)
  7. **`Calcutta`** (`calcutta`)

### `SwarmStatsInspector` & Monte Carlo Sweeps
- Tabs: **`Agent`**, **`Table`**, **`Format`**, and **`Monte Carlo`**.
- **Batch Sweeps**: Trigger **`Monte Carlo (100)`** from the deck or **`⚡ Run 100 Iterations`** / **`🚀 Run 1,000 Iterations`** inside the inspector to measure tournament runtime distributions and **Late-Night Chop Consensus**.
- **Distribution Table Nuance**: The section titled **`Match Duration Distribution Curve (7-Point)`** renders **6 columns** (**`Min`**, **`Mean`**, **`Median`**, **`P90`**, **`P95`**, **`StdDev`**)—the 7th computed field (`max`) is calculated in `DistributionCurve` (`types.ts`) without a dedicated column header.

### `SimulationSnapshotPanel` *(Unmounted Standalone Dev Component)* & Dexie Persistence
- **Unmounted Snapshot UI (`src/components/dev/SimulationSnapshotPanel.vue` + `src/composables/useSimulationSnapshots.ts`)**: `SimulationSnapshotPanel` (`Save Points`: `Save`, `Restore`, `Export`, `Import & Restore`, `Clear`) is an **unmounted standalone dev component/composable** that is not mounted in `SwarmPlaygroundView.vue` (`#swarm`) or any other route. When wired to a `SnapshotCapable` context, it manages an **in-memory** `SnapshotTimeline` with JSON text serialization (`exportEntry` / `importText`)—it does **not** persist to IndexedDB.
- **Dexie Simulator Stores (`src/stores/swarmPersistence.ts`)**: Dexie's **`simulations`** and **`simulationSnapshots`** object stores are managed separately by `src/stores/swarmPersistence.ts` (with an in-memory fallback for headless test runners).

---

## 3. Bar TV Telemetry & Diagnostics (`TvDiagnosticModal`)

Open `TvDiagnosticModal` by pressing **`D`** or clicking **`Diag`** inside `#display`, or via **`Display Telemetry & Diagnostics...`** in `#bracket`'s `DirectorOverflowMenu`:

### Telemetry Panels
- **Channel & Transport**: Active channel slug, source (`URL` / `Paired` / `Default`), Host LAN IP (`/api/sync/network-ip`), active sync mode (`SSE Stream` vs `HTTP Delta Poller`), and last update timestamp.
- **Tournament & Table Summary**: Active tournament ID, match count, and live table occupancy.
- **Display & Viewport**: Resolution tier (`COMPACT_720P` / `STANDARD_1080P` / `ULTRA_4K`), viewport dimensions, hardware buffer stats, plus interactive **browser-local overscan override buttons** (**`Auto`**, **`0% (Off)`**, **`2.5%`**, **`5.0%`**).
- **IndexedDB Cache Counts**: Live record totals for `Tournaments`, `Matches`, `Players`, and `Tables`.

### Diagnostic Actions
- **`Force Re-Sync`**: Triggers an immediate remote state pull from `/api/sync/state`.
- **`Copy Full JSON Report`**: Copies a redacted diagnostic snapshot to clipboard.
- **`Unlink / Re-Pair TV`**: Clears bound channel state and returns `#display` to `TvPairingScreen`.
- **`Purge Dev Data`**: Triggers the full browser wipe flow (see Section 5 below).

---

## 4. Director Testing & Simulation Controls (`DirectorOverflowMenu`)

Inside `#bracket`, `DirectorOverflowMenu` exposes two lab/testing groups alongside **`Display Telemetry & Diagnostics...`**:

1. **Simulated Network Toggle (`toggleSimulatedNetwork`)**:
   - Displays **`Online (IndexedDB Active)`** or **`Offline (Dexie Local Only)`** (`"Click to toggle offline/online mode test"`).
   - Dispatches synthetic browser `offline` / `online` events so QA operators can verify offline Dexie queueing and reconnect merging without turning off Wi-Fi.
2. **`DEMO & TEST SUITE` Accordion**:
   - **`Demo Sponsors & Ads: ON/OFF`** *(also exposed in `EventHubDropdown` as `Demo Preset Sponsors` and in `SponsorManagerModal` as `Demo Mode: ON/OFF`, `Load Demo Presets`, `Load Demo Sponsors`)*
   - **`Champ's League Demo Sheet`** (`createChampsPhotoDemoSheet()`)
   - **Quick Bracket Presets**: `30-Player Double Elim (Defaults)`, `16-Player Double Elim (8-Ball)`, `8-Player Double Elim (8-Ball)`, `8-Player Single Elim (8-Ball)`
   - *(On `#display` `TvPairingScreen`, **`Launch Demo Scoreboard`** seeds an 8-player Double Elim 8-Ball `raceTo: 3` tournament.)*

---

## 5. Factory Reset & Dev Data Purge Flows

Three entry points execute `purgeAllDevData` (`src/utils/devPurge.ts`), which clears **all 10 IndexedDB object stores** in `TableRunDB`, wipes **`localStorage`** and **`sessionStorage`**, and reloads the browser into a clean factory zero-state:

1. **Owner Security Tab (`#owner` → `Security & Backup`)**: **`Factory Reset & Dev Data Purge`** → **`Purge All Dev Data & Reset`** → `ConfirmModal` (**`Purge All Dev Data & Reset?`** / **`Wipe & Reset`**).
2. **TV Diagnostic Modal (`TvDiagnosticModal`)**: **`Purge Dev Data`** button → confirmation prompt.
3. **Browser Console One-Liner**: Run `window.__tablerun_purge()` (also bound to `globalThis.__tablerun_purge`).

> **Warning:** Dev-purge destroys **all** local tournaments, league sheets, stick identities (`localStorage`), and Owner CRM/financial records not backed up via `Download Complete JSON Backup`.

---

## 6. Vite Dev-Only Relay Endpoints vs. Netlify Production

`vite.config.ts` mounts two local relay endpoints under **both** `vite` dev (`configureServer`) and `vite preview` (`configurePreviewServer`, `vite.config.ts:199-205`) that behave differently in production (`netlify/functions/sync.ts`):

| Endpoint | Vite Local Dev / LAN Preview | Netlify Production (`sync.ts`) |
|---|---|---|
| **`GET /api/sync/stream?channel=<slug>`** | Active Server-Sent Events (SSE) push stream for sub-second LAN testing across phones and TVs | Returns **HTTP `501`**; clients automatically use Tier 3 HTTP Delta Polling (`1.5s` active / `6s` background) |
| **`GET /api/sync/network-ip`** | Discovers host LAN IPv4 address so local QR codes resolve cleanly on phones on the same Wi-Fi | Not used in production (public origin URL is used directly) |

---

**Previous:** [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) · [Manual Index](./README.md)
