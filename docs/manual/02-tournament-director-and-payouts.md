# 02 · Tournament Director & Payouts (`#bracket` & `#floor`)

**Previous:** [01 · Getting Started & Offline Sync](./01-getting-started-and-offline-sync.md) · [Manual Index](./README.md) · **Next:** [03 · Champ's League Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) · **Quick Card:** [Match Night Field Card](./field-card-match-night.md) ([HTML](./field-card-match-night.html))

---

## 1. 3-Step New Tournament Setup Wizard

Tap **`New`** in the Director header to open **`New Tournament Setup`**, a 3-step guided wizard (`TournamentSetupModal.vue`):

### Step `1. Rules & Format`
1. **Tournament Title**: Name shown on `#bracket`, `#player`, and `#display` Bar TV headers.
2. **Venue Broadcast Channel Slug**: Pre-generated `word-word-word-NN` room slug; tap **`New Slug`** to rotate to a fresh broadcast room.
3. **Rating & Handicap Mode**:
   - **`Flat Race (Unrated Bar Tourney)`** — Equal race-to for every player.
   - **`Handicapped (Fargo / Skill Levels)`** — Per-match race adjustments derived from player ratings.
4. **Bracket Format**:
   - **`True Double Elimination`** (`DOUBLE_ELIMINATION`) — Winners bracket, Losers bracket, and Finals (including true double-dip bracket reset if the Losers champion wins Set 1).
   - **`Single Elimination`** (`SINGLE_ELIMINATION`) — One-and-done knockout bracket.
   > **Format Accuracy Note:** `#bracket` supports **Single Elimination and True Double Elimination only**. Round-Robin 4-round team play lives in [`#league` (Chapter 03)](./03-champs-league-captains-and-scorebook.md); Swiss pairing is not part of `#bracket`.
5. **5 Disciplines**: **`8-Ball (Default)`**, **`9-Ball`**, **`10-Ball`**, **`Straight Pool (14.1)`**, **`One Pocket`**.
6. **Default Race-To**: `1`–`21` racks (default **`3`**).

### Step `2. Player Roster & Fees` (Strict Dues Guard)
- Add walk-ins individually, tap **`Paste Sign-up List`** for bulk clipboard entry, or populate quick counts (`8` / `16` / `30` slots).
- Toggle **`Track Financials & Prize Purse`** and pick an entry fee preset (**`$10` / `$20` / `$25` / `$50`** or custom amount).
- **Strict Dues Guard**: When financial tracking is active, launching the tournament is blocked (`"Cannot Start (<N> Dues Unpaid)"`) until every player is marked paid or you tap **`Mark All Paid ($<entryFee>)`** (which plays the cash-chink confirmation sound).

### Step `3. Venue Tables & Automation`
- Choose **`Automated Table Assignment (Recommended)`** (matches auto-dispatch as tables open) or **`Prompt When Table Opens (Manual)`**.
- Configure table inventory (`7ft Bar Box`, `8ft Home`, `9ft Pro`).
- Launch via **`Auto-Seed & Review`** (opens `PreFlightDrawModal` so you can tap-swap Round 1 pairings before lock) or **`Quick Launch`**.

---

## 2. Desktop Director Operations (`#bracket`)

![Tournament Director Desktop Bracket and Table Dock](./assets/screenshots/02-director-bracket-desktop.png)

### Header Controls & Bracket Views
- **Bracket Tabs (Double Elimination)**: Switch cleanly between **`Winners`**, **`Both`**, **`Losers`**, and **`Finals`**.
- **Top Control Strip**:
  - **`<N> Open`** — Opens/closes the `TableAssignmentDock` shelf.
  - **`Auto (<N>)` / `Queued (<N>)`** — Toggles automated dispatch or shows matches waiting for open tables.
  - **`Roster`** — Manage late check-ins, edit player ratings/fees, or mark forfeits.
  - **`Clock`** — Opens the `ShotClockModal` overlay.
  - **`TV`** — Switches the director's **own** current device into Fullscreen Bar TV Signage Mode (`#display`) via `displayStore.toggleTvMode(true)` (`TournamentControls.vue`). *(To pair an external overhead Bar TV, use **Overflow Menu → `Pair Bar TV Screen...`**, mobile **🎱 Menu → `Pair Bar TV`**, or the **`QR`** Share Modal.)*
  - **`QR`** — Displays scannable QR codes for `#player` and venue sharing (`QrShareModal`), including a shortcut to pair an overhead TV display.
  - **`Suites`** (`EventHubDropdown`) — Quick-switch to Champ's 8-Ball League (`#league`), Sponsorships, or Payouts.
  - **`Shuffle`** — Re-seeds or shuffles unstarted Round 1 matchups.
  - **`New`** — Opens the 3-step `New Tournament Setup` wizard.
- **Overflow Menu (`DirectorOverflowMenu`)**:
  - **`Pair Bar TV Screen...`** — Opens `TvPairingModal` to pair an external overhead Bar TV using its 6-digit `###-###` code (also available in the mobile **`🎱 Menu`** drawer as **`Pair Bar TV`** and inside **`QrShareModal`** via **`Need to pair an overhead TV display? Use 6-Digit Screen Code →`**).
  - **`Reset Tournament...`** — Resets the active bracket back to clean state behind the Creator PIN gate.
  - **`PRINTABLE COLLATERAL`** — Launches `/templates/printable-table-tents.html` (QR table tents & coasters) and `/templates/printable-td-scripts.html` (director announcements & rules scripts).

### `TableAssignmentDock` & `TableQuickView`
- **Assigning Matches**: Drag a ready match card onto an open table in the dock, or click **`Auto-Assign`** to fill all open tables with the highest-priority ready matches.
- **Live Table Popover (`TableQuickView`)**: Click any occupied table to increment/decrement racks (`+`/`-`), open **`Score`** to finalize the match, **`Move`** the match to another table, **`Free`** the table early, or launch **`Clock`**.

---

## 3. Mobile Floor Commander (`<768px` `#floor`)

![Mobile Floor Commander View](./assets/screenshots/02-director-floor-mobile.png)

On phones and narrow tablets (`<768px`), `#bracket` automatically adapts into **Floor Commander (`#floor`)** for one-handed poolside operation:
- **Mode Switcher**: Toggle **`Room Floor`** (default) or **`Bracket Tree`**.
- **Live Floor Metrics**: Top counters show **`In Match`**, **`Open Tables`**, and **`On Deck`**.
- **Touch-Safe Rack Controls**: Occupied table cards feature **`44px × 44px`** **`-` / `+`** rack steppers, **`30s Clock`**, **`Score / Finalize`**, and a release icon (`XCircle`) to free a table.
- **1-Tap Match Dispatch**: On any **`AVAILABLE`** table, tap **`Dispatch Match (<N> Waiting)`** → **`Assign`** to seat the next ready match without fragile drag-and-drop. All waiting matches remain visible in the **`On Deck / Waiting Queue`** below.

---

## 4. Official BCA/WPA Shot Clock (`Clock`)

Open **`Clock`** from the Director header or any table card (`ShotClockWidget.vue` / `useShotClock.ts`):

| Action | Button Label | Keyboard Hotkey | Behavior |
|---|---|---|---|
| **Start / Pause** | `Start` / `Pause` | `[Space]` | Starts or pauses countdown alongside the elapsed match stopwatch |
| **Reset to 30s** | `30s Shot` | `[R]` | Resets active shot clock to `30s` |
| **Reset to 60s** | `60s Break` | `[B]` or `[Shift+R]` | Resets clock to `60s` for opening break shots |
| **+30s Extension** | `+30s Ext` | `[E]` | Adds `30s` once per player per rack/match |
| **Audio Mute** | Speaker Icon | — | Silences Web Audio chimes while keeping visual/haptic alerts |

### Audio & Haptic Escalation
- **`> 10s` (Normal)**: Clean neutral countdown.
- **`<= 10s` (`10s Warning`)**: Amber state + `660Hz` chime + `60ms` haptic pulse.
- **`<= 5s` (`5s Urgent`)**: Red urgent state + `880Hz` pulse + `60ms` haptic pulse.
- **`0s` (`TIME FOUL`)**: Dual `160Hz + 220Hz` buzzer + `800ms` sustained vibration rumble.

---

## 5. Financials, Payout Ledger & Late-Night Chop

Open **`Financials & Payouts`** (`PayoutLedgerModal.vue`) to track every dollar collected and paid out:

- **Net Purse Formula**:
  `Net Purse = Gross Entry Fees + Added Money − (Green Fees + Admin %)`
- **Payout Templates (`Purse Setup`)**: **`Auto (Best Fit)`**, **`Top 2`**, **`Top 4`**, **`Top 8`**, **`Top 16`**.
- **Cash Bill Rounding**: Select **`$1 Exact`**, **`$5 Bills`**, or **`$10 Bills`**. Any fractional rounding breakage is automatically rolled upward to **`1st Place`** so the cash drawer balances to the dollar.
- **Late-Night Chop (`PayoutChopTab.vue`)**:
  - **`Equal Split (50/50 or N-Way)`**: Divides remaining prize pool evenly among remaining finalists.
  - **`Position-Weighted (Double Elim)`**: Splits **`62%`** to the undefeated **Winners Hot Seat** finalist and **`38%`** to the **Losers Challenger**.

---

## 6. Calcutta Auction Block

Run live pre-tournament auctions inside **`Calcutta Auction Block`** (`CalcuttaAuctioneerTab.vue` / `BiddingArena.vue`):
1. Step through **`LOT X OF N`** in seeded or shuffled order.
2. Tap quick bid increments (**`+$5`**, **`+$10`**, **`+$25`**, **`+$50`**, **`+$100`**) or **`Pass Lot (No Bids)`**.
3. Lock the winning bid (**`SOLD FOR $<bid>!`**) and assign the buyer name.
4. **50% Player Buy-Back Option**: Toggle **`Player Exercises 50% Buy-Back Right`** (`playerTook50`) when the auctioned player buys back half of their action at **`50%`** of the winning bid for **`50%`** payout equity.

---

## 7. Venue Ads & Sponsors (`Sponsors & Ad Assets...`)

Manage bar specials, cue-maker banners, and added-money sponsors inside `SponsorManagerModal.vue`:
- View active **`Sponsors (N)`** and click **`+ Add Sponsor`** to configure name, tagline, logo upload, promo code, and added-money attribution.
- Assign placement zones: **`ALL`**, **`TV_HEADER`**, **`TV_GRID_CARD`**, **`TV_TICKER`**, or **`PLAYER_PORTAL`**.
- Use **`Preview TV`** and **`Preview Portal`** to verify placement before match night starts.

---

## 8. Director Overflow Lab & Diagnostic Controls *(Complete Edition Only)*

> **Scope Notice:** The controls below exist in the `#bracket` UI for lab testing, telemetry, and preset seeding. They are documented here in the **Complete Edition** and omitted from the Live-Operations Edition.

1. **`Display Telemetry & Diagnostics...`** (`DirectorOverflowMenu.vue`): Opens `<TvDiagnosticModal />` directly from the Director desk to inspect channel sync health, viewport metrics, and IndexedDB counts (covered in full in [Chapter 06](./06-swarm-simulator-and-diagnostics.md#3-bar-tv-telemetry--diagnostics-tvdiagnosticmodal)).
2. **Simulated Network Toggle (`toggleSimulatedNetwork`)**: Toggles **`Online (IndexedDB Active)`** ↔ **`Offline (Dexie Local Only)`** (`"Click to toggle offline/online mode test"`) by dispatching synthetic browser `online`/`offline` events to test offline resilience without disabling device Wi-Fi.
3. **`DEMO & TEST SUITE` Accordion**:
   - **`Demo Sponsors & Ads: ON/OFF`**
   - **`Champ's League Demo Sheet`** — Loads `createChampsPhotoDemoSheet()` into `#league`.
   - **Quick Bracket Presets**: `30-Player Double Elim (Defaults)`, `16-Player Double Elim (8-Ball)`, `8-Player Double Elim (8-Ball)`, `8-Player Single Elim (8-Ball)`.
4. **Sponsor & Suites Demo Switches**: `SponsorManagerModal` includes **`Demo Mode: ON/OFF`**, **`Load Demo Presets`**, and **`Load Demo Sponsors`**; `EventHubDropdown` exposes **`Demo Preset Sponsors` (`ON`/`OFF`)**.

---

## 9. Bracket Pinch-Zoom & Dynamic Table Scaling (`v0.25.0`)

- **Pinch-Zoom & Pan (`#bracket`)**: Pinch with two fingers (or hold `Ctrl`/`Cmd` + scroll on desktop) to zoom between **`40%`** and **`200%`**, drag with one finger to pan across large 16–32+ player brackets, and tap **`-`**, **`%` (Reset)**, or **`+`** in the floating `BracketZoomControls` bar.
- **Mid-Tournament Table Add & Remove (`TableAssignmentDock`)**:
  - Tap **`+ Add Table`** at any point during competition to add the next numbered physical table (`Table 4`, `Table 5`, etc.). When **`Auto-Assign`** is `ON`, TableRun immediately dispatches the next queued `READY` match; when `OFF`, it opens the assignment prompt.
  - Tap the trash icon on an unneeded table (minimum 1 table) to remove it. Any active match on that table safely returns to `READY` and auto-assigns to another open table if available.

---

**Previous:** [01 · Getting Started & Offline Sync](./01-getting-started-and-offline-sync.md) · **Next:** [03 · Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md)
