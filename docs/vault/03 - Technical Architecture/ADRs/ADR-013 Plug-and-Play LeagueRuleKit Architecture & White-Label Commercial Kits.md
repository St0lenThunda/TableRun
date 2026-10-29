# ADR-013: Plug-and-Play LeagueRuleKit Architecture & White-Label Commercial Kits

**Status**: Accepted · **Date**: 2026-10-29

## Context

TableRun's initial league implementation (`src/packages/champs-league/`) successfully digitized the official **Champ's 8-Ball Pool League** scoresheet, implementing 3-player rosters, 4 rounds (12 racks), 10-point must scoring, round-by-round handicap differentials, and dual-captain consensus governance.

However, as TableRun transitions into a commercial product line sold to pool halls, sports bars, and independent league operators, a fundamental architectural challenge emerges:
1. **Rule Variance Across Venues**:
   - Different pool leagues use completely different team sizes: 3-player (Champ's), 5-player (APA standard 8-ball), 4-player (VNEA standard), or 2-player (Scotch Doubles).
   - Scoring formulas vary: 10-Point Must (VNEA/BCA), 1-point per rack race-to-X, or APA ball-count percentages.
   - Handicap systems vary: FargoRate spotting, APA 23-rule skill level caps (SL 2–7), or raw scratch play.
   - Financial bylaws vary: weekly dues from $20 to $50, player registration start fees, and sanctioning levies.
2. **The Danger of Hardcoded Forking**:
   - Hardcoding rules per venue or maintaining separate git branches creates an exponential maintenance burden. Bug fixes or TV display improvements cannot be shared across venues.
3. **The Precedent: The `SportPack` Pattern**:
   - TableRun previously decoupled multi-sport tournament logic via the `SportPack` registry (`src/sports/types.ts`, `registry.ts`). A similar strategy pattern is required for league operations.

---

## Decision

We enacted the **Declarative `LeagueRuleKit` Strategy Architecture**:

### 1. The Declarative `LeagueRuleKit` Contract
We establish a strongly-typed TypeScript configuration contract that parameterizes all venue-specific policies while leaving the core engine physics and synchronization untouched:
```typescript
export interface LeagueRuleKit {
  id: string;                      // e.g. 'champs-8ball', 'metro-5man-apa', 'corner-pocket-scotch'
  name: string;                    // Human-readable title for banners and sheets
  version: string;
  venueInfo?: {
    venueName: string;
    tableNumbers: string[];
    logoUrl?: string;
  };
  rosterConfig: {
    playersPerTeam: number;        // 2, 3, 4, or 5
    substitutesAllowed: boolean;
    maxTeamHandicapCap?: number;   // e.g. 23 for APA
    minPlayersToAvoidForfeit: number;
  };
  matchFormat: {
    roundsCount: number;           // e.g. 4 or 5
    racksPerRound: number;
    breakRotation: 'HOME_AWAY_ROUNDS' | 'ALTERNATE_RACKS' | 'WINNER_BREAKS';
    customPairingMatrix?: number[][];
  };
  scoringSystem: {
    type: 'TEN_POINT_MUST' | 'RACK_COUNT_RACE' | 'APA_BALL_COUNT';
    maxRackScore: number;          // 10 for BCA/VNEA, 1 for race-to-X
    allowedBadges: ('10-0' | 'ERO' | '8OB' | 'BREAK_RUN' | 'DEFENSIVE_SHOT')[];
    computeDifferential: (homeHcp: number, awayHcp: number, roundNum: number) => {
      homeBonus: number;
      awayBonus: number;
    };
  };
  financialPolicy: {
    currencySymbol: string;
    weeklyTeamDues: number;
    playerStartFee: number;
    sanctionFeePerPlayer?: number;
    envelopeReconciliationMode: 'PREPAID_CREDIT_ALLOWED' | 'STRICT_ZERO_BALANCE';
  };
}
```

### 2. Strategy Pattern in Pure Engine Functions
- Mathematical calculations in `champsLeagueEngine.ts` accept the active `LeagueRuleKit` strategy.
- Formulas for handicap differential point allocation are passed into pure functions rather than hardcoded with `Math.min(diff, 3)`.

### 3. Dynamic Matrix & Roster Presentation
- Components (`ChampsMatrixView.vue`, `ChampsPlayerMatchView.vue`, `ChampsQuickScoreDrawer.vue`) dynamically render grid rows and columns based on `kit.rosterConfig.playersPerTeam` and `kit.matchFormat.roundsCount` via CSS variables (`--league-rounds-count`, `--league-team-size`).
- Touch hit targets remain strictly $\ge 44 \times 44\text{px}$.

### 4. White-Label Preset Loading
- Standard built-in rule kits (Champ's 8-Ball, Standard 5-Man, Scotch Doubles) are pre-registered in `leagueRegistry.ts`.
- Venues load their custom kit via URL parameters (e.g. `tablerun.com/?kit=sharkey-billiards-8ball#league`) or by scanning a venue-specific QR placard, instantly configuring local Dexie IndexedDB cache for offline play.

---

## Consequences

- **100% Codebase Reuse**: All pool halls and leagues share the same core engine, synchronization service, and PWA infrastructure.
- **Zero-Friction Sales Model**: Onboarding a new venue requires only drafting a single declarative JSON/TS rule kit rather than custom programming.
- **Deterministic Type Safety**: Rule kits are validated at compile-time by `npx tsc --noEmit` and covered by automated Vitest matrix suites.
- **Offline Resilience Maintained**: Because kits are declarative data objects, they cache seamlessly in IndexedDB without external network dependencies.

