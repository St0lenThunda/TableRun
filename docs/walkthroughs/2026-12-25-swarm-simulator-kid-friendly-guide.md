# Swarm Simulator: Kid-Friendly Real-World & Developer Guide

**Date**: 2026-12-25
**Status**: Completed ✅

## Summary
The **Swarm Simulator** (`#swarm`) is like a **video game practice mode** for a real pool hall.
Instead of waiting 4 hours for real people to finish pool games, the Swarm lets you pretend an entire tournament or league night happens in seconds.
You can test different numbers of pool tables (`1` to `16`) and players (`4` to `64`), break things on purpose to see if the app fixes them, and replay any bug using one magic number called a **Seed**.

---

## Think of It Like a Flight Simulator
Pilots practice flying in a simulator before they fly a real airplane with passengers.
The Swarm is your **pool hall flight simulator**:
- **Real Pool Night**: People get mad if a bracket freezes or a table breaks and nobody knows where to play.
- **Swarm Simulator**: You find and fix those problems on your laptop *before* anyone walks into the bar.

---

## Changes
- Documented step-by-step Swarm usage for development, bug hunting, and live real-world venue rehearsal.
- Added simple analogies for **Seeds**, **Checkpoints**, **Monte Carlo 100-runs**, and **Fault Injection**.

---

## Step-by-Step Guide (How to Use the Swarm)

### Step 1: Open the Pretend Pool Hall
1. Start TableRun on your computer:
   ```bash
   npm run dev
   ```
2. Open your browser and go to `#swarm`.
3. You will see a floating control bar (`SwarmControlDeck.vue`) and a map of pool tables (`SwarmFloorVisualizer.vue`).

### Step 2: Pick Your Pool Hall Setup
1. **Pick the Game (`Format`)**: Choose `Single`, `Double`, `League`, `9-Ball`, `10-Ball`, `Scotch`, or `Calcutta`.
2. **Pick `Tables` (`1` to `16`)**: How many pool tables does the bar have?
3. **Pick `Players` (`4` to `64`)**: How many players showed up tonight?
4. **Pick What You Want to Watch (`FLOOR`, `SPLIT`, or `TV`)**:
   - **`FLOOR`**: Watch the pretend pool tables light up as matches start and finish.
   - **`SPLIT`**: Watch the pool tables on one side and the real tournament bracket or league sheet on the other side.
   - **`TV`**: Watch the big Bar TV scoreboard just like customers see at the bar.

### Step 3: Press Play or Go One Step at a Time
- Click **Play** to watch the night happen automatically.
- Turn up the **Speed** (`1x`, `2x`, `5x`, `10x`, etc.) to fast-forward a 4-hour night into a few seconds.
- Click **Step** to move forward **one tiny event at a time** (like pressing pause and frame-by-frame in a video).
- Click any **Table** on the floor map to peek inside and see who is playing, the score, and the shot clock.

---

## Real-World Missions (How the Swarm Helps You)

### Mission A: "Will 32 Players Finish Before Midnight on 4 Tables?"
1. Set **Tables** to `4` and **Players** to `32`.
2. Click the **100x Monte Carlo** button.
3. The Swarm runs the tournament **100 different times** in a row very fast.
4. Check the summary to see how long the night takes on average and if any tables get jammed.

### Mission B: "What If a Pool Table Breaks Mid-Tournament?"
1. Start a tournament and press **Play** until matches are running.
2. Click **Report / Debug** to open the helper window (`SwarmReportAndDebugModal.vue`).
3. Switch to the **Debug** tab.
4. Click **Save Checkpoint**. This acts like saving your game before a boss fight!
5. Click **Table Breakdown**. The Swarm pretends someone spilled a drink or tore the cloth on Table 1.
6. Watch the **Recent Event History** list and the floor map to make sure the app moves matches safely to other tables.
7. Click **Rewind Checkpoint** to jump back in time and test another disaster (`88 dB Noise Spike`, `Shot Clock Foul`, or `Captain Dispute`).

### Mission C: "Someone Found a Weird Bug — How Do I Catch It?"
Every Swarm run uses a **Seed** number (like `42`).
Think of a **Seed** like a **Minecraft world seed**:
- If you type the exact same Seed (`42`) with the exact same Format, Tables, and Players, the **exact same matches and scores** happen every single time.
- When a bug happens, open the **Report** tab, click **Copy Seed**, and click **Download JSON**.
- Now you can replay that exact bug as many times as you need until your code fix stops it!

### Mission D: "Show a Bar Owner How TableRun Works in 60 Seconds"
1. Switch the view to **`TV`** or **`SPLIT`**.
2. Set **Tables** to match the owner's bar (for example, `6` tables).
3. Press **Play** at `5x` or `10x` speed.
4. The owner sees live scores, automatic table calls, and the Bar TV screen updating in real time without needing 16 real people holding pool cues.

---

## Automated Robot Testers (CLI Check)
Before you ship new code, let the computer run all 5 levels of Swarm tests automatically:

```bash
# Level 1: Basic features work
npx vitest run tests/e2e/swarm/tier1_features.test.ts

# Level 2: Weird numbers (1 table, 16 tables, 64 players)
npx vitest run tests/e2e/swarm/tier2_boundaries.test.ts

# Level 3: Two things happening at once
npx vitest run tests/e2e/swarm/tier3_interactions.test.ts

# Level 4: Huge busy bar night workload
npx vitest run tests/e2e/swarm/tier4_workloads.test.ts

# Level 5: Disasters and sneaky edge cases
npx vitest run tests/e2e/swarm/tier5_adversarial.test.ts
```

---

## Implementation Details
- **Pure Math Engine**: `SwarmSimulationContext` (`src/engine/swarm/core/simulationContext.ts`) runs a deterministic `Mulberry32PRNG` and a `MinHeapEventQueue` so virtual time never goes backward and replays stay 100% identical.
- **Live UI Bridge**: `useLiveVenueSwarm.ts` (`src/composables/useLiveVenueSwarm.ts`) connects virtual simulation events directly to `bracketStore`, `tableStore`, `leagueStore`, `ownerStore`, and `displayStore`.
- **Snapshot Rewind**: `createSnapshot` and `restoreSnapshot` freeze and restore the full simulation state for instant debugging.

## Files
- `src/components/swarm/SwarmPlaygroundView.vue` - Main `#swarm` container with `FLOOR`, `SPLIT`, and `TV` modes.
- `src/components/swarm/SwarmControlDeck.vue` - Controls for format, `Tables` (`1..16`), `Players` (`4..64`), playback, seed, and Monte Carlo runs.
- `src/components/swarm/SwarmReportAndDebugModal.vue` - Ending Report, JSON export, checkpoint save/rewind, and fault injection buttons.
- `src/engine/swarm/swarmReportEngine.ts` - Pure report builder and `EDGE_CASE_PRESETS` definitions.
- `src/composables/useLiveVenueSwarm.ts` - Live store bridge connecting Swarm events to TableRun's UI.
- `tests/e2e/swarm/` - Five-tier automated Swarm E2E test suite.

## Verification
- Verified all Swarm `.vue` component line counts stay under `500` lines (`SwarmControlDeck.vue` `466`, `SwarmPlaygroundView.vue` `253`, `SwarmReportAndDebugModal.vue` `296`).
- Verified `npm run lint -- --quiet`, `npx vue-tsc -b`, `npx tsc --noEmit`, and `npx vitest run src/composables/__tests__/useLiveVenueSwarm.test.ts src/engine/swarm/__tests__/swarmReportEngine.test.ts --reporter=dot` passed (`2` files, `4` tests).
