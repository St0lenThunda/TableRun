# TableRun — Match Night Field Card (Captains & Directors)

> **Offline-First Poolside Quick Reference** • Works 100% Without Wi-Fi • [Printable 1-Page HTML Card (with QR Codes)](./field-card-match-night.html)

---

## Quick Launch QR Targets

| Role / Surface | Canonical URL (Custom LAN/Host Supported) | Manual Reference |
|---|---|---|
| **Tournament Director (`#bracket` / `#floor`)** | `https://tablerun.netlify.app/#bracket` | [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) |
| **Champ's 8-Ball League (`#league`)** | `https://tablerun.netlify.app/#league` | [03 · Champ's League Captains & Scorebook](./03-champs-league-captains-and-scorebook.md) |
| **Player Pager & Bar TV (`#player` / `#display`)** | `https://tablerun.netlify.app/#player` | [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) |

> **Tip:** Self-hosted or LAN venues can substitute `<origin>` (or open the in-app **`QR`** modal for live session-slug QR codes). Bar TVs open `<origin>/#display` and display a 6-digit **`###-###`** pairing code.

---

## 1. Tournament Director (`#bracket` & `<768px` `#floor`)

### A. 3-Step Setup Wizard (`New` → `New Tournament Setup`)
1. **`1. Rules & Format`**: Set **Tournament Title**, **Venue Broadcast Channel Slug** (`New Slug`), **Rating & Handicap Mode** (`Flat Race (Unrated Bar Tourney)` vs `Handicapped (Fargo / Skill Levels)`), **Bracket Format** (**`True Double Elimination`** & **`Single Elimination`** only — `#bracket` has no Swiss/Round-Robin), **5 Disciplines** (`8-Ball (Default)`, `9-Ball`, `10-Ball`, `Straight Pool (14.1)`, `One Pocket`), and **Default Race-To** (`1–21`, default `3`).
2. **`2. Player Roster & Fees`**: Add walk-ins, **`Paste Sign-up List`**, or presets (`8` / `16` / `30 Names`). Toggle **`Track Financials & Prize Purse`** (`$10` / `$20` / `$25` / `$50`).
   - **Strict Dues Guard**: Launch is blocked while any player is unpaid (`"Cannot Start (<N> Dues Unpaid)"`). Tap **`Mark All Paid ($<entryFee>)`** to clear.
3. **`3. Venue Tables & Automation`**: Choose **`Automated Table Assignment (Recommended)`** or **`Prompt When Table Opens (Manual)`**, add tables (`9ft Pro` / `8ft Home` / `7ft Bar Box`), then launch via **`Auto-Seed & Review`** (tap-swap R1 slots) or **`Quick Launch`**.

### B. Table Dispatch (`#bracket` Desktop vs `<768px` `#floor`)
- **Desktop (`#bracket`)**: Use **`<N> Open`** shelf (`Auto-Assign` or drag-and-drop), **`Auto (<N>)`**, or click a table for `TableQuickView` (`+`/`-`, `Score`, `Clock`, `Move`, `Free`). Double Elim tabs: `Winners` | `Both` | `Losers` | `Finals`.
- **Mobile `<768px` (`#floor` Floor Commander)**: Defaults to **`Room Floor`** / `Bracket Tree` switcher. Use **44px `-`/`+` rack steppers**, **`Score / Finalize`**, or tap **`Dispatch Match (<N> Waiting)`** → **`Assign`** on `AVAILABLE` tables (1-tap; replaces drag-and-drop).

### C. Shot Clock (`Clock`)
| Control | Hotkey | Notes |
|---|---|---|
| **Start / Pause** | `[Space]` | Match elapsed stopwatch + audio mute toggle |
| **30s Shot** | `[R]` | Resets clock to `30s` |
| **60s Break** | `[B]` *(or `Shift+R`)* | Resets clock to `60s` for opening break |
| **+30s Extension** | `[E]` | 1 extension per player per rack/match |

- **Audio & Haptic Escalation**: Normal (`>10s`) → **`10s Warning`** (amber, 660Hz) → **`5s Urgent`** (red, 880Hz) → **`0s TIME FOUL`** (buzzer + 800ms rumble).

### D. Payouts (`Financials & Payouts`) & Calcutta (`Calcutta Auction Block`)
- **Purse & Rounding**: `Net Purse = Gross + Added - (Green Fee + Admin %)`. Templates: `Auto (Best Fit)` / `Top 2` / `Top 4` / `Top 8` / `Top 16`. Cash bill rounding (**`$1` / `$5` / `$10`**) sends any breakage remainder to **`1st Place`**.
- **Late-Night Chop**: **`Equal Split (50/50 or N-Way)`** or **`62% / 38%`** Double-Elim split (**`62%` Undefeated Winners Hot Seat / `38%` Losers Challenger**).
- **Calcutta Auction**: Call `LOT X OF N` with `+$5`..`+$100`, `Pass Lot (No Bids)`, `SOLD FOR $X!`. **`Player Exercises 50% Buy-Back Right`**: player pays **50%** of winning bid to retain **50%** payout equity.

---

