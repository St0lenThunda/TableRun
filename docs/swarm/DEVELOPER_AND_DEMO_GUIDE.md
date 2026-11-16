# TableRun Swarm Simulation: Developer & Demo Guide

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: AUTHORITATIVE DEVELOPER ONBOARDING & SALES DEMO PLAYBOOK  
> **Target Audience**: Core Engineers, Integration Partners, Sales Executives, Tournament Directors  
> **Subsystem**: `src/engine/swarm/`  

---

## 1. Developer Quick-Start: Setting Up & Running

### Environment & Tooling Prerequisites
- **Node.js**: v20+ recommended
- **Test Runner**: Vitest (`npm run test:fast`)
- **TypeScript**: Strict typechecking (`npx tsc --noEmit`)

### Validating Your Local Installation
Run the automated test loop to verify that all 163 E2E test cases pass in under 200ms:

```bash
# Run all swarm tests with sub-second feedback
npm run test:fast tests/e2e/swarm

# Full type-check validation
npx tsc --noEmit
```

Expected output:
```
✓ tests/e2e/swarm/tier1_features.test.ts (75 tests)
✓ tests/e2e/swarm/tier2_boundaries.test.ts (75 tests)
✓ tests/e2e/swarm/tier3_interactions.test.ts (8 tests)
✓ tests/e2e/swarm/tier4_workloads.test.ts (5 tests)

Test Files  4 passed (4)
Tests       163 passed (163)
Duration    ~182ms
```

---

## 2. Five-Minute Tutorial: Your First Headless Simulation

This minimal script demonstrates how to create a deterministic simulation context, register a venue with tables, register two player agents with differing FargoRates, and simulate a match rack:

```typescript
import { SwarmSimulationContext } from 'src/engine/swarm/core/simulationContext';
import type { BaseAgent, TableEntity, VenueEnvironment } from 'src/engine/swarm/core/types';

// 1. Initialize Context with a Master Seed
const context = new SwarmSimulationContext({
  seed: 0xdeadbeef,
  startVirtualTime: 0,
});

// 2. Register Physical Venue & Tables
const poolHall: VenueEnvironment = {
  id: 'venue_main',
  name: 'Corner Pocket Billiards',
  capacity: 80,
  tables: [
    {
      id: 'table_1',
      venueId: 'venue_main',
      tableNumber: 1,
      size: '9ft',
      state: 'AVAILABLE',
      currentMatchId: null,
      clothWear: 0.95,
    },
  ],
  getAvailableTables() {
    return this.tables.filter((t) => t.state === 'AVAILABLE');
  },
  occupyTable(tableId, matchId) {
    const table = this.tables.find((t) => t.id === tableId);
    if (table) {
      table.state = 'IN_MATCH';
      table.currentMatchId = matchId;
    }
  },
  liberateTable(tableId) {
    const table = this.tables.find((t) => t.id === tableId);
    if (table) {
      table.state = 'AVAILABLE';
      table.currentMatchId = null;
    }
  },
};
context.registerVenue(poolHall);

// 3. Register Player Agents with Simulated Attributes
const playerA: BaseAgent = {
  id: 'player_a',
  role: 'PLAYER',
  name: 'Alex "The Ghost" Rivera',
  handleEvent(event, ctx) {
    // Respond to table calls
    if (event.type === 'PLAYER_CALLED_TO_TABLE') {
      return [
        ctx.schedule('PLAYER_CONFIRMED_ARRIVAL', this.id, 15000, {
          tableId: 'table_1',
        }),
      ];
    }
    return [];
  },
  getStateSnapshot() {
    return {
      id: this.id,
      role: this.role,
      name: this.name,
      attributes: { fargoRate: 680, stamina: 1.0, tilt: 0.0 },
    };
  },
};
context.registerAgent(playerA);

// 4. Schedule Initial Match Call
context.schedule('PLAYER_CALLED_TO_TABLE', 'player_a', 0, {
  matchId: 'match_101',
  tableId: 'table_1',
});

// 5. Step Through Discrete Events
while (!context.eventQueue.isEmpty()) {
  const step = context.step();
  console.log(`[${context.formatVirtualTime()}] Event: ${step.event?.type} -> Target: ${step.event?.targetId}`);
}
```

---

## 3. How to Author a Custom League Format Adapter

To introduce a new game type or tournament ruleset, implement the `SimulationLeagueAdapter` contract in 5 clean steps:

```typescript
import type {
  SimulationLeagueAdapter,
  LeagueConfig,
  RackResult,
  SimulationContext,
  SimulationEvent,
} from 'src/engine/swarm/core/types';

export class CustomSpeedPoolAdapter implements SimulationLeagueAdapter {
  public readonly format = 'SPEED_POOL';
  private config!: LeagueConfig;
  private currentRack = 1;

  // Step 1: Initialize format parameters
  public initialize(config: LeagueConfig, context: SimulationContext): void {
    this.config = config;
  }

  // Step 2: Implement pure rack simulation math
  public simulateRack(matchId: string, context: SimulationContext): RackResult {
    const prng = context.getPrngStream('match', matchId);
    const winnerId = prng.nextBoolean(0.5) ? 'player_1' : 'player_2';
    const loserId = winnerId === 'player_1' ? 'player_2' : 'player_1';
    const isERO = prng.nextBoolean(0.1); // 10% break and run rate

    return {
      rackNumber: this.currentRack++,
      winnerId,
      loserId,
      winnerScore: 1,
      loserScore: 0,
      durationMs: prng.nextInt(45000, 180000), // 45s to 3 min
      feats: {
        ero: isERO,
        breakAndRun: isERO,
        eightOnBreak: false,
        shutout: true,
      },
    };
  }

  // Step 3: Determine match completion threshold (e.g. Race to 5)
  public isMatchComplete(matchId: string, context: SimulationContext): boolean {
    return this.currentRack > (this.config.raceTo ?? 5);
  }

  // Step 4: Emit completion & bracket advancement events
  public onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    return [
      context.schedule('MATCH_COMPLETED', matchId, 0, {
        format: this.format,
        totalRacks: this.currentRack - 1,
      }),
    ];
  }
}
```

