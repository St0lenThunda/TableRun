# ADR-019: Champ's League Lineup Workflow Optimization, Pre-Match Dual Roster Drawer & Scorecard Lineup Management 🎱⚡

> **Status**: Accepted  
> **Date**: 2026-11-04  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Resolving field-testing friction in Champ's 8-Ball League matches: addressing one-sided lineup initialization, mounting orphaned lineup reordering and approval components on the official match scorecard, providing a dual-team pre-match lineup drawer, and harmonizing store persistence across round adjustments.

---

## 1. Context & Problem Statement

In competitive cue-sports league play (specifically Champ's 8-Ball League), teams field 3 players who play 4 round-robin rounds (12 racks total). The 3-player lineup order directly determines the match rotation:
- **Round 1**: $H_0 \text{ vs } A_0$, $H_1 \text{ vs } A_1$, $H_2 \text{ vs } A_2$ (Home Breaks)
- **Round 2**: $H_0 \text{ vs } A_1$, $H_1 \text{ vs } A_2$, $H_2 \text{ vs } A_0$ (Away Breaks)
- **Round 3**: $H_0 \text{ vs } A_2$, $H_1 \text{ vs } A_0$, $H_2 \text{ vs } A_1$ (Home Breaks)
- **Round 4**: $H_0 \text{ vs } A_0$, $H_1 \text{ vs } A_1$, $H_2 \text{ vs } A_2$ (Away Breaks)

Lineup slot placement is tactical. Furthermore, the team with lower cumulative handicap receives the handicap differential points added to their score in each round.

During real-world poolside operation, captains reported that the lineup setup and management process felt disjointed and "off":

1. **One-Sided Pre-Match Setup**:
   When a captain logged into [`ChampsTeamPickerModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsTeamPickerModal.vue), they were guided into [`ChampsLineupBuilder.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLineupBuilder.vue) to assign starters for *their own team only*. The opposing team's starters were silently auto-populated with the top 3 database members from [`champsRosterPopulationEngine.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/engine/champsRosterPopulationEngine.ts). When arriving at the table, captains often found the opposing team's roster was locked to players who weren't even present at the venue.

2. **Orphaned Lineup Reordering & Approval State Machine**:
   [`ChampsLineupManager.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLineupManager.vue) and [`ChampsLineupApprovalModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLineupApprovalModal.vue) were implemented with drag-and-drop, touch chevrons, and dual-captain sign-off rules (`pendingLineupProposal`). However, **neither component was mounted in [`ChampsMatrixView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue)** or the main league view. When a proposal was created in store tests, it had no UI manifestation on the actual scoresheet.

3. **No In-Match Lineup Access Before First Rack**:
   Once on the scorecard matrix, captains had no simple mechanism to adjust starting slots 1, 2, and 3 before Round 1 started without diving into per-round pairing overrides or wiping the entire match.

4. **Persistence Inconsistencies**:
   [`useChampsRoundLineups.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/composables/useChampsRoundLineups.ts) made out-of-band writes to raw `localStorage` strings rather than utilizing [`champsLeagueStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts)'s centralized `persistSheet()` and Dexie bridge.

---

## 2. Decisions & Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 ADR-019: CHAMP'S LEAGUE LINEUP OPTIMIZATION                 │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│ 1. PRE-MATCH DUAL    │ 2. SCORECARD LINEUP  │ 3. DUAL-CAPTAIN APPROVAL &    │
│    ROSTER DRAWER     │    MANAGER EMBED     │    SHARED-DEVICE WORKFLOW     │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ • Both Home & Away   │ • Mounted in matrix  │ • Prominent approval banner   │
│   starter picking    │ • Collapsible drawer │ • Dual digital signoff &      │
│ • Full roster & subs │ • 44×44px chevrons   │   1-tap single-phone approval │
│ • Live handicap diff │ • Pre-match 1-tap    │ • Centralized store bridge    │
│ • Lock & start match │   roster editing     │ • Clean Dexie persistence     │
└──────────────────────┴──────────────────────┴───────────────────────────────┘
```

### 2.1. Dual-Team Pre-Match Lineup Assembly in `ChampsTeamPickerModal.vue`
- Enhance the captain onboarding flow so that before a match is locked and started, the captain can review and set starters for **both teams** (Home & Away tabs) or switch between them seamlessly.
- Available shooters pool includes official team members and division substitutes.
- Live team handicap totals and differential bonuses update dynamically as shooters are assigned.

### 2.2. Scorecard-Integrated Lineup Manager in `ChampsMatrixView.vue`
- Add a prominent `[ 👥 Team Lineups ]` action button in the `teams-strip` of the matrix.
- When clicked, it toggles a sleek, high-contrast glassmorphic drawer containing [`ChampsLineupManager.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLineupManager.vue), allowing captains to inspect both teams' starting slots, reorder slots via Up/Down chevrons or drag-and-drop, and perform mid-match substitutions.

### 2.3. Dual-Captain Approval Banner & Single-Device Shared Approval
- Mount [`ChampsLineupApprovalModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsLineupApprovalModal.vue) directly at the top of [`ChampsMatrixView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue).
- When any lineup reorder is drafted, the approval banner appears immediately:
  - Supports individual captain sign-off (`Home Captain Approve` / `Away Captain Approve`).
  - Supports digital canvas pen signatures via `ChampsSignaturePad`.
  - Supports an expedited `[ ⚡ Approve Both (Single Device) ]` action when both captains are huddled over one phone or tablet.

### 2.4. Store & Persistence Unification
- Unify round proposals in [`useChampsRoundLineups.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/composables/useChampsRoundLineups.ts) to call `store.persistSheet()` and keep reactive state in sync.

---

## 3. Consequences & Verification

- **Eliminates Ghost Starters**: Captains can ensure the correct 3 shooters are positioned for both teams before break shot 1.
- **Accessible Reordering**: Up/Down chevrons and touch targets adhere to the $\ge 44 \times 44\text{px}$ touch target invariant.
- **No Stuck Proposals**: Lineup change proposals are immediately surfaced on the scorecard with instant resolution.
- **Verification**: Sub-second Vitest test suites (`npm run test:fast`) and TypeScript compiler verification (`npx tsc --noEmit`).

