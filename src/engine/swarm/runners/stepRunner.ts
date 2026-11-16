/**
 * @file stepRunner.ts
 * @description Discrete-event stepping runner and interactive debugger for TableRun Swarm simulations.
 *
 * Provides:
 * - Single-event progression (`stepForward`)
 * - Multi-event progression (`stepN`)
 * - Forward time-scrubbing (`jumpToTimestamp`)
 * - Bidirectional time-travel snapshot rewinding (`rewindTo`, `rewindToTimestamp`)
 * - Breakpoints (by event taxonomy, target entity ID, or custom predicate)
 * - Automatic snapshot capture intervals
 *
 * Pure TypeScript — 100% headless, zero DOM, zero Vue reactivity.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { SnapshotTimeline, type TimelineEntry } from '../core/snapshotTimeline';
import type { SimulationContext, SimulationEvent, StepResult } from '../core/types';
import type { Breakpoint, StepNResult, StepRunnerConfig } from './types';

/**
 * Deterministic discrete-event debugger and time-scrubber runner.
 */
export class StepRunner {
  public readonly context: SimulationContext;
  public readonly timeline: SnapshotTimeline;
  private readonly breakpoints: Map<string, Breakpoint> = new Map();
  private lastExecutedEvent: SimulationEvent | null = null;
  private autoSnapshotInterval: number = 0;
  private stepsSinceAutoSnapshot: number = 0;
  private nextBreakpointId: number = 1;

  constructor(config: StepRunnerConfig) {
    this.context = config.context;
    this.timeline = new SnapshotTimeline(config.context, config.timelineCapacity ?? 50);
    this.autoSnapshotInterval = config.autoSnapshotIntervalEvents ?? 0;
    // Capture baseline initial state
    this.timeline.capture('initial_baseline');
  }

  /** Returns the most recently executed simulation event, or null if none. */
  public getLastExecutedEvent(): SimulationEvent | null {
    return this.lastExecutedEvent;
  }

  /**
   * Evaluates all registered, enabled breakpoints against the executed event.
   */
  private evaluateBreakpoints(event: SimulationEvent): Breakpoint | undefined {
    for (const bp of this.breakpoints.values()) {
      if (!bp.enabled) continue;

      if (bp.eventTypes && bp.eventTypes.length > 0 && !bp.eventTypes.includes(event.type)) {
        continue;
      }

      if (
        bp.targetEntityId &&
        bp.targetEntityId !== event.targetId &&
        bp.targetEntityId !== event.sourceId
      ) {
        continue;
      }

      if (bp.predicate && !bp.predicate(event, this.context)) {
        continue;
      }

      bp.hitCount++;
      return bp;
    }
    return undefined;
  }

  /**
   * Advances the simulation by exactly one discrete event, checking breakpoints.
   *
   * @returns StepResult augmented with any triggered breakpoint
   */
  public stepForward(): StepResult & { hitBreakpoint?: Breakpoint } {
    if (this.context.eventQueue.isEmpty()) {
      return {
        event: null,
        currentTimestamp: this.context.currentTimestamp,
        spawnedEvents: [],
        queueSize: 0,
      };
    }

    const res = this.context.step();
    this.lastExecutedEvent = res.event;

    // Automatic periodic snapshot capture
    if (this.autoSnapshotInterval > 0) {
      this.stepsSinceAutoSnapshot++;
      if (this.stepsSinceAutoSnapshot >= this.autoSnapshotInterval) {
        this.timeline.capture(`auto_step_${this.context.currentTimestamp}`);
        this.stepsSinceAutoSnapshot = 0;
      }
    }

    // Evaluate breakpoints
    let hitBreakpoint: Breakpoint | undefined;
    if (res.event) {
      hitBreakpoint = this.evaluateBreakpoints(res.event);
    }

    return { ...res, hitBreakpoint };
  }

  /**
   * Advances the simulation forward by up to N discrete events.
   * Stops early if a breakpoint is hit or the event queue is exhausted.
   *
   * @param count - Maximum number of discrete steps to execute
   * @returns Aggregated StepNResult
   */
  public stepN(count: number): StepNResult {
    if (count <= 0) {
      return {
        executedCount: 0,
        requestedCount: count,
        events: [],
        queueEmpty: this.context.eventQueue.isEmpty(),
        currentTimestamp: this.context.currentTimestamp,
      };
    }

    const executedEvents: SimulationEvent[] = [];
    let hitBreakpoint: Breakpoint | undefined;

    for (let i = 0; i < count; i++) {
      if (this.context.eventQueue.isEmpty()) break;
      const stepRes = this.stepForward();
      if (stepRes.event) {
        executedEvents.push(stepRes.event);
      }
      if (stepRes.hitBreakpoint) {
        hitBreakpoint = stepRes.hitBreakpoint;
        break;
      }
    }

    return {
      executedCount: executedEvents.length,
      requestedCount: count,
      events: executedEvents,
      queueEmpty: this.context.eventQueue.isEmpty(),
      hitBreakpoint,
      currentTimestamp: this.context.currentTimestamp,
    };
  }

