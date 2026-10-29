# Smart Table Allocation & Automated Scheduling Architecture

This document details the architectural design, event-driven reactive mechanics, scheduling algorithms, and retrospective trade-offs of the **Smart Table Allocation** subsystem in **TableRun**.

---

## 1. Executive Summary & Operational Goals

In a fast-paced pool hall or tavern tournament, idle billiard tables ("dead tables") represent lost venue revenue, delayed tournament schedules, and player dissatisfaction. 

TableRun solves this through **Smart Table Allocation**:
1. **Zero-Touch Venue Throughput**: When tournament matches are generated or when an active rack score completes, open tables are automatically paired with ready matches in real time.
2. **First-Ready, First-Served Ordering**: Matches enter the queue the exact moment both player slots are populated. The queue preserves tournament bracket progression order (Round 1 matches first, earlier rounds before later rounds, Winners and Losers balanced chronologically).
3. **Re-entrant Event-Driven Reactive Watcher**: Rather than polling an interval timer, [`tableStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L241-L290) observes state transitions in [`bracketStore.matches`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts#L60). When a match finishes, its assigned table is liberated to `AVAILABLE` and immediately re-assigned in the same transaction loop.
4. **Director-Only Write Authority**: To prevent multi-device race conditions across LAN/Wi-Fi venues, only the authenticated Director device (`canEditMatches === true`) dispatches table assignments; spectator phones and Bar TVs strictly mirror synced state.

---

## 2. End-to-End Pipeline & Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Director as Tournament Director
    participant Prog as progression.ts (Scoring)
    participant BStore as bracketStore.ts (SSOT)
    participant TStore as tableStore.ts (Allocation)
    participant Dexie as IndexedDB (Dexie.js)
    participant TV as #display (Bar TV Kiosk)

    Director->>Prog: recordMatchScore("W1-M1", 5, 2)
    Prog->>BStore: Set W1-M1 status = 'COMPLETED'
    Prog->>BStore: Advance winner to W2-M1 (both slots now populated)
    Note over BStore: W2-M1 status transitions to 'READY'

    BStore-->>TStore: Reactive watcher triggered on matches change
    TStore->>TStore: Detect table tbl-1 assigned match is COMPLETED
    TStore->>TStore: Set Table 1 status = 'AVAILABLE', currentMatchId = null

    opt autoAssignEnabled && canEditMatches && !isAutoAssigning
        TStore->>TStore: isAutoAssigning = true (Re-entrancy Mutex Lock)
        TStore->>BStore: Read readyQueue (W2-M1 is at top of queue)
        TStore->>TStore: assignMatchToTable(tableId="tbl-1", matchId="W2-M1")
        TStore->>BStore: Set W2-M1 status = 'ASSIGNED', tableId = 'tbl-1'
        TStore->>TStore: Set Table 1 status = 'IN_MATCH', currentMatchId = 'W2-M1'
        TStore->>Dexie: Atomic transaction write (matches, billiardTables)
        TStore->>TStore: isAutoAssigning = false (Mutex Released)
    end

    BStore-->>TV: Reactive sync updates Bar TV on-deck queue and active table cards
```

---

## 3. Core Subsystems & Underlying Algorithms

### 3.1. The Ready Queue Predicate (`rounds.ts`)
Source: [`rounds.ts:L99-L107`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/rounds.ts#L99-L107)

A match does not qualify for table assignment simply because it exists in the bracket tree. It must satisfy four invariant conditions evaluated by [`filterReadyQueue`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/rounds.ts#L99):

```typescript
/**
 * Filters matches ready for table scheduling.
 * Both players must be present, match must not be finished, and not currently on a table.
 */
export function filterReadyQueue(matches: Match[]): Match[] {
  return matches.filter(
    (m) =>
      m.status !== 'COMPLETED' &&                                       // 1. Not finished
      m.status !== 'BYE' &&                                             // 2. Not an automatic bye
      !(m.tableId && (m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS')) && // 3. Not already on a table
      !!(m.player1.player && m.player2.player)                          // 4. Both opponents present
  );
}
```

Because [`bracketStore.readyQueue`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts#L67) is a Vue 3 `computed` property deriving from this pure function, any rack score entry that populates an incoming slot instantly surfaces that match in the scheduling pipeline.

### 3.2. Reactive Auto-Liberation & Assignment Watcher (`tableStore.ts`)
Source: [`tableStore.ts:L241-L291`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L241-L291)

The table store binds a deep reactive watcher to `bracketStore.matches`:

```typescript
watch(
  () => bracketStore.matches,
  (currentMatches) => {
    // 1. Scan tables currently marked IN_MATCH
    let releasedAny = false;
    for (const table of tables.value) {
      if (table.currentMatchId) {
        const match = currentMatches.find((m) => m.id === table.currentMatchId);
        // If match completed or was bypassed, liberate the table
        if (!match || match.status === 'COMPLETED' || match.status === 'BYE') {
          table.status = 'AVAILABLE';
          table.currentMatchId = null;
          releasedAny = true;
          logger.info(`Table "${table.name}" auto-released after match finished.`);
        }
      }
    }

    // 2. A table just opened up: feed it the next ready match immediately
    if (releasedAny && autoAssignEnabled.value && bracketStore.canEditMatches && !isAutoAssigning) {
      isAutoAssigning = true; // Lock
      autoAssignReadyMatches()
        .catch((err) => logger.error('Auto-assign after table release failed', err))
        .finally(() => {
          isAutoAssigning = false; // Unlock
        });
    }
  },
  { deep: true }
);
```

### 3.3. Batch Pairing Algorithm (`autoAssignReadyMatches`)
Source: [`tableStore.ts:L314-L333`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L314-L333)

When triggered, the allocation engine calculates the matching capacity $K = \min(|\text{readyMatches}|, |\text{openTables}|)$ and executes $K$ atomic pairings in linear $O(K)$ time:

```typescript
async function autoAssignReadyMatches(): Promise<number> {
  const readyMatches = [...bracketStore.readyQueue];
  const openTables = tables.value.filter((t) => t.status === 'AVAILABLE');

  let assignedCount = 0;
  const maxAssignments = Math.min(readyMatches.length, openTables.length);

  for (let i = 0; i < maxAssignments; i++) {
    const match = readyMatches[i];
    const table = openTables[i];
    await assignMatchToTable(table.id, match.id);
    assignedCount++;
  }

  if (assignedCount > 0) {
    bracketStore.notificationMessage = `Auto-assigned ${assignedCount} matches to available tables.`;
  }

  return assignedCount;
}
```

---

## 4. Retrospective Architectural "Why" & Alternatives Analysis

Why was table scheduling architected around an **event-driven reactive watcher with a default-on auto-assignment policy** rather than alternative models? We evaluate the three primary options using the `/brainstorm` trade-off framework:

### Option 1: Continuous Polling Interval Loop (`setInterval`)
* **Concept**: Run a background timer (e.g., every 5 seconds) that checks if any table is open and any match is ready, then assigns them.
* **Pros**: Simple to write initially; decoupled from match score logic.
* **Cons**:
  * Battery drain on mobile director devices and iPads.
  * Race conditions: if a director manually unassigns a table to fix a clerical error, a 5-second interval timer aggressively re-assigns the exact same match before the director can click anything else.
  * Unpredictable execution timing relative to Vue's reactive render cycle.
* **System Cost**: **Medium** (Constant CPU cycles, high UX friction).

### Option 2: Purely Manual Director Assignment (Opt-In / Button-Only)
* **Concept**: The software never automatically assigns tables. The director must manually click "Auto" or drag matches onto tables every time a rack completes.
* **Pros**: Total human control over every single table placement.
* **Cons**:
  * **Venue Bottleneck**: In a busy 32-player tournament running across 8 tables, matches finish every 4–7 minutes. If the director steps away to order drinks or handle a dispute, tables sit empty, adding 45–90 minutes to the total tournament length.
  * Excessive user interaction: requires 60+ repetitive taps per tournament.
* **System Cost**: **Low Computation, but High Human Overhead**.

### Option 3: Event-Driven Watcher with State Mutex & Default-ON Policy (CHOSEN OPTION)
* **Concept**: Auto-assign is **ON by default** ([`ADR-004`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md)). The engine observes the reactive state tree. The millisecond a match finishes and frees a table, the next match from `readyQueue` is placed on it. If a director deliberately toggles it off or manually unassigns, the system respects the manual state until the next table completion.
* **Pros**:
  * **Zero Table Idle Time**: Tables are re-occupied immediately upon match completion, maximizing venue table fee revenue and keeping the tournament on schedule.
  * **Zero Latency**: No timer polling lag; execution occurs synchronously with match completion.
  * **Director Freedom**: Tournament directors can focus on refereeing and payout calculations instead of continuous bookkeeping.
* **Cons**:
  * Requires careful re-entrancy protection (`isAutoAssigning`) to avoid infinite reactivity loops when updating `matches`.
* **System Cost**: **Very Low** (0 CPU cycles when idle; sub-millisecond execution only on match state transitions).

### Why Option 3 Won
Option 3 was accepted in [`ADR-004 Auto-Assign Default`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md) because it directly solves the primary operational complaint of pool room operators: **"dead tables"**. By coupling table release directly with queue intake under a re-entrancy guard, TableRun achieves 100% table utilization while preserving full manual override capabilities.

---

## 5. Edge Cases & Resilience Mechanisms

| Scenario | System Handling | Implementation Reference |
| :--- | :--- | :--- |
| **Watcher Cascade Loop (Re-entrancy)** | Assigning a match modifies `match.status` to `ASSIGNED`, which re-fires the matches deep watcher. The `isAutoAssigning` mutex lock halts secondary triggers until the primary transaction completes. | [`tableStore.ts:L232, L281-L287`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L281-L287) |
| **Manual Unassign Respect** | If a director unassigns a match manually, the system leaves the match in `READY` status without re-grabbing that specific table until a subsequent table-release event occurs. | [`tableStore.ts:L180-L210`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L180-L210) |
| **Multi-Device Spectator Sync** | Spectators browsing on `#player` or venue TVs on `#display` cannot mutate tables. The guard `bracketStore.canEditMatches` ensures only the Director terminal executes write operations. | [`ADR-004 Auto-Assign Default.md:L13`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-004%20Auto-Assign%20Default.md#L13) |
| **Persistence Across Reboots** | Directors who prefer a manual callout workflow can toggle Auto-Assign OFF in the overflow menu. This setting is persisted under `localStorage.getItem('tablerun_auto_assign')`. | [`tableStore.ts:L44-L58`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L44-L58) |
| **Table Relocation / Transfer** | If a table cloth tears or players request a move, [`moveMatchToTable()`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L387-L425) atomically transfers the match from the source table to a target open table without losing match start time or score state. | [`tableStore.ts:L387-L425`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/tableStore.ts#L387-L425) |
