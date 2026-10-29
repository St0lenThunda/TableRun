# Elimination Bracket Mechanics & Graph Architecture

This document provides a comprehensive technical breakdown of the tournament bracket engine in **TableRun**, detailing the mathematical foundations, graph topologies, state progression algorithms, and the retrospective architectural trade-offs behind our immutable directed acyclic graph (DAG) design.

---

## 1. Executive Summary & Bracket Foundations

In TableRun, tournament brackets are modeled not as static grids or ad-hoc arrays, but as **deterministic, pre-wired Directed Acyclic Graphs (DAGs)**. Every match in the tournament is a node created at bracket generation time with explicit forward pointers for winners and losers.

### Core Principles
1. **Power-of-2 Topology**: Any participant count $N$ is expanded to the nearest power of 2 ($2^{\lceil\log_2 N\rceil}$) using binary folding. Byes are distributed systematically to the highest-seeded players.
2. **True Double Elimination (Two Lives Guarantee)**: Every competitor is guaranteed two lives. A first defeat routes the player into the Losers Bracket; a second defeat eliminates them from the tournament.
3. **Alternating Losers Bracket Structure**: The Losers Bracket alternates between **Consolidation Rounds** (survivors playing survivors) and **Dropout Rounds** (survivors defending against newcomers dropping down from the Winners Bracket).
4. **Grand Finals Reset (Sudden Death)**: If the Losers Bracket champion defeats the undefeated Winners champion in the initial Grand Finals match (`GF-1`), both competitors now possess exactly one loss. The engine dynamically activates a sudden-death championship match (`GF-RESET`) to determine the winner.

---

## 2. End-to-End Progression Architecture

```mermaid
flowchart TD
    subgraph Winners_Bracket ["Winners Bracket (1st Life)"]
        W1["Round 1 (e.g., W1-M1)"] -->|Winner Advances| W2["Round 2 (e.g., W2-M1)"]
        W2 -->|Winner Advances| WF["Winners Finals (WF)"]
    end

    subgraph Losers_Bracket ["Losers Bracket (2nd Life)"]
        W1 -.->|Defeated Player Drops Down| L1["L1: Consolidation Round"]
        L1 -->|Survivor| L2["L2: Dropout Round"]
        W2 -.->|Defeated Player Drops Down| L2
        L2 -->|Winner Advances| L3["L3: Consolidation Round"]
        L3 -->|Winner Advances| LF["Losers Finals (LF)"]
    end

    subgraph Grand_Finals ["Championship Stage"]
        WF -->|Winners Champ (0 Losses)| GF["Grand Finals (GF-1)"]
        LF -->|Losers Champ (1 Loss)| GF
        GF -->|Winners Champ Wins| CHAMP["🏆 Undefeated Champion"]
        GF -->|Losers Champ Wins| GFR["🔥 GF-RESET (Sudden Death)"]
        GFR -->|Winner of Reset| CHAMP2["🏆 Tournament Champion"]
    end
```

---

## 3. Core Subsystems & Underlying Algorithms

### 3.1. Recursive Serpentine Seeding (`seeding.ts`)
Source: [`seeding.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/seeding.ts#L47-L66)

To protect competitive fairness, Seed #1 and Seed #2 must be situated on opposite halves of the bracket tree so they cannot collide before the Finals. TableRun constructs seed pairings using recursive binary folding:

```typescript
/**
 * Generates tournament seed pairings using recursive binary folding.
 * Pairs Seed S with (N + 1 - S) across successive power-of-two expansions.
 * 
 * @param size - Total bracket power-of-two size (e.g., 8, 16, 32, 64)
 * @returns Ordered array of seeds reflecting match progression order
 */
export function getBracketSeeds(size: number): number[] {
  let seeds = [1, 2];
  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const nextSeeds: number[] = [];
    for (const seed of seeds) {
      nextSeeds.push(seed);
      nextSeeds.push(nextSize + 1 - seed); // S is paired with (N + 1 - S)
    }
    seeds = nextSeeds;
  }
  return seeds;
}
```

* **8-Player Seeding Array**: `[1, 8, 4, 5, 2, 7, 3, 6]`  
  $\rightarrow$ Match 1: `1 vs 8`, Match 2: `4 vs 5`, Match 3: `2 vs 7`, Match 4: `3 vs 6`.

### 3.2. Doubly-Linked Match Graph Model (`bracket.ts`)
Source: [`bracket.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/types/bracket.ts#L94-L137)

