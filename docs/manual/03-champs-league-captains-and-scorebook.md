# 03 · Champ's 8-Ball League: Captains & Scorebook (`#league`, v0.19.0)

**Previous:** [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) · [Manual Index](./README.md) · **Next:** [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) · **Quick Card:** [Match Night Field Card](./field-card-match-night.md) ([HTML](./field-card-match-night.html))

---

## 1. Venue Entitlement Gate & Opening `#league`

Champ's 8-Ball League (`v0.19.0`) is a gated multi-phone match-night suite (`src/packages/champs-league/`).

### Entitlement Rules (`evaluateVenueLeagueEntitlement`)
- **Owner Bypass**: When `#owner` / `#admin` is authenticated in the current session, `#league` is always accessible.
- **Sanctuary Exemption**: **Champ's North Sanctuary** (`champs-billiards` / `champs-north`, `venue-champs-billiards`) is permanently exempt (`Champ's North Sanctuary Exempt`).
- **Commercial Venues**: Require **`leagueEnabled === true`** **AND** `subscriptionStatus` in **`ACTIVE`**, **`TRIAL`**, or **`LIFETIME`**. Venues marked `DUE` or `PAST_DUE` are blocked.
- **URL Guard Behavior**: Navigating directly to `#league` (or tapping Landing CTAs) without entitlement triggers `"League Night Suite requires an active Venue League License."` and strips `#league` from the URL. *(Note: Internal in-app menu drawers open the modal directly for licensed operators.)*

### Opening the Suite
- Direct URL: `<origin>/#league` (or `?channel=<slug>#league`).
- Landing Page: Tap **`League Night`** / **`League Suite`**.
- Director Workspace: Open **`Suites`** (`EventHubDropdown`) or **`Overflow → League Score Sheet (Champ's)...`**. *(Lab/training note: `#bracket` overflow **`DEMO & TEST SUITE → Champ's League Demo Sheet`** loads a completed sample sheet.)*

---

## 2. Suite Layout: Top Bar & 4 Main Tabs