  /**
   * Advances simulation forward to target timestamp, evaluating intermediate breakpoints.
   * Throws RangeError if attempting to jump backward (use rewindTo instead).
   *
   * @param targetTime - Virtual timestamp in milliseconds to advance to
   * @param maxEvents - Safety ceiling on discrete events to process (default: 10,000)
   * @returns Jump summary with processed count and reached timestamp
   */
  public jumpToTimestamp(
    targetTime: number,
    maxEvents: number = 10000
  ): { processedCount: number; reachedTimestamp: number; hitBreakpoint?: Breakpoint } {
    if (targetTime < this.context.currentTimestamp) {
      throw new RangeError(
        `[StepRunner] Cannot jump backward with jumpToTimestamp (${targetTime} < ${this.context.currentTimestamp}). Use rewindTo instead.`
      );
    }

    let processedCount = 0;
    let hitBreakpoint: Breakpoint | undefined;

    while (!this.context.eventQueue.isEmpty() && processedCount < maxEvents) {
      const nextTs = this.context.eventQueue.peekTimestamp();
      if (nextTs === undefined || nextTs > targetTime) break;

      const stepRes = this.stepForward();
      processedCount++;
      if (stepRes.hitBreakpoint) {
        hitBreakpoint = stepRes.hitBreakpoint;
        break;
      }
    }

    // If no breakpoint was hit, ensure clock advances to targetTime if queue has no prior events
    if (!hitBreakpoint) {
      const nextPending = this.context.eventQueue.peekTimestamp();
      if (nextPending === undefined || nextPending > targetTime) {
        this.context.currentTimestamp = targetTime;
      }
    }

    return {
      processedCount,
      reachedTimestamp: this.context.currentTimestamp,
      hitBreakpoint,
    };
  }

  /**
   * Restores simulation state from a specific snapshot ID in the timeline.
   *
   * @param snapshotId - Unique integer ID of the saved snapshot
   * @returns Restored TimelineEntry
   */
  public rewindTo(snapshotId: number): TimelineEntry {
    const entry = this.timeline.restore(snapshotId);
    this.lastExecutedEvent = null;
    this.stepsSinceAutoSnapshot = 0;
    return entry;
  }

  /**
   * Restores the latest snapshot captured at or before the given virtual timestamp.
   *
   * @param timestamp - Target virtual timestamp
   * @returns Restored TimelineEntry
   */
  public rewindToTimestamp(timestamp: number): TimelineEntry {
    const candidates = this.timeline.list.filter((e) => e.virtualTimestamp <= timestamp);
    if (candidates.length === 0) {
      throw new RangeError(
        `[StepRunner] No snapshot found at or before timestamp ${timestamp}`
      );
    }
    const latest = candidates[candidates.length - 1]!;
    return this.rewindTo(latest.id);
  }

  /**
   * Registers a new breakpoint.
   *
   * @param bp - Breakpoint definition options (excluding id and hitCount)
   * @returns Assigned unique breakpoint identifier
   */
  public addBreakpoint(bp: Omit<Breakpoint, 'id' | 'hitCount'>): string {
    const id = `bp_${this.nextBreakpointId++}`;
    const breakpoint: Breakpoint = {
      ...bp,
      id,
      hitCount: 0,
    };
    this.breakpoints.set(id, breakpoint);
    return id;
  }

  /**
   * Removes an existing breakpoint by ID.
   *
   * @param id - Breakpoint ID
   * @returns True if breakpoint was found and removed
   */
  public removeBreakpoint(id: string): boolean {
    return this.breakpoints.delete(id);
  }

  /**
   * Enables or disables a breakpoint.
   *
   * @param id - Breakpoint ID
   * @param enabled - New enabled state
   * @returns True if breakpoint was found and updated
   */
  public enableBreakpoint(id: string, enabled: boolean): boolean {
    const bp = this.breakpoints.get(id);
    if (!bp) return false;
    bp.enabled = enabled;
    return true;
  }

  /**
   * Retrieves all currently registered breakpoints.
   */
  public getBreakpoints(): Breakpoint[] {
    return Array.from(this.breakpoints.values());
  }

  /**
   * Clears all registered breakpoints.
   */
  public clearBreakpoints(): void {
    this.breakpoints.clear();
  }
}
