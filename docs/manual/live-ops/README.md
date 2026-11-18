# TableRun User Manual — Live-Operations Edition (v0.19.0)

> **Pool Hall & Match-Night Operations Guide:** This self-contained edition covers everything venue operators, tournament directors, league captains, players, bar staff, and hardware owners need on live league and tournament nights—with offline-first reliability even when venue Wi-Fi drops.

TableRun is a Progressive Web App (PWA) for cue sports (`8-Ball`, `9-Ball`, `10-Ball`, `Straight Pool (14.1)`, and `One Pocket`). Every rack score, table dispatch, shot clock countdown, and cash dues record saves immediately to local IndexedDB (`TableRunDB`) first and synchronizes across devices automatically whenever connectivity is available.

---

## Chapter Directory (01–05)

| Chapter | Title | Surfaces Covered | Primary Audience |
|---|---|---|---|
| **01** | [Getting Started, Offline Sync & Landing](./01-getting-started-and-offline-sync.md) | `#landing`, `#about`, local IndexedDB storage, cross-device sync, TOFU channel security | Everyone |
| **02** | [Tournament Director & Payouts](./02-tournament-director-and-payouts.md) | `#bracket`, `<768px` `#floor`, Setup Wizard, Shot Clock, Payouts & Chop, Calcutta, Sponsors | Tournament Directors |
| **03** | [Champ's 8-Ball League: Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) | `#league` (v0.19.0): Lineups, Co-Captain Sync, 1-Sided Scorebook, Schedule, Standings, Cash Dues | League Captains, Players, Secretaries |
| **04** | [Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) | `#player`, `#league` Player View cross-link, `#display` Bar TV kiosk, 35-day Stick Lease | Players, Spectators, Bar Staff |
| **05** | [Owner Fleet Operations & Security](./05-admin-owner-fleet-and-security.md) | `#owner` / `#admin`: Entitlements, Batch Stick Minting, Tap-to-Claim, Offline HMAC-SHA256, Security | Venue Owners, Fleet Operators |

---

## Match-Night Role Quick Start

| Your Role Tonight | Start Here | Go-To Route | Printable Quick Card |
|---|---|---|---|
| **First-Time Venue / PWA Setup** | [Ch 01 · Getting Started & Sync](./01-getting-started-and-offline-sync.md) | `#landing` | — |
| **Tournament Director** | [Ch 02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) | `#bracket` (desktop) · `#floor` (`<768px`) | [Match Night Card (HTML)](../field-card-match-night.html) · [MD](../field-card-match-night.md) |
| **Champ's League Captain / Secretary** | [Ch 03 · Champ's 8-Ball League](./03-champs-league-captains-and-scorebook.md) | `#league` | [Match Night Card (HTML)](../field-card-match-night.html) · [MD](../field-card-match-night.md) |
| **Player / Spectator** | [Ch 04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) | `#player` (tourney) · `#league` (league) | [Match Night Card (HTML)](../field-card-match-night.html) |
| **Bar Staff / TV Operator** | [Ch 04 · Bar TVs & Stick Runtime](./04-players-haptics-and-bar-tvs.md#3-bar-tv-signage-kiosk-display) | `#display` | [Owner Sticks Card (HTML)](../field-card-owner-sticks.html) · [MD](../field-card-owner-sticks.md) |
| **Venue Owner / Fleet Operator** | [Ch 05 · Owner Fleet Operations & Security](./05-admin-owner-fleet-and-security.md) | `#owner` / `#admin` | [Owner Sticks Card (HTML)](../field-card-owner-sticks.html) · [MD](../field-card-owner-sticks.md) |

---

## Printable 1-Page Field Cards (MD & HTML)

Print the HTML cards on US Letter (`8.5" × 11"`) directly from your browser (`Cmd/Ctrl + P`, background graphics enabled) for the tournament desk and bar counter:

| Field Card | Markdown Source | Printable 1-Page HTML (with QR Codes) |
|---|---|---|
| **Match Night Captain & Director 1-Pager** | [`field-card-match-night.md`](../field-card-match-night.md) | [`field-card-match-night.html`](../field-card-match-night.html) |
| **Owner Stick Provisioning & Emergency Offline Codes 1-Pager** | [`field-card-owner-sticks.md`](../field-card-owner-sticks.md) | [`field-card-owner-sticks.html`](../field-card-owner-sticks.html) |

---

## Venue Hash Routes & URL Parameters

| Route / Parameter | Surface / Behavior | Notes |
|---|---|---|
| `#landing` / `#about` / *(empty)* | Suite Landing Page (`LandingPageView`) | 5-mode interactive playground, 5 feature category tabs, Suite launch CTAs |
| `#bracket` | Desktop Tournament Director (`BracketTree`) | Opens active bracket or seeds a starter 8-player Double Elim 8-Ball board if empty |
| `#floor` | Mobile Floor Commander (`<768px`) | `Room Floor` / `Bracket Tree` switcher with `44px` rack steppers and 1-tap `Dispatch Match` |
| `#league` | Champ's 8-Ball League Modal (`v0.19.0`) | Requires active Venue League License or Champ's North Sanctuary exemption |
| `#player` | Player & Spectator Portal (`PlayerPortalView`) | QR/slug join, `Find Your Match`, continuous haptic table-call pager |
| `#display` | Bar TV Signage Kiosk (`BarTvDisplay`) | 6-digit pairing (`###-###`), `2-Up` / `Grid` / `TvLeagueScoreboard`, 35-day stick runtime |
| `#owner` / `#admin` | Owner Fleet Console (`OwnerAdminView`) | Identical route aliases gated by `OwnerPinModal` (`<4-digit PIN>`) |
| `?channel=<slug>` | Broadcast Room Channel Override | Locks device onto a specific room slug (e.g., `champs-billiards-8ball` in `#league`) |
| `?feed=league\|tournament\|tourney` | Bar TV Feed Lock | Selects `LEAGUE` or `TOURNAMENT` broadcast feed on `#display` |
| `?pair=XXXXXX` | One-Scan TV Pairing Claim | Auto-claims a waiting 6-digit Bar TV pairing code on `#bracket` or `#league` and strips `?pair=` |
| `?claim=TR-STICK-###` | On-Site Tap-to-Claim | Routes a scanned stick claim QR into `#owner` (`OwnerStickClaimModal`) |
| `/?stick=TR-STICK-###&k=<stickKey>#display` | First-Boot Stick Flash | Provisions stick identity and 128-bit `<stickKey>` into `localStorage`, then strips URL params |

---

## Match-Night Pre-Flight Checklist

- **Director (`#bracket` / `#floor`)**: Confirm channel slug, collect all entry fees (`Mark All Paid`), assign table sizes, and print QR table tents if needed.
- **League Captains (`#league`)**: Confirm both teams have signed in (`Dual Captains Connected`), set 3-shooter starting lineups, and verify table number before Break 1.
- **Bar Staff (`#display`)**: Power on overhead TVs on `#display`, pair via `###-###` or `?pair=` if unlinked, and keep `I` / `Info` stick HUD shortcut handy in case of offline lease renewal.
- **Venue Owner (`#owner`)**: Confirm venue league entitlement (`ACTIVE`/`TRIAL`/`LIFETIME` or Sanctuary exempt) and keep `Codes & Lock` accessible for any offline `UNLOCK` / `RENEW` phone-read requests.

---

**Next:** [01 · Getting Started, Offline Sync & Landing](./01-getting-started-and-offline-sync.md)
