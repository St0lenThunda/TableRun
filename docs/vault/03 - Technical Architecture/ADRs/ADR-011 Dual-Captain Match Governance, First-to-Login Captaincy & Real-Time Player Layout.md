# ADR-011: Dual-Captain Match Governance, First-to-Login Captaincy & Real-Time Player Layout

**Status**: Accepted · **Date**: 2026-10-28

## Context
League night operations in pool leagues (specifically Champ's 8-Ball League and similar 3-player, 4-round divisional formats) operate under distinct operational rules that differ from traditional bracket tournaments:
1. **Mutual Dual-Captain Scoring Authority**:
   - Official league match scorecards cannot be controlled by an unauthenticated single party. Both Home and Away captains must connect and agree on scores, handicap differential points, and final match results before the scorecard is considered official.
2. **First-to-Login Captaincy & Responsibility**:
   - In weekly bar leagues, players arrive with their smartphones and open the league URL (`/#league`).
   - The first player to connect for each team is tasked with official Team Captain duties (entering rack scores, verifying table assignments, approving lineup adjustments, authorizing substitute captains, and signing the match scorecard).
   - Players must be presented with an explicit warning of this scoring responsibility before claiming captaincy.
3. **Subsequent Teammate Experience (`#player` Live Match View)**:
   - Once a captain is established, subsequent teammates and spectators joining the match from their phones should not have confusing edit access or see a cluttered administrative scorecard.
   - Instead, teammates should receive a dedicated, real-time `#player` dashboard displaying the current match state, live scoreboard, active table game, their own upcoming rack schedule ("Your Matchups Tonight"), and a 1-tap toggle to inspect the full 4-round scoresheet in read-only spectator mode.
4. **Pre-Populated Lineups & Calendar-Aware Scheduling**:
   - Starting a match scoresheet previously required manual team and player data entry.
   - The league system needed to automatically resolve scheduled matchups from the 14-week division calendar, look up official team rosters, calculate total handicaps and per-round differential bonus points, and populate the starting 3-player lineup instantly.
5. **Mid-Match Lineup Adjustments & Changing of the Guard**:
   - If a captain leaves early or players swap positions between rounds, mutations must require mutual dual-captain sign-off with an audit log rather than unilateral changes.

---

## Decision

We enacted the **Champ's League Dual-Captain Governance & Real-Time Player Layout Architecture**:

1. **Per-Device Session & Role Composable (`useChampsSession.ts`)**:
   - Stores device session identity in `localStorage` (`tablerun_champs_device_session`).
   - Manages role assignment: `CAPTAIN` (for the first two players to claim responsibility) vs `PLAYER` (for subsequent teammates and spectators).
   - Provides seamless profile switching (`clearSession`, `openTeamPicker`).
   - Exports `selectLeagueTeamAndPopulate`, enabling 1-tap team selection from the 14-week schedule with automated lineup population.

2. **Team Picker & Captain Responsibility Warning Modal (`ChampsTeamPickerModal.vue`, `champsCaptains.css`)**:
   - **Step 1 (Team Selection)**: Shows Home and Away match cards with captain connection status pills (`Claimed` vs `Unclaimed`), plus a 1-tap pill strip of all 7 league teams.
   - **Step 2 (Player Selection & Role Routing)**:
     - **First to Login**: Displays the **Captain Scoring Responsibility** warning requiring explicit acceptance before granting scoring authority.
     - **Subsequent Logins**: Displays the **Captain Active** confirmation and connects the device directly in read-only **Player Mode**.
     - Supports custom substitute or guest shooter name entry.

3. **Dedicated `#player` Live Match State Layout (`ChampsPlayerMatchView.vue`, `champsPlayerMatch.css`)**:
   - Replaces the dense matrix scorecard with a sleek mobile dashboard for non-captain players and spectators.
   - **Live Battle Scoreboard**: Big typography match points, total round wins, and handicap differential alerts.
   - **Active Round Focus Card**: Displays the live rack in progress, break shot assignment, mini badges (`10-0`, `ERO`, `8OB`), and highlights the logged-in player's row with a cyan `YOU` pill badge.
   - **Your Matchups Tonight**: Displays the logged-in player's 4 scheduled racks across the 4 rounds (Round #, Opponent name + handicap, break vs rack assignment, and live score).
   - **Scoresheet Inspection**: 1-tap toggle to view the full 4-round paper matrix (`ChampsMatrixView`) in read-only spectator mode.
   - Accessible to captains via a **Player View** preview toggle in the modal top bar.

4. **Automated Lineup & Roster Population Engine (`champsRosterPopulationEngine.ts`)**:
   - `resolveScheduledMatchupForTeam`: Given any team, inspects the active/upcoming calendar week via `computeScheduleCalendarStatus` and resolves their scheduled opponent, table assignment, and date.
   - `autoPopulateMatchSheet`: Automatically builds the 3-player starting lineup with official player handicaps, cumulative team handicaps, and per-round differential points.

5. **Mutual Dual-Captain Governance & Changing of the Guard**:
   - **Dual Captain Authorization Bar** (`ChampsCaptainStatusBar.vue`): Real-time emerald/amber visual indicators showing whether both captains are connected.
   - **Drag-and-Drop Lineup Reordering** (`champsLineupEngine.ts`, `ChampsLineupApprovalModal.vue`): Lineup adjustments enter a pending state awaiting mutual captain sign-off before committing.
   - **Per-Round Lineup Adjuster** (`champsRoundLineupEngine.ts`, `ChampsRoundLineupAdjusterModal.vue`): Allows round-by-round pairing customizations with dual captain approval.
   - **Changing of the Guard** (`champsCaptainsEngine.ts`, `ChampsChangingOfTheGuardModal.vue`): Secure protocol for transferring captaincy with digital signatures and audit history.

6. **1-Click Root Landing Suite Integration (`LandingHero.vue`, `LandingPageView.vue`, `MobileNavDrawer.vue`)**:
   - Implemented Option 4 (Hybrid First-Class League Suite), providing direct 1-click modal launch from the landing page hero, feature grid, and mobile 8-ball navigation drawer without requiring tournament creation.

---

## Consequences

- **Pros**:
  - Full adherence to physical league night rules: no unilateral scorecard edits without mutual captain authorization.
  - Intuitive phone onboarding: players simply tap their team name, pick their identity, and are immediately routed to either captain duties or their live match dashboard.
  - Zero manual data entry: team lineups, handicaps, and round formulas populate automatically from official league season rosters.
  - Players on phones have a personalized experience tracking their individual matchups without getting lost in the 4-round paper matrix.
  - Strict compliance with the 500-line Anti-God Component Rule: all components remain under 475 lines with logic extracted into dedicated composables and domain engines.
- **Cons**:
  - Requires both captains to have a browser or device open during official match play to take advantage of dual-signature approvals. Unclaimed captain states default to open local edits for solo testing.

