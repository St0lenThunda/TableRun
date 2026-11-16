# Snapshot Debugging for Swarm Simulation

![ASTP — Another Stolen Thunda Product](https://img.shields.io/badge/ASTP-Another%20Stolen%20Thunda%20Product-06b6d4?style=for-the-badge&labelColor=090d16)

## Why Snapshots?

During live development and field testing of a **League Night** simulation, engineers often need to rewind the engine to a known state, inject diagnostics, or reproduce a flaky race condition.  The Swarm Simulation engine now provides **deep‑cloned snapshots** that capture:

- The entire event queue (including timestamps)
- PRNG stream state for deterministic replay
- Cascade counters and virtual‑clock metadata
- All mutable runtime flags (`isStepping`, `historyBuffer`, etc.)

These snapshots are **pure‑engine** – they contain no UI or Dexie state – and can be safely persisted to IndexedDB or exported for offline analysis.

## API Overview

```ts
/**
 * Capture the current simulation state.
 * Returns a deep‑clone that can be restored later.
 */
function saveSnapshot(): SimulationSnapshot;

/**
 * Restore a previously saved snapshot.
 *
 * The restore operation:
 *  - Resets stepping flags and cascade counters
 *  * Prunes any queued events with timestamps **earlier** than the restored `currentTimestamp`
 *  - Re‑computes `eventIdCounter` from the remaining events to avoid ID collisions
 *  - Restores the PRNG stream to the exact point captured
 *
 * @param snapshot - The snapshot returned from `saveSnapshot()`
 */
function restoreSnapshot(snapshot: SimulationSnapshot): void;
```

## Usage Example

```ts
import { SwarmSimulationContext } from "@/engine/swarm/core";

const ctx = new SwarmSimulationContext();

// Run a few steps …
ctx.step();
ctx.step();

// Save a snapshot for later debugging
const snap = ctx.saveSnapshot();
console.log("Snapshot taken at timestamp", snap.currentTimestamp);

// … later, perhaps after a failure …
ctx.restoreSnapshot(snap);
console.log("State restored – ready to replay from", snap.currentTimestamp);
```

## Important Caveats

- **Pending events with timestamps <= the restored time are discarded**. They are considered already processed and would otherwise violate the engine’s monotonic‑clock invariant.
- Restoring does **not** affect any external Dexie storage; it only rewinds the in‑memory engine state. Persisted data must be reloaded separately if required.
- The snapshot is **deep‑cloned**; mutations to the returned object will not affect the running simulation.

## Testing

The snapshot functionality is covered by unit tests in `simulationContext.test.ts` and stress tests in `snapshotRewindStress.test.ts`.  These tests verify that:
- Event ordering remains monotonic after a restore.
- PRNG streams produce identical outputs before and after a rewind.
- Cascade counters reset correctly, preventing false loop detections.

## Further Reading

- **Engine Architecture** – `docs/swarm/architecture.md`
- **Debugging Guide** – `docs/debugging.md`
- **ADR‑001 – Snapshot Pruning Logic** – `docs/adr/ADR-001-snapshot-pruning.md`
