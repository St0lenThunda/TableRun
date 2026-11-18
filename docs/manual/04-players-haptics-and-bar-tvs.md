# 04 · Players, Haptics & Bar TVs (`#player`, `#league` Player View & `#display`)

**Previous:** [03 · Champ's League Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) · [Manual Index](./README.md) · **Next:** [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) · **Quick Cards:** [Match Night Field Card](./field-card-match-night.md) ([HTML](./field-card-match-night.html)) · [Owner Sticks Field Card](./field-card-owner-sticks.md) ([HTML](./field-card-owner-sticks.html))

---

## 1. Player & Spectator Portal (`#player`)

![Player Portal Mobile View](./assets/screenshots/04-player-portal-mobile.png)

### 1.1 Joining via QR Code or Channel Slug
- **QR Deep-Link**: Scanning the venue's tournament QR opens `<origin>/?channel=<channel-slug>#player` and immediately binds the phone to that tournament room (`PlayerChannelConnectCard`).
- **Manual Slug Entry**: Open `#player`, tap **`Connect to Live Tournament`**, enter the venue slug (e.g. `word-word-word-NN`), and tap **`Connect to Live Bracket`**. The status header displays **`Listening on: <slug>`** with a **`Retry`** button if Wi-Fi drops temporarily.

### 1.2 Live Match Finder (`Find Your Match`)
Select your name in **`-- Tap to choose your name --`** (`PlayerFinderCard`) to pin a live status card at the top of your screen:
- **`📳 TABLE ASSIGNED — GO TO TABLE`** / **`🟢 PLAYING NOW`** — Shows your assigned table number and current rack score.
- **`🟡 ON DECK — MATCH READY`** — Your match is next up as soon as a table frees.
- **`Match Won`** / **`Match Complete`** — Confirms your recorded final score and next bracket slot.

### 1.3 Portal Navigation Tabs
- **`Active Tables`**: Real-time live scores on every occupied table.
- **`On Deck`**: Upcoming queued matches in dispatch order.
- **`Winners Bracket`**: Full interactive bracket viewer with **`Winners Bracket`**, **`Losers Bracket`**, and **`Finals`** sub-tabs plus search (`Filter by player name or match (e.g. W1-M1)...`).

### 1.4 Continuous Haptic Table-Call Pager & iOS Fallback
When the Tournament Director assigns your match to a table, TableRun fires a continuous pocket alarm (`src/utils/hapticFeedback.ts`):
- **Buzz Cadence**: Vibration pattern **`[250, 100, 250, 100, 450]`** repeating every **`2.2s`** with a **`60s` safety ceiling**.
- **Android vs. iOS Safari**: Android Chrome vibrates directly via `navigator.vibrate(...)`; iOS Safari (which blocks Web Vibration) triggers `playHapticSubThump()` — a **`110Hz → 45Hz`** Web Audio sub-bass thump (`50ms`, silenced if audio mute is active).
- **Confirming the Call**: Tap **`I'M ON MY WAY (CONFIRM)`** on the fullscreen **`URGENT TABLE CALL`** modal (`TableCallAlertModal`) to stop the alarm.
- **Opt-Out & Pre-Test**: Open `MobileNavDrawer` to toggle **`Vibration Pocket Alerts`** (`ON` / `OFF`) or tap **`Test Pocket Buzz (Continuous Alarm)`** to verify pocket alerts before play starts.

---

## 2. League Night Players (`#league` Player View)

> **Important Route Distinction:** Tournament players use **`#player`** (`PlayerPortalView`). **Champ's 8-Ball League players do NOT use `#player`** for their 4-round schedule—open **`#league`** instead.

1. **Join `#league` as a Player**: Select your Team (`#1`–`#7`) → Tonight's Match Date → Your name under **`Who's holding this device?`**, then tap **`Connect as Team Player`** (if your captain is already active) or **`I am just a Player (Pass Captaincy)`** (if captaincy is open).
2. **Personal 4-Round Schedule (`ChampsPlayerMatchView`)**:
   - **Live Battle Header**: Shows `HOME` vs `AWAY` points, round wins, and handicap differential.
   - **Active Round Focus**: Displays `ROUND N OF 4`, `Break Shot`, live rack scores, and a `YOU` pill on your racks.
   - **`Your Matchups Tonight (<playerName>)`**: Lists all 4 of your personal rounds (`R1`–`R4` • `Rack M`), whether **`You Break`** or **`You Rack`**, opponent name & handicap, and `Up Now` / `Upcoming` status.
   - **`View Whole Official 4-Round Scoresheet`**: Switches to read-only inspection (`Viewing Official 4-Round Scoresheet (Spectator Mode)`).
   - **`Switch Team`** / **`Pick Team`** / **`Sign Out`**: Change profile or exit session.
3. **Captain Preview Toggle**: Captains can tap **`Player View`** / **`Captain View`** inside `#league` to preview what teammates see without losing captain permissions.

For full scorebook, lineup, and dues workflows, see [03 · Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md).

---

## 3. Bar TV Signage Kiosk (`#display`)

![Bar TV Kiosk Display](./assets/screenshots/04-bar-tv-display.png)

### 3.1 6-Digit Rendezvous Pairing (`###-###`)
Unpaired TVs at `<origin>/#display` display `TvPairingScreen`:
- **6-Digit Code**: Renders on TV as spaced **`XXX - XXX`** (or `------` while fetching) with a **`10-minute` TTL**, polling `/api/sync/pair-status` every **`1.5s`**.
- **2 Ways to Pair**:
  1. **Director Entry**: On `#bracket` (**Overflow Menu → `Pair Bar TV Screen...`** on desktop, **🎱 Menu → `Pair Bar TV`** on mobile, or **QR Share Modal**) or `#league` (**`Pair TV`**), open **`Pair Bar TV Screen`** and type the 6 digits (`###-###`; hyphens/spaces are stripped automatically).
  2. **Phone QR Scan**: Scan the on-screen `?pair=XXXXXX` QR with the Director/Captain phone; `App.vue` claims the code automatically and strips `?pair=` from the URL.
- **Auto-Feed Switch on Pair**: Once claimed (`handleScreenPaired` in `BarTvDisplay.vue`), the TV waits `800ms`, automatically switches to `LEAGUE` if a live league sheet is active without an active tournament, retries remote state up to 3 times (`700ms` apart), and **redirects to `?channel=<slug>[&feed=league]#display` only as a fallback if live broadcast content is still unavailable after retries**. *(Note: `TvPairingScreen` also includes a `"Launch Demo Scoreboard"` footer link for off-night display previews.)*

### 3.2 Display Feeds & Broadcast Layouts
- **Feeds (`?feed=league|tournament|tourney` or `L` key)**:
  - **Tournament (`Tourney`)**: Toggle via **`T`** between **`2-Up`** (`PAGED_2`, rotating table pairs every **`7s`** with a live progress bar when `>2` tables are active) and **`Grid`** (`GRID_ALL`, all tables at once), paired with `TvOnDeckQueue` and `TvTournamentQrDock`.
  - **League (`League` — `TvLeagueScoreboard`)**: Displays the Battle Header (`Home Team` vs `Away Team`, `Round X of 4`, `Home Breaks`/`Away Breaks`, handicap differential banner), a 3-table matchups grid (`Live Rack` / `Final`, `B` break ball badge, `⚡ ERO (Run Out)`, `🎯 10-0 Skunk`, `🎱 8 on Break`), `Next Up` strip, `Connect to League Night` QR dock, and `Division Honors` marquee when `Ads: OFF`.
    > **Handicap Banner Note:** `TvLeagueScoreboard` caps its visual header banner text at `+3`, whereas the official `#league` scoresheet awards the full uncapped differential.

### 3.3 Adaptive 720p / 1080p / 4K & Overscan Safe-Zones
`useTvViewport.ts` automatically scales headers (`--tv-header-height`) across three resolution tiers:
- **`COMPACT_720P`** (`<1200px` wide or `<=720px` high): `52px` header.
- **`STANDARD_1080P`**: `64px` header.
- **`ULTRA_4K`** (`>=2560px` wide or `>=3840px` physical): `76px` header.

Overscan safe-zone margins protect edges on older HDMI bar TVs: **`AUTO`** (`2.5%` when `isTvDevice` Smart TV user agent, **`isCompactTv`** compact/720p TV viewport, **or** `isFullscreen` is active per `useTvViewport.ts`, else `0%`), **`NONE`** (`0%`), **`MINIMAL`** (`2.5%`), or **`SAFE`** (`5.0%`, SMPTE RP 2046). Overscan can be assigned per stick via `#owner` Tap-to-Claim or Hardware card (`Safe:`).

### 3.4 Remote & Keyboard Shortcuts (`BarTvDisplay`)
| Key / Button | Action | Notes |
|---|---|---|
| **`A`** | `Ads: ON` / `Ads: OFF` | Toggles footer `TvShowcaseCarousel` vs `TvSponsorTicker` / `Division Honors` |
| **`L`** | `Tourney` / `League` | Switches active broadcast feed |
| **`T`** | `2-Up` / `Grid` | Switches layout (Tournament feed only) |
| **`P`** | `Pair` / `Scoreboard` | Opens or closes 6-digit pairing overlay |
| **`Space`** | Pause / Resume | Pauses or resumes the `7s` `2-Up` carousel rotation |
| **`ArrowLeft` / `ArrowRight`** | Previous / Next Page | Manually steps `2-Up` table pages |
| **`F11`** | Fullscreen | Toggles browser/kiosk fullscreen (`Enter Fullscreen (F11)`) |
| **`I` / `Info`** | Stick HUD | Opens/closes 35-day stick status & code keypad (`StickHud`) |
| **`D` / `Diag`** *(Complete Only)* | Display Telemetry | Opens `TvDiagnosticModal` — see [Chapter 06](./06-swarm-simulator-and-diagnostics.md#3-bar-tv-telemetry--diagnostics-tvdiagnosticmodal) |
| **`Exit`** | Return to Suite | Exits `#display` back to `#bracket` / app |

---

## 4. Sponsor & League Highlights Rotator

- **`TvShowcaseCarousel` (`Ads: ON`)**: Interleaves up to 5 League Highlights (`Shooter of the Week`, `Standings`, `Top Gun MVP`, `Super Sub`, `Feat King`) **1-to-1** with active sponsors, ending on a QR slide (`Connect Your Phone to Tonight's Tournament`). Non-sponsor slides run **`6.5s`**; new sponsors added in `SponsorManagerModal` default to **`12s`**.
- **`TvSponsorTicker` (`Ads: OFF`)**: Rotates ticker-zone (`TV_TICKER` / `ALL`) sponsor banners every **`10s`** at the bottom edge.

---

## 5. Media Stick Runtime, 35-Day Dead-Man's Lease & Stick HUD

Dedicated Bar TV sticks provisioned via `#owner` boot into `/?stick=TR-STICK-###&k=<stickKey>#display` (`useStickRuntime.ts`):
- **First-Boot Flash**: Saves `tablerun_stick_identity`, `tablerun_stick_license`, and `tablerun_stick_assignment` to `localStorage`, increments `bootCount`, and immediately strips `stick` and `k` from the URL bar.
- **Heartbeat & Offline Clock**: Pings `POST /api/sync/stick-checkin` every **`30s`** while online and re-evaluates local lease expiry every **`60s`** even when completely offline.
- **35-Day Dead-Man's Lease**: Each lease grants **`35 days`** (**31-day** billing month + **4-day** offline grace). Online sticks with `Auto-renew: ON` refresh `+35d` automatically on check-in. When offline time drops below **`5 days`** (`0`–`4` days remaining), the HUD shows an amber **`EXPIRES IN <n>d`** warning.
- **Stick HUD (`StickGuardOverlay` / `StickHud`)**: Press **`I` / `Info`** on the remote or tap the invisible **`64×48px` top-left corner hotspot**. Auto-closes after **`20s`** of inactivity. Shows `stickId`, `Venue`, `Screen`, `Feed`, `License`, `Last check-in`, `Boot count`, and the 6-digit emergency keypad.
- **Lock Screen (`StickLockScreen`)**: Covers all routes fullscreen (`"License Expired"` or `"Service Suspended"`) with the 6-digit keypad ready for an offline `UNLOCK` or `RENEW` code (see [Chapter 05](./05-admin-owner-fleet-and-security.md#4-remote-control--offline-hmac-sha256-emergency-codes)).

---

**Previous:** [03 · Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) · **Next:** [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md)