---

## 4. Stakeholder Demo Playbook (3 High-Impact Scripts)

Use these three scripted demonstrations during client walkthroughs, operator pitches, or investor meetings.

---

### Demo 1: "The 10-Second Season"
**Audience**: Pool Hall Franchise Executives, League Regional Directors  
**Core Objective**: Prove that TableRun eliminates scheduling bottlenecks, models multi-venue table packing, and automates cash dues accounting.

#### Narrative Script:
> *"Organizing a 14-week traveling league across 4 different pool halls usually takes weeks of guesswork and Excel tweaking. With TableRun, we simulate the entire 14-week season before printing a single scoresheet."*

#### Step-by-Step Action:
1. Open terminal or browser visualizer.
2. Run `tier4_workloads.test.ts` (Workload 4.1):
   ```bash
   npx vitest run tests/e2e/swarm/tier4_workloads.test.ts -t "Workload 4.1"
   ```
3. Highlight Key Metrics in console/UI:
   - **Total Racks Simulated**: 336 individual racks.
   - **BYE Integrity**: Verify that teams on BYE were strictly assigned `tableNumber: null` without dead table allocations.
   - **Cash Dues Envelope Ledger**: Show exact cash reconciliation:
     $$\text{Dues Collected} = 8\text{ teams} \times \$20/\text{week} \times 14\text{ weeks} = \$2,240.00$$
   - **Elapsed Wall-Clock Time**: `< 30 milliseconds`.

#### Closing Pitch Point:
> *"In less than a tenth of a second, we've verified that no venue is over-booked, every team plays equal home and away matches, and cash accounting balances down to the penny."*

---

### Demo 2: "The High-Stakes Calcutta Drama"
**Audience**: Billiard Room GMs, Tournament Directors, Serious Competitors  
**Core Objective**: Demonstrate high-stakes tournament realism: Calcutta bidding, 50% player buy-backs, Losers bracket runs, Grand Finals Reset, and 2:00 AM purse chops.

#### Narrative Script:
> *"Saturday night tournaments live or die by the Calcutta auction and the integrity of the bracket. Watch how TableRun models spectator bidding, player equity, and the dramatic sudden-death reset."*

#### Step-by-Step Action:
1. Run Tier 4 Workload 4.2:
   ```bash
   npx vitest run tests/e2e/swarm/tier4_workloads.test.ts -t "Workload 4.2"
   ```
2. Walk the audience through the generated event log:
   - **The Auction**: 64 lots auctioned. Gross purse: $\$12,800$. House fee (10%): $\$1,280$. Net prize purse: $\$11,520$.
   - **50% Player Equity Buy-Back**: Point out the timestamped buy-back events where players purchase their 50% stake within the 15-minute window.
   - **Grand Finals Reset**: Point to the exact event sequence where the Losers Bracket champion beats the undefeated Winners Bracket leader, triggering `GRAND_FINALS_RESET`.
   - **Late-Night 3-Way Chop**: At 2:00 AM, the finalists agree to chop. Show how the engine divides the purse into clean, crisp $\$10$ bill denominations with zero rounding leakage.

#### Closing Pitch Point:
> *"No more late-night math arguments or messy bracket sheets. The entire Calcutta lifecycle and tournament payout is governed transparently."*

---

### Demo 3: "Poolside Disaster Recovery: The Ripped Cloth"
**Audience**: Referees, Shift Managers, Poolside Operators  
**Core Objective**: Showcase operational resilience and one-handed poolside tablet ergonomics.

#### Narrative Script:
> *"It's 10:30 PM. A player's cue stick tears the cloth on Table 3 during an 8-ball match. In a traditional tournament, this creates chaos and lost scores. In TableRun, watch how we relocate the match in two taps."*

#### Step-by-Step Action:
1. In the Poolside UI (`SwarmFloorVisualizer.vue`), tap Table 3.
2. Select **"Flag Maintenance (Cloth Tear)"**.
3. TableRun immediately emits `TABLE_MAINTENANCE_REQUIRED` and queries the venue fleet for the nearest available 9ft table (Table 7).
4. Tap **"Confirm Relocation"** (large 44×44px hit target).
5. The engine emits `TABLE_RELOCATED`:
   - Table 3 transitions to `MAINTENANCE`.
   - Table 7 transitions to `IN_MATCH`.
   - All rack scores (Alex Rivera leading 4-3) are preserved with zero score loss.
   - A 5-minute warmup interval (`TABLE_WARMUP_START`) is scheduled on Table 7 before resuming match play.

#### Closing Pitch Point:
> *"Designed for poolside operation: dark mode, high contrast, 44px buttons, and complete disaster recovery with one hand."*

---

## 5. Poolside Touch Ergonomics Verification

When developing or customizing UI components for TableRun (`src/components/swarm/`):
- **44 × 44px Hit Target Rule**: All clickable buttons, stepper controls, and action sheet triggers must maintain at least `min-height: 44px; min-width: 44px;`.
- **Zero Component Math**: Use computed Pinia getters (`useSwarmStore`); never compute Fargo probabilities or handicap differentials in `<template>` bindings.
- **Glassmorphic Contrast**: Pool halls are dark environments with bright table overheads. Always use crisp borders (`border border-white/10`) and vivid accent tokens (`var(--accent)`). Never use subtle low-contrast gray text.
