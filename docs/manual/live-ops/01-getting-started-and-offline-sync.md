# 01 · Getting Started, Offline Sync & Landing

[Manual Index](./README.md) · **Next:** [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) · [Match Night Field Card](../field-card-match-night.md)

---

## 1. Suite Overview & Surface Routing

TableRun (`v0.19.0`) is an offline-first Vue 3 + TypeScript PWA engineered for pool halls and sports bars. Every surface is selected by URL hash and evaluated in **strict precedence order**:

| Priority | Hash / Condition | Mounted View / Behavior |
|---|---|---|
| 1 | `#owner` or `#admin` | `OwnerAdminView` behind the 4-digit `OwnerPinModal` gate |
| 2 | `#display` | `BarTvDisplay` (Bar TV kiosk, pairing screen, or stick claim/lock overlay) |
| 3 | `#player` | `PlayerPortalView` (QR/slug join, live match finder, continuous haptic pager) |
| 4 | `#landing`, `#about`, empty hash, or no active tournament | `LandingPageView` (marketing hero, 5-mode playground, Suite launch CTAs) |
| 5 | `#floor` (viewport `<768px`) or `#bracket` | `MobileDirectorFloorView` (`<768px` Floor Commander) or desktop `BracketTree` |

### Deep-Link Parameters & Guards
- **`#league` Overlay Gate**: Opening `#league` launches `ChampsLeagueModal` on top of the Suite only when the active venue passes `evaluateVenueLeagueEntitlement` (Owner authenticated, `Champ's North Sanctuary` exempt, or commercial venue with `leagueEnabled === true` and status `ACTIVE`, `TRIAL`, or `LIFETIME`). Unentitled visitors see `"League Night Suite requires an active Venue League License."` and `#league` is removed from the URL.
- **URL Query Parameters**:
  - `?channel=<slug>`: Binds the device to a specific broadcast channel slug.
  - `?feed=league|tournament|tourney` (search or hash query): Selects the active `#display` feed.
  - `?pair=XXXXXX` (search or hash query): Auto-claims a waiting 6-digit Bar TV pairing code and strips `?pair=` from the URL bar.
  - `?claim=TR-STICK-###`: Opens `#owner` directly into `OwnerStickClaimModal` after PIN unlock and strips `?claim=`.
  - `/?stick=TR-STICK-###&k=<stickKey>#display`: First-boot stick flash URL; persists identity to `localStorage` and immediately strips `stick` and `k` from the address bar.

---

## 2. Offline-First Local Storage (IndexedDB via Dexie.js)

Local IndexedDB is the **Single Source of Truth** (`TableRunDB`, `version(4)`). Every match rack, table assignment, shot clock run, and cash dues entry executes locally first so your tournament or league night never stalls when venue Wi-Fi drops:

| Category | Object Store | What It Stores |
|---|---|---|
| **Live Tournament & Venue** | `tournaments` | Active and historical bracket configurations, rules, payouts, Calcutta lots |
| **Live Tournament & Venue** | `players` | Roster profiles, handicaps/Fargo ratings, entry-fee payment flags |
| **Live Tournament & Venue** | `matches` | Bracket slots, rack scores, winners/losers links, table assignments |
| **Live Tournament & Venue** | `billiardTables` | Venue table inventory (`6` default tables `tbl-1`–`tbl-6`), sizes (`7ft`/`8ft`/`9ft`), status |
| **Live Tournament & Venue** | `venues` | Venue metadata and league entitlement status (`Champ's Billiards & Sports Lounge` default) |
| **Fleet & Back-Office** | `hardwareDevices` | Provisioned `TR-STICK-###` media sticks (`TR-STICK-001`–`004`), lease timestamps, overscan/feed config |
| **Fleet & Back-Office** | `ownerFinancials` | SaaS billing, hardware kit fees, TD/League admin revenue, ad splits |
| **Champ's League** | `leagueMatchSheets` | 4-round team scoresheets, lineups, signatures, audit logs, cash dues records |

> **Security Isolation:** `venues`, `hardwareDevices`, and `ownerFinancials` stay strictly local to the Owner device and are never broadcast to public player or Bar TV channels.

---

## 3. Real-Time Cross-Device Sync & Netlify Blobs

When devices have connectivity or share a local browser context, `syncService.ts` synchronizes state defensively without overwriting active local edits:

1. **Same-Device Instant Bus (`BroadcastChannel('tablerun_sync')`)**: Instant synchronization across tabs or PWA windows on the same phone or laptop.
2. **Cloud HTTP Delta Polling & Debounced Publish**:
   - **Reads (`GET /api/sync/state?channel=<slug>&since=<ts>`)**: Polls every **`1,500ms`** while the browser tab is active and slows to **`6,000ms`** when backgrounded (`document.hidden`).
   - **Writes (`POST /api/sync/publish`)**: Batches rapid rack taps with a **`60ms` debounce** before publishing updates.
   - **Cloud Persistence**: Backed by Netlify Blobs store `tablerun_sync` (`consistency: 'strong'`) so reconnects resume cleanly even after mid-night Wi-Fi dropouts.

---

## 4. Channel Security (TOFU Write Keys & PIN Lockout)

TableRun separates public read access (players, spectators, Bar TVs) from authenticated write authority (Directors and Co-Captains):

- **Cue-Sports Channel Slugs**: Generated tournament slugs follow `word-word-word-NN` (`3` lowercase words plus `2`–`4` digits). Opening `#league` automatically converges onto the shared league room **`champs-billiards-8ball`** unless overridden by `?channel=<slug>`.
- **TOFU 256-Bit Write Keys**: Creating a tournament channel generates a random 256-bit `<channelSecret>` on Trust-On-First-Use (TOFU) and authenticates publishes via `Authorization: Bearer <channelSecret>`.
- **Public Secret Stripping**: Public tournament snapshots strip `creatorPin` and `creatorToken` and set `creatorLocked: true`, preventing spectator devices from seeing write credentials.
- **PIN Claim & Brute-Force Lockout (`POST /api/sync/claim`)**: A second Director device claims write control using the tournament Creator PIN (verified via SHA-256 + constant-time comparison). **`5` failed claim attempts** trigger a **`15-minute` lockout** (HTTP `429`).
- **Multi-Captain Defensive Merge (`#league`)**: Co-captains on separate phones sync to `champs-billiards-8ball` using independent per-side timestamps (`homeSideUpdatedAt` and `awaySideUpdatedAt`) via `mergeTwoSheetsBySide`, protecting open score drawers and historical sheet reviews.

---

## 5. Landing & Suite Entry (`#landing`)

![TableRun Landing Hero and Interactive Playground](../assets/screenshots/01-landing-hero-playground.png)

> **Release Badge Note:** The `#landing` top badge and hero chip currently display **`v0.14`** / **`v0.14.0`**, while the running Suite release version is **`v0.19.0`**.

### Header & Suite Launch CTAs
- **Top Navigation Links**: `Features`, `How It Works`, `Compare`, `Pricing`, `Specs`, `FAQ`.
- **Direct Launch CTAs**:
  - **`League Night`** / **`League Suite`**: Launches `#league` when the venue holds an active entitlement or Sanctuary exemption.
  - **`Live Bracket`**: Appears when a resumable tournament exists on the device, returning directly to `#bracket`.
  - **`Create Tournament`**: Opens the 3-step Setup Wizard modal directly over `#landing` and transitions to `#bracket` when the tournament is launched.

### 5-Mode Interactive Playground
The interactive preview widget inside the `#landing` hero lets operators preview five core workflows:
1. **`Live Table & Auto-Assign`** — Table assignment and waiting-queue flow.
2. **`Purse & Chop Calculator`** — Real-time net purse, bill rounding, and chop splits.
3. **`Player Haptic Pager`** — Mobile table-call alert preview.
4. **`League Night Matrix`** — 4-round team lineup & handicap differential preview.
5. **`Bar Tab & Sponsor ROI`** — Venue sponsor impression and added-money ROI model.

### 5 Feature Grid Category Tabs
Below the hero, the capability matrix filters across five category tabs:
- **`Tournaments & Pace`**
- **`League Night Suite`**
- **`Payouts & Calcutta`**
- **`TVs & Phone Pager`**
- **`All Capabilities (12)`**

---

## 6. Installing as a Mobile / Desktop PWA & Next Steps

For fullscreen poolside reliability without accidental browser swipes:
- **iPhone / iPad (Safari)**: Tap **Share** → **Add to Home Screen** and launch from the home-screen icon.
- **Android / Desktop (Chrome or Edge)**: Click **Install TableRun** in the address bar (or browser menu → **Install App**).

### Where to Go Next
- Running a Singles/Doubles/Open bracket? → [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md)
- Running Champ's 8-Ball Thursday League? → [03 · Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md)
- Setting up Player Pagers or Bar TVs? → [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md)
- Provisioning Media Sticks or managing Venues? → [05 · Owner Fleet Operations & Security](./05-admin-owner-fleet-and-security.md)