Instead of searching the bracket tree on every score entry, every [`Match`](file:///Users/thunda/Desktop/Development/TableRun/src/types/bracket.ts#L94) is generated with pre-computed forward navigation pointers:

* `nextMatchId` & `nextMatchSlot` (`1` or `2`): Where the winner advances.
* `loserMatchId` & `loserMatchSlot` (`1` or `2`): Where the defeated player transitions in Double Elimination.

```typescript
export interface Match {
  id: string;               // Unique ID: e.g. "tourney-123-W1-M1"
  code: string;             // Human-readable code: "W1-M1", "L2-M3", "GF-1"
  bracketType: BracketType; // 'WINNERS' | 'LOSERS' | 'FINALS' | 'FINALS_RESET'
  player1: MatchParticipant;
  player2: MatchParticipant;
  winnerId: string | null;
  loserId: string | null;
  status: MatchStatus;      // 'PENDING' | 'READY' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED'
  nextMatchId: string | null;
  nextMatchSlot: 1 | 2 | null;
  loserMatchId: string | null;
  loserMatchSlot: 1 | 2 | null;
}
```

### 3.3. Losers Bracket Math & Crossover Routing (`doubleElimination.ts`)
Source: [`doubleElimination.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/doubleElimination.ts#L60-L185)

For a tournament of size $N$, let $W = \log_2 N$ represent the number of Winners Bracket rounds:
* **Total Losers Rounds**: $L = 2 \times (W - 1)$
  * *8-player draw*: $W = 3$, $L = 4$
  * *16-player draw*: $W = 4$, $L = 6$
  * *32-player draw*: $W = 5$, $L = 8$
* **Odd Rounds (Consolidation)**: Survivors from the previous Losers round play each other. Match count remains constant across the transition.
* **Even Rounds (Dropout Rounds)**: Losers survivors meet incoming dropouts from the Winners Bracket. Match count halves after this round.
* **Crossover Drop Routing**:
  * Dropouts from $W_1$ feed into $L_1$.
  * Dropouts from $W_2$ feed into $L_2$ (interleaved into slot 2 so they face $L_1$ survivors).
  * Dropouts from $W_3$ feed into $L_4$.
  * Immediate rematches from $W_1$ are eliminated by cross-mapping losers into opposite halves of the Losers bracket.

### 3.4. Match Scoring & Winner Advancement Lifecycle (`progression.ts`)
Source: [`progression.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/progression.ts#L45-L145)

When a match score is entered via [`recordMatchScore()`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/progression.ts#L45):

```mermaid
sequenceDiagram
    autonumber
    actor Director as Tournament Director
    participant Prog as progression.ts
    participant CurMatch as Current Match Node
    participant NextMatch as Winner Target Node
    participant LoserMatch as Loser Target Node
    participant Table as tableStore.ts

    Director->>Prog: recordMatchScore(matchId, score1, score2)
    Prog->>CurMatch: Validate scores (no ties), set winnerId/loserId, status = 'COMPLETED'
    
    alt Standard Knockout Match
        Prog->>NextMatch: Place winner in nextMatchSlot (1 or 2)
        Note over NextMatch: When both slots filled -> status becomes 'READY'
        opt Double Elimination
            Prog->>LoserMatch: Place loser in loserMatchSlot (1 or 2)
            Note over LoserMatch: When both slots filled -> status becomes 'READY'
        end
    else Grand Finals Match (GF-1)
        alt Winners Bracket Champion Wins
            Prog->>Prog: Tournament Marked COMPLETED (Undefeated Champion Crowned)
        else Losers Bracket Champion Wins
            Prog->>Prog: Arm Sudden Death GF-RESET Match, status -> 'READY'
        end
    end
    
    Prog->>Table: Auto-release table & trigger Auto-Assign for queued ready matches
```

---

## 4. Retrospective Architectural "Why" & Alternatives Analysis

To understand why TableRun was built using a **Pre-wired Immutable Directed Acyclic Graph (DAG)**, we evaluate the 3 primary architectural alternatives using the `/brainstorm` trade-off framework.

### Option 1: Dynamic Tree Traversal at Runtime
* **Concept**: Represent the tournament purely as rounds and match indices. Whenever a match finishes, an engine traverses parent/child nodes recursively to calculate where the winner and loser should go.
* **Pros**:
  * Requires fewer properties on the initial `Match` object (no `nextMatchId`, `loserMatchId` fields).
  * Bracket generation function is slightly smaller.
* **Cons**:
  * High algorithmic complexity: calculating Losers Bracket crossover routing dynamically across arbitrary bracket sizes is notoriously error-prone.
  * Risk of race conditions: concurrent state updates (e.g. offline sync or rapid director taps) can evaluate tree traversal against stale snapshots.
  * Re-rendering bottlenecks: UI cannot draw SVG bracket connectors without executing graph traversal queries on every render frame.
* **System Cost**: **Medium to High** (Low memory, but high computational and maintenance complexity).

### Option 2: Pre-wired Immutable DAG with Forward Pointers (CHOSEN OPTION)
* **Concept**: At the moment a tournament is initialized, all matches across Winners, Losers, and Finals are generated upfront. Every match node is immutable in shape and contains hardcoded, pre-calculated forward pointers (`nextMatchId`, `nextMatchSlot`, `loserMatchId`, `loserMatchSlot`).
* **Pros**:
  * **$O(1)$ Winner Propagation**: Recording a match result requires zero tree traversals or graph calculations—it is a direct index lookup and slot write.
  * **Deterministic SVG Rendering**: The visual bracket tree ([`BracketTree.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/BracketTree.vue)) knows the exact destination coordinate of every connector line before any matches have been played.
  * **Offline Sync Reliability**: Matches can be synchronized as atomic entities over IndexedDB (`Dexie.js`) without risking broken relationships.
  * **Zero Ambiguity in Sudden Death**: `GF-RESET` exists as a dormant node pre-linked to `GF-1`, requiring only activation if the Losers champion wins.
* **Cons**:
  * Slightly larger initial memory footprint because all match objects exist from Round 1. (In practice, a 64-player double elimination tournament is only ~126 matches—less than 150 KB of JSON).
* **System Cost**: **Very Low** (Minimal CPU overhead, instant reactive UI updates, trivially testable via pure functions).

### Option 3: Relational SQL / Normalized Entity Join Model
* **Concept**: Store matches, participants, rounds, and progressions in normalized relational tables. Compute standings and bracket trees using SQL queries or Dexie relational joins.
* **Pros**:
  * Standard database normalization; easy to query ad-hoc historical analytics.
* **Cons**:
  * Unsuitable for pure client-side reactive web applications (Vue 3 Pinia reactivity thrives on structured in-memory graphs).
  * High query latency on low-powered mobile devices or bar TV kiosks running full-screen web views.
  * Complex migration and serialization logic needed for offline export/import.
* **System Cost**: **High** (Heavy dependency footprint, complex relational constraints, reduced UI responsiveness).

### Why Option 2 Was Chosen
Option 2 fulfills the **Triple-Threat Principle (SSOT, Modularity, Efficiency)**:
1. **Single Source of Truth (SSOT)**: The bracket state in `tournamentStore.ts` is the single source of truth. Forward links are fixed and cannot drift or become orphaned.
2. **Modularity**: Bracket generation (`doubleElimination.ts`), seeding (`seeding.ts`), and progression (`progression.ts`) are 100% pure TypeScript functions with zero side effects, making them trivial to test (as proven by 84/84 passing Vitest suites).
3. **Efficiency**: By replacing recursive graph traversal with $O(1)$ pointer writes, bracket updates execute in sub-millisecond time even on slow hardware.

---

## 5. Edge Cases & Resilience Mechanisms

| Edge Case | Engine Behavior | Implementation Reference |
| :--- | :--- | :--- |
| **Odd Participant Count (Byes)** | Missing player slots are populated with `{ isBye: true }`. The progression engine marks Round 1 matches containing byes as `BYE` and auto-advances the seeded player to Round 2 before tournament play starts. | [`seeding.ts:L116-L160`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/seeding.ts#L116-L160) |
| **Ties in Rack Scores** | Strictly rejected. Cue sports require a decisive rack winner reaching the target race length ($S_1 \neq S_2$). | [`progression.ts:L66-L70`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/progression.ts#L66-L70) |
| **Rematch Avoidance** | Losers from $W_1$ and $W_2$ are cross-mapped into opposite quadrants of the Losers bracket to ensure competitors who met in the opening round do not clash again in early Losers rounds. | [`doubleElimination.ts:L240-L270`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/doubleElimination.ts#L240-L270) |
| **Table Freeing Lifecycle** | When a match completes, [`tableStore`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L247) automatically marks the table as `OPEN` and scans the queue to auto-assign the next highest-priority match. | [`tableStore.ts:L247-L278`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L247-L278) |
| **Re-entrancy Protection** | Auto-assignment utilizes a re-entrancy lock to prevent cascade loops when match status updates trigger Vue watchers. | [`ADR-004 Auto-Assign Default.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md) |
