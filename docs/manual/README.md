# TableRun User Manual — Complete Edition (v0.19.0)

> **Edition Switcher:** You are reading the **Complete Edition**, which documents all six TableRun surfaces—including Owner/Admin security controls, `#swarm` discrete-event simulation, and internal diagnostic/dev-purge workflows. For pool hall staff, captains, and venue operators on match night, use the streamlined **[Live-Operations Edition](./live-ops/README.md)**.

TableRun is an offline-first, real-time tournament, league, player-pager, Bar TV kiosk, and hardware fleet management Progressive Web App (PWA) for cue sports. Every live match action writes first to local IndexedDB (`TableRunDB`) so brackets, scoresheets, and shot clocks keep running even if venue Wi-Fi drops mid-rack.

---

## Edition Selector: Complete vs. Live-Operations

| Aspect | Complete Edition (`./`) | Live-Operations Edition (`./live-ops/`) |
|---|---|---|
| **Audience** | Venue Owners, System Admins, QA & Lab Operators, Technical Directors | Tournament Directors, League Captains, Players, Bar Staff, Daily Fleet Operators |
| **Chapters Included** | Chapters `01` through `06` | Chapters `01` through `05` |
| **Admin-Only Controls** | Documented in full inside an isolated section in Chapter `05` (with Factory Reset / Dev-Purge pointer to Chapter `06`) | Daily fleet operations + Master PIN / JSON backup only; zero dev-purge or factory-reset material |
| **`#swarm` & Diagnostics** | Full coverage in Chapter `06` (`#swarm` simulator, `TvDiagnosticModal`, dev relay, demo presets, `window.__tablerun_purge`) | **Strictly excluded** across every page and screenshot caption |
| **Quick Field Cards** | Shared 1-page printable MD & HTML cards (`./field-card-*.{md,html}`) | Shared 1-page printable MD & HTML cards (`../field-card-*.{md,html}`) |

---

## Chapter Directory (01–06)

| Chapter | Title | Surfaces Covered | Primary Audience |
|---|---|---|---|
| **01** | [Getting Started, Architecture & Offline-First Sync](./01-getting-started-and-offline-sync.md) | `#landing`, `#about`, Dexie `TableRunDB` v4, 3-tier sync, TOFU channel security | Everyone |
| **02** | [Tournament Director & Payouts](./02-tournament-director-and-payouts.md) | `#bracket`, `<768px` `#floor`, Setup Wizard, Shot Clock, Payouts & Chop, Calcutta, Sponsors | Tournament Directors |
| **03** | [Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) | `#league` (v0.19.0): Lineups, Co-Captain Sync, 1-Sided Scorebook, Schedule, Standings, Cash Dues | League Captains, Players, Secretaries |
| **04** | [Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) | `#player`, `#league` Player View cross-link, `#display` Bar TV kiosk, 35-day Stick Lease | Players, Spectators, Bar Staff |
| **05** | [Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) | `#owner` / `#admin`: Entitlements, Batch Stick Minting, Tap-to-Claim, Offline HMAC-SHA256, Admin Isolation | Venue Owners, Fleet Admins |
| **06** | [Swarm Simulator & Internal Diagnostics](./06-swarm-simulator-and-diagnostics.md) | `#swarm`, `TvDiagnosticModal`, `DirectorOverflowMenu` dev tools, Dev-Purge, Vite LAN SSE relay | Admins, QA, Lab Operators |

---

## Role-Based Quick Start Matrix