## 2. Champ's 8-Ball League (`#league`, v0.19.0)

### A. Entitlement, 3-Step Onboarding & Tabs
- **Entitlement Gate**: Commercial venues require an active Venue League License; **Champ's North Sanctuary** is permanently exempt.
- **Onboarding**: (1) Pick team (`#1`–`#7`) + match date (`Load Scoresheet & Roster`; BYE weeks locked) → (2) Pick **`Who's holding this device?`** (`Roster` / `Subs` / `All` or `+ Add Guest`) & **`I Accept Captain Responsibility`** (1st device per side) or **`Connect as Team Player`** → (3) **`Lock In Lineups & Start Match`**.
- **4 Main Tabs**: **`Score Sheet`** · **`14-Wk Schedule`** · **`Standings & Honors`** · **`Dues & Cash`**.

### B. `Roster | Bench | Sub` 1-Tap Lineup & 4-Round Matrix
- **1-Tap Builder (No Drag-and-Drop)**: Filter `Roster` / `Subs` / `All`. Fill `SLOT 1 · Lead-Off Break`, `SLOT 2 · Middle`, `SLOT 3 · Anchor` via `+ S1`/`+ S2`/`+ S3`, `[▲]`/`[▼]`, `Swap`, and `Roster | Bench | Sub` chips.
- **4-Round Rotation**: R1 (Home Breaks) `H0vA0, H1vA1, H2vA2` · R2 (Away) `H0vA1, H1vA2, H2vA0` · R3 (Home) `H0vA2, H1vA0, H2vA1` · R4 (Away) `H0vA0, H1vA1, H2vA2`. Lower cumulative handicap team gets **`|Home − Away|` bonus points every round** *(uncapped on official scoresheet; TV header caps badge text at `3`)*.
- **Dual-Approval Governance**: Swapping slots after any score triggers **`Lineup Reorder Pending Dual Approval`** (`Approve Lineup` ×2 or **`Quick Approve Both`**). Use **`Pairings`** (per-round swap), **`Mid-Match Sub`** (preserves prior rounds), or **`Promote Sub`** (**`+$25.00`** upgrade).

### C. Multi-Phone Co-Captain Sync & `Changing of the Guard`
- **Auto-Sync**: Both captains' phones converge on `champs-billiards-8ball` using per-side timestamps (`homeSideUpdatedAt` / `awaySideUpdatedAt`) and fire toast **`"Home/Away Captain <name> logged in!"`**. Status flips `Waiting for Captains` → `Dual Captains Connected`. Viewing another table shows **`SPECTATOR VIEW`** (`Back to My Table N`).
- **Handover**: Tap **`Changing of the Guard`** → choose replacement + reason → both captains tap **`Approve Handover`** → outgoing device taps **`Sign Out`** / **`Unassign Device`**.

### D. 1-Sided Scorebook, Signatures, Archives & Cash Dues
- **1-Sided Keypad (`0–10`)**: Enter your shooter's points to infer opponent (`<10` → `10`; `10` → `0` if unset; `Winner (10 pts)` defaults unset opp to `5`), or tap **`Auto-Fill Opp`** in the banner. Badges: **`10-0`**, **`ERO`**, **`8-Break` (`8OB`)** *(no defense/foul counters)*.
- **End-of-Match Signatures**: Locked (`End of Match Only (Rounds 1-4 Complete)`) until all 12 racks are scored → **`Sign Final Match Score`**.
- **Historical Archive**: Past sheets open read-only; tap **`Edit Sheet`** to unlock editing and **`Return to Live Match`** when finished.
- **All-Cash Dues**: **`$35.00`** regular start · **`$10.00`** sub 1st play (**`+$25.00`** to promote) · **`$20.00`** weekly envelope (**`$15`** players + **`$5`** table).

---

## 3. Player Pager (`#player`) & Bar TV Pairing (`#display`)

- **Player Pager (`#player`)**: Scan `?channel=<channel-slug>#player` (or enter slug under **`Connect to Live Tournament`**) → **`Find Your Match`** → tabs **`Active Tables`**, **`On Deck`**, **`Winners Bracket`**. When assigned a table, **`URGENT TABLE CALL`** buzzes **`[250,100,250,100,450]` every `2.2s`** (`60s` safety ceiling; iOS Safari uses **`110Hz→45Hz`** Web Audio sub-thump) until you tap **`I'M ON MY WAY (CONFIRM)`**. *(League players view their personal 4-round **`Your Matchups Tonight`** schedule inside `#league` Player View.)*
- **Bar TV Pairing (`#display`)**: Unpaired TV shows a 6-digit code **`###-###`** (**`10m` TTL**, `1.5s` poll) and `?pair=` QR. Director/Captain taps **`Pair TV`** (`#league` or 8-Ball **`Pair Bar TV`**) and enters **`###-###`**, or scans the TV QR directly.

---

**Manual Index & Editions**: [Complete Edition Index](./README.md) · [Live-Ops Edition Index](./live-ops/README.md) · [Printable HTML Card](./field-card-match-night.html) · *TableRun - A StolenThunda Product*
