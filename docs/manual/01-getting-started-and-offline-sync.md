# 01 · Getting Started, Architecture & Offline-First Sync

[Manual Index](./README.md) · **Next:** [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) · [Match Night Field Card](./field-card-match-night.md)

---

## 1. Suite Overview & Surface Routing

TableRun (`v0.19.0`) is a single-page Vue 3 + TypeScript PWA built for pool halls with unreliable Wi-Fi. Every view is selected by URL hash and evaluated in **strict precedence order** (`src/App.vue` and `src/stores/displayStore.ts`):

| Priority | Hash / Condition | Mounted View / Behavior |
|---|---|---|
| 1 | `#owner` or `#admin` | `OwnerAdminView` behind the 4-digit `OwnerPinModal` gate |
| 2 | `#display` | `BarTvDisplay` (Bar TV kiosk, pairing screen, or stick claim/lock overlay) |
| 3 | `#player` | `PlayerPortalView` (QR/slug join, live match finder, continuous haptic pager) |
| 4 | `#swarm` | `SwarmPlaygroundView` (multi-venue discrete-event simulator — see [Chapter 06](./06-swarm-simulator-and-diagnostics.md)) |
| 5 | `#landing`, `#about`, empty hash, or no active tournament | `LandingPageView` (marketing hero, 5-mode playground, Suite launch CTAs) |
| 6 | `#floor` (viewport `<768px`) or `#bracket` | `MobileDirectorFloorView` (`<768px` Floor Commander) or desktop `BracketTree` |

### Deep-Link Parameters & Guards
- **`#league` Overlay Gate**: Navigating to `#league` opens `ChampsLeagueModal` on top of the Suite **only** if the active venue passes `evaluateVenueLeagueEntitlement` (Owner authenticated, `Champ's North Sanctuary` exempt, or commercial venue with `leagueEnabled === true` and status `ACTIVE`, `TRIAL`, or `LIFETIME`). Unentitled visitors see `"League Night Suite requires an active Venue League License."` and `#league` is stripped from the URL.
- **Cold-Boot `#bracket` Behavior**: If `#bracket` loads with neither a local Dexie tournament nor a remote channel snapshot, TableRun automatically seeds an 8-player Double Elimination 8-Ball (`raceTo: 3`) tournament so the board is immediately operable.
- **URL Query Parameters**:
  - `?channel=<slug>`: Binds the device to a specific broadcast channel slug.
  - `?feed=league|tournament|tourney` (search or hash query): Selects the active `#display` feed.
  - `?pair=XXXXXX` (search or hash query): Auto-claims a waiting 6-digit Bar TV pairing code and strips `?pair=` via `history.replaceState`.
  - `?claim=TR-STICK-###`: Opens `#owner` directly into `OwnerStickClaimModal` after PIN unlock and strips `?claim=`.
  - `/?stick=TR-STICK-###&k=<stickKey>#display`: First-boot stick flash URL; persists identity to `localStorage` and immediately strips `stick` and `k` from the address bar.

---

## 2. Offline-First Local Storage (IndexedDB via Dexie.js)

Local IndexedDB is the **Single Source of Truth** (`TableRunDB`, `version(4)` in `src/db/index.ts`). All match scoring, table assignments, shot clock runs, and dues entries work with zero internet connection across **10 object stores**:

| Category | Object Store | What It Stores |
|---|---|---|
| **Live Tournament & Venue** | `tournaments` | Active and historical bracket configurations, rules, payouts, Calcutta lots |
| **Live Tournament & Venue** | `players` | Roster profiles, handicaps/Fargo ratings, entry-fee payment flags |
| **Live Tournament & Venue** | `matches` | Bracket slots, rack scores, winners/losers links, table assignments |
| **Live Tournament & Venue** | `billiardTables` | Venue table inventory (`6` default seeded tables `tbl-1`–`tbl-6`), sizes (`7ft`/`8ft`/`9ft`), status |
| **Live Tournament & Venue** | `venues` | Venue metadata, league entitlement status (`Champ's Billiards & Sports Lounge` seeded by default) |
| **Fleet & Back-Office** | `hardwareDevices` | Provisioned `TR-STICK-###` media sticks (`TR-STICK-001`–`004` seeded), lease timestamps, overscan/feed config |
| **Fleet & Back-Office** | `ownerFinancials` | SaaS billing, hardware kit fees, TD/League admin revenue, ad splits |
| **Champ's League** | `leagueMatchSheets` | 4-round team scoresheets, lineups, signatures, audit logs, cash dues records |
| **Simulator (Complete Only)** | `simulations` | `#swarm` discrete-event run configurations and summaries |
| **Simulator (Complete Only)** | `simulationSnapshots` | Saved `#swarm` simulation snapshots persisted by `swarmPersistence.ts` |

> **Security Isolation:** `venues`, `hardwareDevices`, and `ownerFinancials` are strictly local to the Owner/Admin device and are never included in public tournament or spectator sync payloads.

---

## 3. Real-Time Cross-Device Sync & Netlify Blobs

When devices are online or sharing a local browser context, `src/services/syncService.ts` synchronizes state defensively across three tiers without overwriting in-flight local edits:

1. **Tier 1 — Same-Device Instant Bus (`BroadcastChannel('tablerun_sync')`)**: Instant zero-network synchronization across tabs or PWA windows on the same device.
2. **Tier 2 — LAN SSE Stream (`EventSource('/api/sync/stream?channel=...')`)**: Mounted by Vite under both `vite` dev (`configureServer`) and `vite preview` (`configurePreviewServer`, `vite.config.ts`) for sub-second LAN push updates alongside `/api/sync/network-ip`. In Netlify production, `/api/sync/stream` returns HTTP `501` and clients seamlessly rely on Tier 3 (see [Chapter 06](./06-swarm-simulator-and-diagnostics.md#6-vite-dev-only-relay-endpoints-vs-netlify-production)).
3. **Tier 3 — Cloud HTTP Delta Polling & Debounced Publish**:
   - **Reads (`GET /api/sync/state?channel=<slug>&since=<ts>`)**: Polls every **`1,500ms`** while the tab is visible and slows to **`6,000ms`** when backgrounded (`document.hidden`).
   - **Writes (`POST /api/sync/publish`)**: Batches rapid rack taps with a **`60ms` debounce** before pushing updates.
   - **Persistence (`netlify/functions/sync.ts`)**: Backed by Netlify Blobs store `tablerun_sync` (`consistency: 'strong'`) with an in-memory fallback for transient local runs.

---

## 4. Channel Security (TOFU Write Keys & PIN Lockout)

TableRun separates public read access (players, spectators, Bar TVs) from authenticated write authority (Directors and Co-Captains):

- **Cue-Sports Channel Slugs**: Generated slugs follow `word-word-word-NN` (`CUE_SLUG_PATTERN`: 3 lowercase words plus 2–4 digits). Opening `#league` automatically converges onto the shared league room **`champs-billiards-8ball`** unless overridden by `?channel=<slug>`.
- **TOFU 256-Bit Write Keys**: When a Director creates a tournament channel, the device generates a random 256-bit `<channelSecret>` (`CHANNEL_SECRET_BYTES = 32`) on Trust-On-First-Use (TOFU) and authenticates publishes via `Authorization: Bearer <channelSecret>`.
- **Public Secret Stripping**: Every server read passes through `toPublicTournament()`, which strips `creatorPin` and `creatorToken` and sets `creatorLocked: true` so spectators never receive write credentials.
- **PIN Claim & Brute-Force Lockout (`POST /api/sync/claim`)**: A second Director device claims write control by submitting the tournament Creator PIN. The server hashes `<channel>:<pin>` with SHA-256 and compares via constant-time `timingSafeEqual`. **`5` failed claim attempts** trigger a **`15-minute` lockout** (`CLAIM_LOCKOUT_MS`, HTTP `429`).
- **Multi-Captain Defensive Merge (`#league`)**: Co-captains on separate phones sync to `champs-billiards-8ball` using independent per-side timestamps (`homeSideUpdatedAt` and `awaySideUpdatedAt`) via `mergeTwoSheetsBySide`, protecting active keypad input on `ChampsQuickScoreDrawer` and open historical sheet reviews.

---

## 5. Landing & Suite Entry (`#landing`)

![TableRun Landing Hero and Interactive Playground](./assets/screenshots/01-landing-hero-playground.png)

> **Release Badge Note:** The `#landing` top badge and hero chip currently display **`v0.14`** / **`v0.14.0`**, while the running Suite codebase and `package.json` release version is **`v0.19.0`**.

### Header & Suite Launch CTAs
- **Top Navigation Links**: `Features`, `How It Works`, `Compare`, `Pricing`, `Specs`, `FAQ`.
- **Direct Launch CTAs**:
  - **`League Night`** / **`League Suite`**: Launches `#league` (visible/enabled when the venue holds an active entitlement or Sanctuary exemption).
  - **`Live Bracket`**: Appears when a resumable tournament exists in local storage (`bracketStore.hasResumableTournament`), jumping straight back to `#bracket`.
  - **`Create Tournament`**: Opens the 3-step Setup Wizard modal directly over `#landing` (`LandingHero.vue`) and transitions to `#bracket` when the tournament is launched (`TournamentSetupModal.vue`).

### 5-Mode Interactive Playground (`PLAYGROUND_MODES`)
The interactive preview widget directly in the `#landing` hero lets operators test five core workflows before creating a bracket:
1. **`Live Table & Auto-Assign`** — Drag/dispatch simulation across tables and on-deck queue.
2. **`Purse & Chop Calculator`** — Real-time net purse, bill rounding, and chop splits.
3. **`Player Haptic Pager`** — Live preview of mobile table-call alerts.
4. **`League Night Matrix`** — 4-round team lineup & handicap differential preview.
5. **`Bar Tab & Sponsor ROI`** — Venue sponsor impression and added-money ROI model.

### 5 Feature Grid Category Tabs (`LANDING_CATEGORY_TABS`)
Below the hero, the capability matrix filters across five category tabs:
- **`Tournaments & Pace`**
- **`League Night Suite`**
- **`Payouts & Calcutta`**
- **`TVs & Phone Pager`**
- **`All Capabilities (12)`**

---

## 6. Installing as a Mobile / Desktop PWA & Next Steps

For best poolside reliability (and fullscreen without browser address bars):
- **iPhone / iPad (Safari)**: Tap **Share** → **Add to Home Screen**. Launch from the home-screen icon so `localStorage` and IndexedDB persist cleanly.
- **Android / Desktop (Chrome or Edge)**: Tap the **Install TableRun** prompt in the address bar (or browser menu → **Install App**).

### Where to Go Next
- Running a Singles/Doubles/Open bracket? → [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md)
- Running Champ's 8-Ball Thursday League? → [03 · Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md)
- Setting up Player Pagers or Bar TVs? → [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md)
- Provisioning Media Sticks or managing Venues? → [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md)
- Running multi-venue simulations or diagnostics? → [06 · Swarm Simulator & Internal Diagnostics](./06-swarm-simulator-and-diagnostics.md)

---

## 7. 10-Minute First-Night Guide & 1-Click Full Backup (`v0.27.0`)

- **First-Night Quickstart**: Open **Help & Support** (`?`) and tap **`First-Night Guide & Backup`** to walk through the 4-step setup checklist or launch an **8-Player Demo** bracket.
- **1-Click Full Backup & Restore**: Inside the same modal, tap **`Export Full Backup`** to save a `.json` snapshot of all 8 local IndexedDB tables (tournaments, league sheets, venues, hardware, financials) and channel settings. Use **`Restore JSON`** to recover onto any browser.
- **Uptime & Diagnostics**: External monitors can poll `GET /api/sync/health` (`200` healthy / `503` degraded), while `errorReporter.ts` retains the last `50` runtime errors (zero PII) for Friday-night support.