![Champ's 8-Ball League Score Sheet and Dual-Captain Status](./assets/screenshots/03-champs-league-scorebook.png)

### Top Bar Controls
- **`Pair TV`** — Opens `Pair Bar TV Screen` (`LEAGUE` feed) to claim a TV's 6-digit `###-###` code.
- **`Pick Team` / `🛡️ Captain` / `👤 Player`** — Reopens team/operator selection or shows your active role.
- **`Sign Out`** — Confirms **`Unassign Device & Sign Out?`** and clears local device session.
- **`Player View` / `Captain View`** — Lets a captain preview the teammate experience without surrendering captaincy.
- **`Demo`** *(Complete / Training Only)* — Loads a completed sample scoresheet (`Rack 'Em Up` vs `Corner Hustlers`) guarded by `Load Demo Scoresheet?` if racks already contain scores.
- **`Reset`** — Clears all rack scores, badges, and signatures on the active sheet after `Reset Match Scoresheet?` confirmation.
- **`Print`** — Invokes browser print view; print CSS hides navigation bars and quick drawers while appending the official branding footer.

### 4 Main Navigation Tabs
1. **`Score Sheet`** — 4-round team lineup, 1-sided rack scoring, dual-captain sync, and signatures.
2. **`14-Wk Schedule`** — Full 14-week Thursday schedule, table assignments, and `Season Start` alignment.
3. **`Standings & Honors`** — Team standings, top shooters, `Shooter of the Week`, superlatives, and milestone clubs.
4. **`Dues & Cash`** — All-cash weekly dues ledger, individual/team payments, and audit trail.

---

## 3. 3-Step Match Onboarding (`ChampsTeamPickerModal`)

When you open `#league` with no active device session, the 3-step onboarding modal opens automatically:

1. **Step 1A & 1B — Team & Match Date**:
   - Choose your team from the 7-team roster grid (**`#1 Newby's`** through **`#7 Alpha Cues`**; cards show `Cap: <name>` or `Captain Open` and mark **`BYE Week (No Scheduled Match)`**).
   - Pick tonight's week card (`Wk <N>`, `vs <opponent> • Table <N>`) or choose a custom date (`Choose match date`), then tap **`Load Scoresheet & Roster`**. Scheduled BYE weeks (`Resting (BYE Week)`) are disabled.
2. **Step 2 — Device Operator & Captain Responsibility (`Who's holding this device?`)**:
   - Filter **`Roster`**, **`Subs`**, or **`All`**, or tap **`+ Add Guest / Unlisted Substitute`** (assigning Handicap `5`–`10`).
   - Claim role:
     - If no captain is active yet on your side: tap **`I Accept Captain Responsibility`** or **`I am just a Player (Pass Captaincy)`**.
     - If a captain is already active on your side: tap **`Connect as Team Player`**.
3. **Step 3 — Pre-Match Lineup Setup (`Who's Playing Tonight? • Lineup Setup`)**:
   - Switch between **`HOME`** and **`AWAY`** pills, confirm both 3-shooter starting lineups, inspect the live **`Handicap Bonus:`** footer, and tap **`Lock In Lineups & Start Match`**.

### In-Sheet Match Controls
Inside **`Score Sheet`**, captains can adjust **`Date:`**, switch **`Table:`** (`Table 1..N`), start a fresh **`New Match`** (`Start New Match Scoresheet` with `Slot 1..3` dropdowns), **`Promote Sub`**, or toggle **`Lineups` / `Hide Lineups`**.

---

## 4. `Roster | Bench | Sub` 1-Tap Lineup Builder & Mid-Match Governance

TableRun replaces fragile drag-and-drop with **`44px+`** poolside touch controls (`ChampsLineupBuilder.vue`):

- **Filter & Totals**: Toggle **`Roster (N)`**, **`Subs (N)`**, or **`All (N)`** while monitoring **`Team Handicap: <total>`**.
- **3 Starting Slots (`TONIGHT'S 3 STARTING SHOOTERS`)**:
  - **`SLOT 1 · Lead-Off Break`**
  - **`SLOT 2 · Middle`**
  - **`SLOT 3 · Anchor`**
- **1-Tap Positioning**: Use **`[▲]`** / **`[▼]`** nudges, **`Swap`** (`Targeted`), **`+ S1` / `+ S2` / `+ S3`** (`Put in Slot N`), and the **`Roster | Bench | Sub`** 3-state chips on every player row.
- **Edit Scope**: Pre-match setup lets one device fill both sides; once the match is live, `ChampsLineupManager` locks the opposing team's roster so you can only edit your own side.

### 4-Round Rotation & Uncapped Handicap Differential
| Round | Break | Matchups |
|---|---|---|
| **Round 1** | Home Breaks | `H0 vs A0`, `H1 vs A1`, `H2 vs A2` |
| **Round 2** | Away Breaks | `H0 vs A1`, `H1 vs A2`, `H2 vs A0` |
| **Round 3** | Home Breaks | `H0 vs A2`, `H1 vs A0`, `H2 vs A1` |
| **Round 4** | Away Breaks | `H0 vs A0`, `H1 vs A1`, `H2 vs A2` |

Each round, the team with the lower cumulative 3-shooter handicap automatically receives **`|Home − Away|` bonus points** on the official scoresheet (uncapped in `champsLeagueEngine.ts`).
> **TV Banner Note:** `TvLeagueScoreboard` on `#display` caps its visual header badge text at `+3`, while the official `#league` scoresheet always awards the full uncapped differential.

### Mid-Match Governance & Dual Approval
- **Post-Score Slot Reorder**: Swapping slots after any rack score exists triggers **`Lineup Reorder Pending Dual Approval`**, requiring both Home and Away **`Approve Lineup`** (or **`⚡ Quick Approve Both (Shared Device)`** if scoring on one tablet).
- **Round-Specific Pairings (`Pairings`)**: Adjust a single round's pairings via dual-captain **`Round N Lineup Pending Dual Approval`**.
- **Mid-Match Substitution (`Sub Player` / `Mid-Match Sub`)**: Preserves all completed prior rounds intact, updates future round snapshots and handicap differentials, and records the change in `lineupAuditLog`.
- **Sub Promotion (`Promote Sub`)**: Upgrades a temporary sub to the permanent roster and records the **`+$25.00`** upgrade fee (`$35` regular start minus `$10` initial sub play).

---

## 5. Multi-Phone Co-Captain Sync, Spectator Lock & `Changing of the Guard`

- **Shared Room Auto-Convergence**: Both captains' phones automatically join **`champs-billiards-8ball`** (unless overridden by `?channel=<slug>`).
- **Per-Side Defensive Merge (`mergeTwoSheetsBySide`)**: Home updates (`homeSideUpdatedAt`) and Away updates (`awaySideUpdatedAt`) merge independently so neither captain overwrites the other's racks. Active `ChampsQuickScoreDrawer` inputs and open historical sheets are protected from background overwrites.
- **Captain Login Toasts**: When the opposing captain connects, a 5-second toast fires: `"🛡️ Home/Away Captain <name> (<team>) logged in!"` and the status bar transitions from **`Waiting for Captains`** to **`Dual Captains Connected`**.
- **Cross-Table Spectator Lock**: Tapping another table (`T1` / `T2` / `T3`) in `ChampsMultiTableLiveBar` switches your device into **`👁️ SPECTATOR VIEW`** (**`Scoring Locked`**) with a **`Back to My Table N`** button.
- **`Changing of the Guard` (Captain Handover)**:
  1. Tap **`Changing of the Guard`** in the captain status bar.
  2. Select `Home` or `Away`, pick the incoming captain from roster chips (or custom name), and pick/enter a reason (default: `"Has to go home early"`).
  3. Tap **`Request Dual Captain Approval`**; both captains tap **`Approve Handover`** (logged permanently in **`Match Handover History`**).
  4. The outgoing captain taps **`Sign Out`** / **`Unassign Device`** to clear their local captaincy.

---

## 6. 1-Sided Scorebook, Auto-Fill, Signatures & Historical Editing

Tap any rack cell to open **`ChampsQuickScoreDrawer`**:
- Enter **`0`–`10`** points for your shooter and tag achievements (**`10-0`**, **`ERO`**, **`8-Break`** / **`8OB`**). *(Champ's 8-Ball League uses pure 10-point rack scoring—there are no defense counts or foul counters.)*
- **1-Sided Score Inference (`inferOpponentRackScore`)**:
  - Entering **`0`–`9`** on the keypad automatically sets the opponent's rack score to **`10`**.
  - Entering **`10`** on the keypad sets an unset opponent score to **`0`** (and auto-flags **`10-0`**).
  - **Important Button Nuance:** Tapping the **`Winner (10 pts)`** shortcut calls `quickWin()`, which sets an unset opponent score to **`5`** rather than `0` (whereas tapping **`10`** on the numeric keypad sets `0`).
  - Tap **`Auto-Fill Opp`** in the banner to batch-complete any remaining inferred opponent cells across all 4 rounds.
- **End-of-Match Signatures**: Signature buttons remain locked (`End of Match Only (Rounds 1-4 Complete)`) until all 12 racks across Rounds 1–4 are scored; then tap **`Sign Final Match Score`** to capture both captain signatures.
- **Historical Archive & Editing (`Edit Sheet`)**: Past weeks (Weeks 1–9 seeded archive plus saved Dexie sheets) open read-only as **`📜 HISTORICAL ARCHIVE`**. Tap **`Edit Sheet`** to convert the archived ID into a live syncable sheet, apply corrections, and tap **`Return to Live Match`** when done.

---

## 7. Player Mode Preview vs. Teammate View

Teammates who select **`Connect as Team Player`** (or captains toggling **`Player View`**) see `ChampsPlayerMatchView`:
- Live Home vs. Away battle card and active round focus.
- Personal 4-round schedule (**`Your Matchups Tonight (<name>)`**) showing **`You Break`** vs **`You Rack`**, opponent handicap, and `Up Now` / `Upcoming` pills.
- **`View Whole Official 4-Round Scoresheet`** for read-only matrix inspection.

*(See [Chapter 04 · League Night Players](./04-players-haptics-and-bar-tvs.md#2-league-night-players-league-player-view) for the player-side guide.)*

---

## 8. 14-Week Schedule (`14-Wk Schedule`) & Standings (`Standings & Honors`)

- **`14-Wk Schedule`**: Displays the full 14-Thursday slate with **`From Today`**, **`Next Match`**, and **`All Weeks`** filters, table capacity selector (**`Tables: 3 | 4 | 5`**), **`Half`**, **`Team`**, **`Table Cards`** vs **`Score Sheet Grid`**, automatic table-conflict badges, and BYE protection (`No Table`). Directors can adjust **`Season Start`**, which automatically inserts the 1-week Thanksgiving break skip at **Week 13**.
- **`Standings & Honors`**: Contains 5 sub-tabs showcasing team rankings, top shooters, **`Shooter of the Week`**, 8 season superlatives, **`Skunk Hunter Club`**, and **`Iron Man Club`**.
  > **Data Snapshot Note:** Season standings, top shooters, and awards reflect the curated Week 9 snapshot dataset (`seasonStats`) rather than live auto-recomputation from newly scored racks, whereas `Dues & Cash` updates immediately in real time.

---

## 9. All-Cash Dues & Audit Trail (`Dues & Cash`)

Champ's League enforces a **`💵 Strictly Cash Policy`** (`💵 Cash in Hand` and `✉️ Cash Envelope`):

| Fee Item | Amount |
|---|---|
| Regular Weekly Start | **`$35.00`** |
| Sub First Play | **`$10.00`** |
| Player Night Fee / Table Fee | **`$5.00`** / **`$5.00`** |
| Weekly Envelope Total (`$15` players + `$5` table) | **`$20.00`** |
| Sub-to-Permanent Roster Upgrade (`Promote Sub`) | **`+$25.00`** |

- **Ledger Metrics**: Tracks `Total Cash on Hand`, `Division Prize Pot`, `Total In Arrears`, and `Weekly Envelope`.
- **7-Team Ledger**: Displays **`PAID`**, **`OWING`**, and **`PREPAID`** (`-$X.XX*`) status with **`+ Pay`** quick entry (`By Team` or `By Individual` presets).
- **Audit Trail & Voids**: Every cash entry writes to **`Payment History & Audit Trail`**. Correct mistakes by clicking **`Void`** on the erroneous transaction (seeded `BASE` initialization rows cannot be voided). *(Lab/Complete note: `Reset Baseline` restores the initial Week 7 seeded ledger after `Reset Dues Ledger?` confirmation.)*

---

## 10. Dynamic `3`–`8` Table Stepper & Multi-Venue Room Picker (`v0.25.0`)

- **Live Table Scaling (`ChampsMultiTableLiveBar`)**: Use the **`-`** and **`+`** stepper buttons (`Tables: 3..8`) to add or remove venue tables mid-night. Removing a table automatically rebalances any active `liveSheets` or `activeSheet` from the closed table onto active tables (`1..validCount`).
- **Multi-Venue & Simultaneous Event Rooms (`Room` Button)**:
  - Tap **`Room`** in the `#league` header to open `ChampsChannelPickerModal`.
  - Enter a custom slug (8–64 chars, e.g. `joes-bar-8ball` or `joes-bar-9ball`) or tap **`New Random Room`** to isolate a bar or run two simultaneous league divisions in the same venue without colliding on the default `champs-billiards-8ball` channel.
  - Tap **`Copy`** on the **`Co-Captain & TV Invite Link`** (`?channel=<slug>#league`) so home/away captains and Bar TVs join the exact same room. *(Run each simultaneous league division on separate devices or browser profiles so local IndexedDB sheets stay separate.)*

---

**Previous:** [02 · Tournament Director & Payouts](./02-tournament-director-and-payouts.md) · **Next:** [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md)
