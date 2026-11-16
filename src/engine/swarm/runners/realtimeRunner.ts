/**
 * @file realtimeRunner.ts
 * @description Wall-clock synchronized simulation runner with variable-speed multipliers.
 *
 * Provides:
 * - Isomorphic non-blocking execution loop (requestAnimationFrame with setTimeout fallback)
 * - Dynamic speed multipliers (0.25x to 100x) with zero time-warp jitter
 * - Non-blocking frame tick budget throttling (maxEventsPerTick & maxTickBudgetMs)
 * - Reactive tick and discrete event streams
 * - Bidirectional time seeking and snapshot restoration
 * - Leak-free disposal lifecycle
 *
 * Pure TypeScript — 100% headless, zero DOM math, zero Vue reactivity.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { SnapshotTimeline } from '../core/snapshotTimeline';
import type { SimulationContext, SimulationEvent } from '../core/types';
import type { PlaybackState, RealtimeRunnerConfig, RealtimeTickInfo } from './types';

type FrameCallback = (time: number) => void;

function requestFrame(callback: FrameCallback): number {
  if (typeof globalThis.requestAnimationFrame === 'function') {
    return globalThis.requestAnimationFrame(callback);
  }
  return globalThis.setTimeout(() => callback(performance.now()), 16) as unknown as number;
}

function cancelFrame(handle: number): void {
  if (typeof globalThis.cancelAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(handle);
  } else {
    globalThis.clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
  }
}

/**
 * Wall-clock synchronized runner pacing discrete-event simulation time.
 */
export class RealtimeRunner {
  public readonly context: SimulationContext;
  private _state: PlaybackState = 'IDLE';
  private _speedMultiplier: number = 1.0;
  private readonly maxEventsPerTick: number;
  private readonly maxTickBudgetMs: number;
  private readonly timeline?: SnapshotTimeline;

  private frameHandle: number | null = null;
  private lastWallTime: number = 0;
  private wallClockStartTime: number = 0;

  private readonly tickListeners: Set<(tick: RealtimeTickInfo) => void> = new Set();
  private readonly eventListeners: Set<(event: SimulationEvent) => void> = new Set();
  private readonly stateListeners: Set<(state: PlaybackState) => void> = new Set();
  private readonly errorListeners: Set<(error: Error) => void> = new Set();

  constructor(config: RealtimeRunnerConfig) {
    this.context = config.context;
    this._speedMultiplier = config.initialSpeed ?? 1.0;
    this.maxEventsPerTick = config.maxEventsPerTick ?? 250;
    this.maxTickBudgetMs = config.maxTickBudgetMs ?? 12;
    this.timeline = config.timeline;
  }

  public get state(): PlaybackState {
    return this._state;
  }

  public get speedMultiplier(): number {
    return this._speedMultiplier;
  }

  public get isRunning(): boolean {
    return this._state === 'RUNNING';
  }

  public get isPaused(): boolean {
    return this._state === 'PAUSED';
  }

  public get isCompleted(): boolean {
    return this._state === 'COMPLETED';
  }

  private setState(newState: PlaybackState): void {
    if (this._state === newState) return;
    this._state = newState;
    for (const listener of this.stateListeners) {
      try {
        listener(newState);
      } catch (err) {
        this.emitError(err);
      }
    }
  }

  private emitError(err: unknown): void {
    const error = err instanceof Error ? err : new Error(String(err));
    for (const listener of this.errorListeners) {
      try {
        listener(error);
      } catch {
        // Suppress listener failure
      }
    }
  }

  private scheduleFrame(): void {
    if (this._state !== 'RUNNING') return;
    this.frameHandle = requestFrame((time) => this.frameTick(time));
  }

  private cancelActiveFrame(): void {
    if (this.frameHandle !== null) {
      cancelFrame(this.frameHandle);
      this.frameHandle = null;
    }
  }