| Your Role Tonight | Start Here | Go-To Route | Printable Quick Card |
|---|---|---|---|
| **First-Time Venue / PWA Setup** | [Ch 01 · Architecture & Landing](./01-getting-started-and-offline-sync.md) | `#landing` | — |
| **Tournament Director** | [Ch 02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) | `#bracket` (desktop) · `#floor` (`<768px`) | [Match Night Card (HTML)](./field-card-match-night.html) · [MD](./field-card-match-night.md) |
| **Champ's League Captain / Secretary** | [Ch 03 · Champ's 8-Ball League](./03-champs-league-captains-and-scorebook.md) | `#league` | [Match Night Card (HTML)](./field-card-match-night.html) · [MD](./field-card-match-night.md) |
| **Player / Spectator** | [Ch 04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) | `#player` (tourney) · `#league` (league) | [Match Night Card (HTML)](./field-card-match-night.html) |
| **Bar Staff / TV Operator** | [Ch 04 · Bar TVs & Stick Runtime](./04-players-haptics-and-bar-tvs.md#3-bar-tv-signage-kiosk-display) | `#display` | [Owner Sticks Card (HTML)](./field-card-owner-sticks.html) · [MD](./field-card-owner-sticks.md) |
| **Venue Owner / Fleet Admin** | [Ch 05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) | `#owner` / `#admin` | [Owner Sticks Card (HTML)](./field-card-owner-sticks.html) · [MD](./field-card-owner-sticks.md) |
| **QA / Simulation Lab Operator** | [Ch 06 · Swarm Simulator & Diagnostics](./06-swarm-simulator-and-diagnostics.md) | `#swarm` | — |

---

## Printable 1-Page Field Cards (MD & HTML)

Print the HTML cards on US Letter (`8.5" × 11"`) directly from your browser (`Cmd/Ctrl + P`, background graphics enabled) and laminate them at the tournament desk and behind the bar:

| Field Card | Markdown Source | Printable 1-Page HTML (with QR Codes) |
|---|---|---|
| **Match Night Captain & Director 1-Pager** | [`field-card-match-night.md`](./field-card-match-night.md) | [`field-card-match-night.html`](./field-card-match-night.html) |
| **Owner Stick Provisioning & Emergency Offline Codes 1-Pager** | [`field-card-owner-sticks.md`](./field-card-owner-sticks.md) | [`field-card-owner-sticks.html`](./field-card-owner-sticks.html) |

---

## Canonical Hash Routes & Deep-Link Parameters

TableRun uses hash-based client routing evaluated in strict precedence order (documented in [Chapter 01](./01-getting-started-and-offline-sync.md#1-suite-overview--surface-routing)):

| Route / Parameter | Surface / Behavior | Notes |
|---|---|---|
| `#landing` / `#about` / *(empty)* | Suite Landing Page (`LandingPageView`) | 5-mode interactive playground, 5 feature category tabs, Suite CTAs |
| `#bracket` | Desktop Tournament Director (`BracketTree`) | Cold-boot seeds an 8-player Double Elim 8-Ball (`raceTo: 3`) demo if no local/remote bracket exists |
| `#floor` | Mobile Floor Commander (`<768px`) | `Room Floor` / `Bracket Tree` switcher with `44px` rack steppers and 1-tap `Dispatch Match` |
| `#league` | Champ's 8-Ball League Modal (`v0.19.0`) | Gated by venue entitlement; strips `#league` with toast if unentitled |
| `#player` | Player & Spectator Portal (`PlayerPortalView`) | QR/slug join, `Find Your Match`, continuous haptic table-call pager |
| `#display` | Bar TV Signage Kiosk (`BarTvDisplay`) | 6-digit pairing (`###-###`), `2-Up` / `Grid` / `TvLeagueScoreboard`, 35-day stick runtime |
| `#owner` / `#admin` | Owner Fleet & Admin Suite (`OwnerAdminView`) | Identical route aliases gated by `OwnerPinModal` (`<4-digit PIN>`) |
| `#swarm` | Discrete-Event Simulator (`SwarmPlaygroundView`) | **Complete Edition only** — multi-venue simulation, Monte Carlo sweeps, snapshot timeline |
| `?channel=<slug>` | Broadcast Room Channel Override | Locks device onto a specific room slug (for example, `champs-billiards-8ball` in `#league`) |
| `?feed=league\|tournament\|tourney` | Bar TV Feed Lock | Selects `LEAGUE` or `TOURNAMENT` broadcast feed on `#display` |
| `?pair=XXXXXX` | One-Scan TV Pairing Claim | Auto-claims a waiting 6-digit TV pairing code on `#bracket` or `#league` and strips `?pair=` |
| `?claim=TR-STICK-###` | On-Site Tap-to-Claim | Routes a scanned stick claim QR into `#owner` (`OwnerStickClaimModal`) |
| `/?stick=TR-STICK-###&k=<stickKey>#display` | Factory First-Boot Stick Flash | Provisions stick identity and 128-bit `<stickKey>` into `localStorage`, then strips URL params |

---

**Next:** [01 · Getting Started, Architecture & Offline-First Sync](./01-getting-started-and-offline-sync.md)
