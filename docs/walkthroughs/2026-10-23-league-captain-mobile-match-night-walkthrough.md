# 🎬 Feature Walkthrough: Mobile League Captain Match Night Journey 🎱

> **Date**: October 23, 2026  
> **Milestone**: Champ's 8-Ball League Mobile Captain Operating Suite (v0.4.0)  
> **Target Audience**: Team Captains, League Operators & Venue Directors  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

In traditional tavern pool leagues, team captains operate in high-friction environments: clutching physical pencils and paper scorecards, carrying cash envelopes, shouting over loud jukeboxes, and doing late-night mental math for 10-point handicaps.

TableRun delivers a **100% mobile-native match night workflow** for team captains that requires **zero app store downloads, zero account passwords, and zero administrative clutter**. Using their own smartphones, team captains manage their team’s entire evening—from arrival roster check-ins and all-cash envelope fee submissions, to 1-handed thumb scoring rail-side and legally binding dual-captain touch signatures.

---

## 🧭 The Captain's Chronological Match Night Journey

```mermaid
flowchart LR
    A["7:00 PM: Check-In\n(#league on mobile)"] --> B["7:15 PM: Lineup & Handicap\n(+4 Total/Round Auto-Calc)"]
    B --> C["7:30 PM: Dues & Envelopes\n($20 Team Cash Envelope)"]
    C --> D["8:00 PM: Match Scoring\n(1-Handed Quick Drawer)"]
    D --> E["10:45 PM: Dual Signatures\n(Touch Finger Attestation)"]
    E --> F["11:00 PM: Live Standings\n(Instant Division Sync)"]

    classDef stage fill:#1e293b,stroke:#0ea5e9,stroke-width:2px,color:#fff;
    class A,B,C,D,E,F stage;
```

---

## 📸 Visual Guided Tour

### 1. 7:00 PM — Arrival, Authentication & Schedule Verification
When the captain arrives at the venue, they open TableRun on their smartphone camera or navigate to the dedicated league route (`#league`). The app immediately launches the mobile-responsive **Champ's 8-Ball League Suite**.

![Mobile League Captain Entry](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/40_mobile_league_captain_entry.png)