  private frameTick(wallNow: number): void {
    if (this._state !== 'RUNNING') return;

    const deltaWallMs = Math.max(0, wallNow - this.lastWallTime);
    this.lastWallTime = wallNow;

    const deltaVirtualMs = deltaWallMs * this._speedMultiplier;
    const targetVirtualTime = this.context.currentTimestamp + deltaVirtualMs;

    const tickStart = performance.now();
    let eventsInTick = 0;

    try {
      while (!this.context.eventQueue.isEmpty() && eventsInTick < this.maxEventsPerTick) {
        const nextTs = this.context.eventQueue.peekTimestamp();
        if (nextTs === undefined || nextTs > targetVirtualTime) break;

        const stepRes = this.context.step();
        if (stepRes.event) {
          eventsInTick++;
          for (const listener of this.eventListeners) {
            try {
              listener(stepRes.event);
            } catch (err) {
              this.emitError(err);
            }
          }
        }

        if (performance.now() - tickStart >= this.maxTickBudgetMs) {
          break;
        }
      }

      // Advance clock smoothly if queue is empty or next event is in future
      const nextPending = this.context.eventQueue.peekTimestamp();
      if (nextPending === undefined || nextPending > targetVirtualTime) {
        this.context.currentTimestamp = targetVirtualTime;
      }

      // Emit tick telemetry
      const tickInfo: RealtimeTickInfo = {
        virtualTimestamp: this.context.currentTimestamp,
        formattedTime: this.context.formatVirtualTime(),
        wallClockElapsedMs: Math.max(0, wallNow - this.wallClockStartTime),
        speedMultiplier: this._speedMultiplier,
        eventsProcessedInTick: eventsInTick,
        queueSize: this.context.eventQueue.size(),
        playbackState: this._state,
      };

      for (const listener of this.tickListeners) {
        try {
          listener(tickInfo);
        } catch (err) {
          this.emitError(err);
        }
      }

      if (this.context.eventQueue.isEmpty()) {
        this.cancelActiveFrame();
        this.setState('COMPLETED');
        return;
      }

      this.scheduleFrame();
    } catch (err) {
      this.cancelActiveFrame();
      this.setState('PAUSED');
      this.emitError(err);
    }
  }

  /**
   * Starts or resumes playback loop.
   */
  public play(): void {
    if (this._state === 'RUNNING') return;
    if (this.context.eventQueue.isEmpty()) {
      this.setState('COMPLETED');
      return;
    }

    this.lastWallTime = performance.now();
    if (this._state === 'IDLE' || this._state === 'COMPLETED') {
      this.wallClockStartTime = this.lastWallTime;
    }
    this.setState('RUNNING');
    this.scheduleFrame();
  }

  /** Convenience alias for play(). */
  public start(): void {
    this.play();
  }

  /**
   * Pauses the playback loop, freezing virtual clock advancement.
   */
  public pause(): void {
    if (this._state !== 'RUNNING') return;
    this.cancelActiveFrame();
    this.setState('PAUSED');
  }

  /**
   * Resumes playback if currently paused.
   */
  public resume(): void {
    if (this._state === 'PAUSED') {
      this.play();
    }
  }

  /**
   * Stops the runner, resetting state to IDLE.
   */
  public stop(): void {
    this.cancelActiveFrame();
    this.setState('IDLE');
  }

  /**
   * Updates playback speed multiplier without disrupting clock continuity.
   *
   * @param speed - Positive numeric multiplier (e.g., 0.5, 1, 5, 10, 50)
   */
  public setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError(
        `[RealtimeRunner] Speed multiplier must be a positive number. Received: ${speed}`
      );
    }
    this._speedMultiplier = speed;
  }

  /**
   * Seeks virtual simulation clock, using snapshot restoration when seeking backward.
   *
   * @param targetTimestamp - Destination virtual timestamp in milliseconds
   */
  public seek(targetTimestamp: number): void {
    const wasRunning = this._state === 'RUNNING';
    if (wasRunning) this.pause();

    if (targetTimestamp >= this.context.currentTimestamp) {
      this.context.advanceTimeTo(targetTimestamp);
    } else if (this.timeline) {
      const candidates = this.timeline.list.filter((e) => e.virtualTimestamp <= targetTimestamp);
      if (candidates.length > 0) {
        const best = candidates[candidates.length - 1]!;
        this.timeline.restore(best.id);
        if (targetTimestamp > this.context.currentTimestamp) {
          this.context.advanceTimeTo(targetTimestamp);
        }
      } else {
        const oldest = this.timeline.list[0];
        if (oldest) {
          this.timeline.restore(oldest.id);
          if (targetTimestamp > this.context.currentTimestamp) {
            this.context.advanceTimeTo(targetTimestamp);
          }
        }
      }
    }

    if (wasRunning) this.play();
  }

  /** Subscribes to periodic frame tick updates. */
  public onTick(listener: (tick: RealtimeTickInfo) => void): () => void {
    this.tickListeners.add(listener);
    return () => this.tickListeners.delete(listener);
  }

  /** Subscribes to discrete events as they are executed. */
  public onEvent(listener: (event: SimulationEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  /** Alias for onEvent(). */
  public subscribe(listener: (event: SimulationEvent) => void): () => void {
    return this.onEvent(listener);
  }

  /** Subscribes to playback state transitions. */
  public onStateChange(listener: (state: PlaybackState) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  /** Subscribes to runtime execution errors. */
  public onError(listener: (error: Error) => void): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  /**
   * Tears down all active timers and clears event subscriptions to prevent memory leaks.
   */
  public destroy(): void {
    this.cancelActiveFrame();
    this.tickListeners.clear();
    this.eventListeners.clear();
    this.stateListeners.clear();
    this.errorListeners.clear();
    this.setState('IDLE');
  }

  /** Alias for destroy(). */
  public dispose(): void {
    this.destroy();
  }
}
