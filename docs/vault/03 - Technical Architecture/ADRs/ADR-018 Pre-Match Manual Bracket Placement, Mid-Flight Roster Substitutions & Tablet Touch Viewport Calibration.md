# ADR-018: Pre-Match Manual Bracket Placement, Mid-Flight Roster Substitutions & Tablet Touch Viewport Calibration 🎱📱

> **Status**: Accepted  
> **Date**: 2026-11-03  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Resolving field-testing friction in live pool halls: enabling Tournament Directors to mirror physical chip draws, manually place or swap Round 1 opponents, execute mid-flight roster substitutions for no-shows, and deliver responsive touch ergonomics on 10-inch Android tablets (800px–1080px).

---

## 1. Context & Problem Statement

Field testing in live tournament environments revealed three critical operational mismatches between TableRun's automated bracket engine and physical pool hall procedures:

1. **Immutable Brackets & The "Chip Draw" Barrier**:  
   In competitive cue sports, Tournament Directors (TDs) routinely conduct **blind chip draws** (where players draw numbered chips from a bottle to determine bracket line placement) or manually position players to prevent travel partners from playing each other in Round 1. TableRun's bracket engine was strictly deterministic: players were automatically seeded via FargoRate or alphabetical binary-fold distribution ([`src/engine/bracket/seeding.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/seeding.ts)). Because bracket slots were immutable, a director could not mirror an in-progress physical draw board.

2. **Roster Lockdown & Last-Minute Volatility**:  
   Physical tournaments experience frequent last-minute changes: a registered player fails to arrive (no-show), a walk-in replacement arrives with cash in hand, or a player's name has a typo. Once a tournament was launched via [`TournamentSetupModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/setup/TournamentSetupModal.vue), the roster was sealed into IndexedDB. The only way to modify the roster was to completely wipe/reset the tournament and re-type all participants from scratch.

3. **10-Inch Tablet Viewport Breakpoint Gap (800px–1080px)**:  
   TableRun's responsive CSS previously bifurcated devices strictly at `@media (max-width: 768px)`. On 10-inch Android tablets (e.g. 1280×800 or 1920×1200 resolution, rendering ~800px to ~1024px CSS width in landscape):
   - The device was classified as a desktop PC monitor, disabling touch-friendly mobile round navigators.
   - Cascading media queries in [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) at `1040px` and `980px` aggressively hid button labels, titles, and progress pills, shrinking interactive targets down to 4.5px padding and violating the **44 × 44px touch ergonomics** standard.
   - Match cards (240px) and wide 40px canvas gaps forced excessive finger panning.

---

## 2. Decisions & Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│               ADR-018: OPERATIONAL FIELD RESILIENCE PIPELINE                │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│ 1. ROUND 1 SWAP      │ 2. ROSTER MANAGER &  │ 3. TABLET TOUCH ADAPTATION    │
│    ENGINE & UI       │    SUBSTITUTIONS     │    (800px - 1080px)           │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ • Pure swap function │ • Live Edit Roster   │ • 44×44px minimum hit targets │
│ • Validates unplayed │ • Substitute no-show │ • 210px compact card scaling  │
│ • Click-to-swap slot │ • Name & rating edit │ • Tablet round navigator pill │
│ • Mirrors chip draws │ • Recalculates byes  │ • Balanced lane view          │
└──────────────────────┴──────────────────────┴───────────────────────────────┘
```

### 2.1. Pure Round 1 Participant Swap Engine (`bracketStore.ts`)

1. **State Mutation Invariant**:
   - A swap is strictly valid if and only if **both target matches are in Round 1 and have zero recorded score progression** (`status === 'PENDING' && score === 0`).
   - Once a match begins scoring, its slot locks permanently to preserve downstream bracket tree graph integrity.
2. **Store Action (`swapRound1Participants`)**:
   - Takes `(matchIdA, slotKeyA, matchIdB, slotKeyB)`.
   - Swaps participant metadata (`player`, `fargoRate`, `isBye`) between the two match slots.
   - Defensively updates both memory state and IndexedDB (`db.matches.bulkPut`).
   - If one of the slots is a BYE, the engine automatically re-evaluates the BYE advancement flag (`isWinner: true` for the active opponent).

### 2.2. Live Roster Manager & Substitute Workflow (`RosterManagerModal.vue`)

1. **Toolbar Entry Point**:
   - A dedicated `[ 👥 Roster ]` button in [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) accessible to directors at any time before or during the tournament.
2. **Operations Supported**:
   - **Edit Participant**: Change spelling of player name or update FargoRate rating.
   - **Substitute No-Show**: Replace an enrolled player who has not yet played a match with a walk-in competitor. The engine updates the roster pool and replaces the player's presence in all unplayed matches while preserving prior historical logs.
   - **Financial Ledger Sync**: If the tournament tracks entry fees, changing or substituting a player checks payment status and reflects in the Payout Ledger.

### 2.3. Tablet Responsive Viewport Calibration (800px–1080px)

1. **Touch Target Enforcement (WCAG 2.5.5)**:
   - Ensure all director header controls retain a minimum **44 × 44px touch hit box** with `min-height: 44px` and comfortable horizontal spacing.
   - Replace aggressive `display: none` stripping with compact icon-and-text badges or structured dropdowns.
2. **Card & Canvas Proportions**:
   - Scale match cards from `240px` to `210px` on tablet viewports, allowing 3 full round columns to fit side-by-side in landscape without horizontal clipping.
   - Maintain the `MobileRoundNavigator` on tablet viewports as a compact floating dock so directors can jump directly to Finals, Losers, or Round 1 with a single thumb tap.

---

## 3. Consequences & Trade-offs

### Positive
- **100% Mirroring of Live Draws**: Directors can run TableRun in parallel with any live pool hall chip draw, wall sheet, or napkin bracket.
- **Zero-Panic Roster Corrections**: Dropouts and walk-in substitutes take 5 seconds to adjust without resetting the tournament.
- **Commercial Tablet Readiness**: 10-inch Android tablets and iPads operate cleanly poolside with one hand.

### Negative / System Constraints
- **Scope Limitation**: Once a player completes a match, their past results are immutable. Substitutions mid-tournament only apply to unplayed subsequent rounds (using the same model established in Champs League `ChampsMidMatchSubModal.vue`).

---

## 4. Implementation Steps

1. **Pure Engine**: Implement `swapRound1Participants` and `substituteTournamentPlayer` in [`bracketStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts).
2. **UI Controls**: Add slot-swapping click handlers in [`MatchCard.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MatchCard.vue) for unplayed Round 1 matches.
3. **Modal**: Implement `RosterManagerModal.vue` for live name edits and no-show substitutions.
4. **CSS Calibration**: Update tablet responsive breakpoints in [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) and [`BracketTree.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/BracketTree.vue).
5. **Verification**: Run `npm run test` and `npx tsc --noEmit`.