* **Direct Mobile Entry**: In [`src/App.vue#L43-L53`](file:///Users/thunda/Desktop/Development/TableRun/src/App.vue#L43-L53), the application listens for the `#league` hash and automatically mounts [`ChampsLeagueModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLeagueModal.vue) full-screen on mobile devices.
* **Table & Matchup Clarity**: The captain taps **14-Week Schedule** to see their assigned table (e.g. Table 3), home/away designation, and current division seed.
* **Zero Password Churn**: The captain never encounters an App Store download gate or forgotten password prompt.

---

### 2. 7:15 PM — Roster Lineups & The Per-Round Handicap Engine
Next, the Home and Away captains verify their 3 starting shooters. The system calculates team handicap totals and immediately displays the official handicap differential banner.

![Mobile League Match Matrix](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/41_mobile_league_matrix_sheet.png)

* **Team Handicap Sums**:  
  - Home Team: $7 + 8 + 7 = \mathbf{22}$  
  - Away Team: $6 + 6 + 6 = \mathbf{18}$  
  - Cumulative Skill Difference: $\mathbf{4\text{ points}}$.
* **The "Total Per Round" Rule**: In standard Champ's 8-Ball rules, the 4-point differential is **not split up**—the full difference is added to the underdog's score in **every single round**:
  $$\text{Away receives } +4\text{ Handicap Points in Round 1, Round 2, Round 3, and Round 4}$$
  *(Total Match Handicap: $4 \times 4 = +16\text{ points})$*.
* **Official Visual Callout**: The prominent amber banner prominently displays: `"Away receives +4 / round"` in [`ChampsMatrixView.vue#L80-L86`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue#L80-L86).

---

### 3. 7:30 PM — All-Cash Envelope & Dues Submission
Before the first break, the captain flips to the **Dues & Financials** tab to record the team's match dues. Because pool leagues are strictly cash-based, TableRun provides a dedicated digital ledger that mirrors the physical paper envelope.

![Mobile Captain Dues Entry](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/44_mobile_captain_dues_entry.png)

* **1-Tap Standard Match Envelope ($20.00)**:  
  Includes $\$5 \times 3\text{ shooters} = \$15$ in nightly dues plus the $\$5\text{ team table fee}$ ($20 total cash).
* **Substitute & Start Fee Tracking**:  
  If fielding a new substitute, the captain checks `"First-Time Sub ($10.00)"` or logs regular shooter start fees ($35.00), automatically logging the payment into the division audit trail ([`ChampsDuesEntryForm.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsDuesEntryForm.vue)).
* **End-of-Season Transparency**: The captain can view their team's running prize pot contributions ($1,560.00 division purse) in real time.

---

### 4. 8:00 PM – 10:30 PM — Rail-Side 1-Handed Quick Scoring
During match play, the captain stands by the table holding a cue in one hand and their phone in the other. Tapping any rack cell in [`ChampsMatrixView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue) slides up the thumb-friendly **Quick-Score Drawer**.

![Mobile Quick Score Drawer](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/42_mobile_quick_score_drawer.png)

* **Thumb-Reach Numeric Keypad**: Large $48\text{px} \times 48\text{px}$ touch buttons for scores `0` through `10` positioned in the bottom 40% of the screen ([`ChampsQuickScoreDrawer.vue#L35-L48`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsQuickScoreDrawer.vue#L35-L48)).
* **1-Tap Quick Wins**: Tapping `"Quick Win (10)"` immediately awards 10 points to the winner.
* **Cue-Sports Achievement Toggles**:  
  - `10-0 Skunk`: Opponent failed to pocket a single ball.  
  - `ERO (Earned Run Out)`: Break and table run.  
  - `8OB (8-Ball on the Break)`: Pocketing the 8-ball on the break.
* **Auto-Advancement**: Pressing `"Next Rack"` automatically steps to Game 2, Game 3, or Round 2, allowing a captain to score an entire 12-game match in seconds.

---

### 5. 10:45 PM — Dual-Captain Finger Attestation & Verification
Once all 12 games are complete, both captains review the match aggregates. To eliminate post-match disputes, both captains must digitally sign the screen before scores are finalized.

![Mobile Touch Signature Pad](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/43_mobile_signature_pad.png)

* **HTML5 Canvas Touch Pad**: Both captains sign directly on the glass using their fingers ([`ChampsSignaturePad.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsSignaturePad.vue)).
* **Immutability Lock**: The engine ([`champsLeagueEngine.ts#L295-L302`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/engine/champsLeagueEngine.ts#L295-L302)) checks for both signatures. When both are present, `sheet.status` transitions to `'signed'`.
* **Dispute Safeguard**: Scores cannot be altered after signing. If either captain requests an edit, both signatures are invalidated, requiring re-certification by both teams.

---

### 6. 11:00 PM — Live Season Standings & Awards Cabinet
The moment the match is signed, TableRun instantly compiles division points, shooter MVPs, and superlative awards across the entire 14-week season schedule.

![Mobile Season Standings and Awards](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/45_mobile_season_standings_and_awards.png)

* **Automated Division Table**: Teams are ranked by Points, Match Win %, and Head-to-Head tiebreakers ([`ChampsSeasonStandingsTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsSeasonStandingsTab.vue)).
* **Top Gun MVP Leaderboard**: Individual shooter rankings tracked across raw points, average points per game, and win percentages ([`ChampsTopShootersTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsTopShootersTab.vue)).
* **10-Superlative Awards Cabinet**: Highlights achievements like *The Sniper* (most 10-0 skunks), *Feat King* (most EROs), and *Super-Sub of the Year* ([`ChampsAwardsShowcaseTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsAwardsShowcaseTab.vue)).

---

## 🏛️ Architectural Blueprint & Engineering Standards

### 1. Anti-God Component Rule (< 500 Lines)
All Champ's League modules adhere strictly to the project's **Anti-God Component Rule**:

| Component / Engine | Line Count | Primary Role |
| :--- | :---: | :--- |
| [`ChampsLeagueModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLeagueModal.vue) | 359 | Master modal container & navigation tabs |
| [`ChampsQuickScoreDrawer.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsQuickScoreDrawer.vue) | 494 | 1-handed mobile bottom sheet scoring pad |
| [`ChampsSignaturePad.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsSignaturePad.vue) | 268 | HTML5 touch signature canvas |
| [`ChampsDuesManagerTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsDuesManagerTab.vue) | 382 | Financial overview & fee schedule summary |
| [`ChampsDuesEntryForm.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsDuesEntryForm.vue) | 368 | Cash envelope & individual player fee inputs |
| [`champsLeagueEngine.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/engine/champsLeagueEngine.ts) | 401 | Pure calculation engine (handicaps & awards) |
| [`champsLeagueStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts) | 275 | Pinia state management & persistence |

### 2. Single Source of Truth (SSOT)
- Canonical league state lives exclusively in [`useChampsLeagueStore`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts).
- Persisted locally in `localStorage` and synchronized across devices via [`syncService.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts).
- 100% offline-ready: Captains can score in basement pool rooms with zero cellular data; state syncs automatically when reconnected.

---

## ✅ Quality & Test Verification

- **Unit Test Suite**: **143 / 143 tests passing** across 22 test files (`npm test -- --run`).
- **Type Safety**: Passed `npx tsc --noEmit` with **0 errors**.
- **Browser Tested**: Visual validation completed across mobile viewports (iPhone 414x896) and desktop displays via Chrome DevTools MCP.
