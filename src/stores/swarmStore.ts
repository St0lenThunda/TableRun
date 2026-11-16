/**
 * @file swarmStore.ts
 * @description Pinia state management store bridging headless Swarm Simulation Runners,
 * Vue 3 presentation views, and offline-first Dexie.js persistence.
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (Target < 350 lines, hard ceiling < 500 lines)
 * - Pure Engine Architecture (Zero Component Math, UI purely presentational)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 * - Local-First Single Source of Truth (SSOT) via Dexie.js
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { ref, shallowRef, computed } from 'vue';
import type {
  SimulationContext,
  SimulationMetrics,
  SimulationContextSnapshot,
  StepResult,
} from '../engine/swarm/core/contracts/context';
import type { SimulationEvent } from '../engine/swarm/core/types';
import { createSimulationContext } from '../engine/swarm/core/simulationContext';
import { createTableEntity } from '../engine/swarm/environment/tableEntity';
import { createVenueEnvironment } from '../engine/swarm/environment/venueEnvironment';
import { createPlayerAgent } from '../engine/swarm/agents';

import {
  RealtimeRunner,
  StepRunner,
  MonteCarloRunner,
  type PlaybackState,
  type ValidSpeedMultiplier,
  type MonteCarloConfig,
  type MonteCarloProgress,
  type MonteCarloSummary,
} from '../engine/swarm/runners';
import { persistSimulation, persistSnapshot, fetchSimulation, listSnapshots } from './swarmPersistence';
import { logger } from '../utils/logger';

export interface SwarmSimulationInitConfig {
  id?: string;
  name?: string;
  format?: string;
  seed?: number;
  startVirtualTime?: number;
  speedMultiplier?: ValidSpeedMultiplier;
  tableCount?: number;
  debug?: boolean;
}

/** Active tab selection for the Swarm Stats Inspector drawer. */
export type InspectorTab = 'AGENT' | 'TABLE' | 'FORMAT' | 'MONTE_CARLO';

/** Live table HUD metadata updated as match events execute. */
export interface LiveTableMeta {
  player1Name: string;
  player2Name: string;
  score1: number;
  score2: number;
  raceTo: number;
  shotClockSec: number;
  shotClockPct: number;
  matchLabel?: string;
  model?: string;
}

/** Play-by-play entry rendered in the Swarm live feed strip. */
export interface LiveActivityEntry {
  id: string;
  time: string;
  text: string;
  type: string;
}


export const useSwarmStore = defineStore('swarm', () => {
  // Non-proxy engine instances (shallowRef prevents reactive performance degradation)
  const context = shallowRef<SimulationContext | null>(null);
  const realtimeRunner = shallowRef<RealtimeRunner | null>(null);
  const stepRunner = shallowRef<StepRunner | null>(null);
  let teardownFns: Array<() => void> = [];

  // Reactive State (SSOT)
  const currentSimulationId = ref<string | null>(null);
  const simulationName = ref<string>('Uninitialized Simulation');
  const simulationFormat = ref<string>('single_elimination');
  const simulationSeed = ref<number>(42);
  const playbackState = ref<PlaybackState>('IDLE');
  const virtualClock = ref<number>(0);
  const speedMultiplier = ref<ValidSpeedMultiplier>(1);
  const eventHistory = ref<SimulationEvent[]>([]);
  const latestSnapshot = ref<SimulationContextSnapshot | null>(null);
  const metrics = ref<SimulationMetrics>({
    eventsProcessed: 0, racksSimulated: 0, matchesCompleted: 0,
    shotClockFouls: 0, disputesArbitrated: 0, duesCollectedUsd: 0,
    calcuttaPurseUsd: 0, wallClockStartedAt: 0, virtualElapsedMs: 0,
  });
  const monteCarloProgress = ref<MonteCarloProgress | null>(null);
  const monteCarloResults = ref<MonteCarloSummary | null>(null);
  const isLoading = ref<boolean>(false);
  const isPersisting = ref<boolean>(false);
  const lastError = ref<string | null>(null);

  // Inspector State
  const selectedInspectorTab = ref<InspectorTab>('AGENT');
  const selectedEntityId = ref<string | null>(null);
  const isInspectorOpen = ref<boolean>(false);
  const liveTableMeta = ref<Record<string, LiveTableMeta>>({});
  const liveActivityLog = ref<LiveActivityEntry[]>([]);

  // Computed Getters
  const formattedVirtualClock = computed<string>(() => {
    const t = Math.floor(Math.max(0, virtualClock.value));
    const ms = String(t % 1000).padStart(3, '0');
    const s = String(Math.floor(t / 1000) % 60).padStart(2, '0');
    const m = String(Math.floor(t / 60000) % 60).padStart(2, '0');
    const h = String(Math.floor(t / 3600000)).padStart(2, '0');
    return `${h}:${m}:${s}.${ms}`;
  });

  const activeTables = computed(() => {
    void virtualClock.value;
    void eventHistory.value.length;
    if (!context.value) return [];
    return Array.from(context.value.tables.values()).map((tbl) => {
      const meta: Partial<LiveTableMeta> = liveTableMeta.value[tbl.id] ?? {};
      return {
        id: tbl.id, venueId: tbl.venueId, tableNumber: tbl.tableNumber,
        size: tbl.size, status: tbl.status, currentMatchId: tbl.currentMatchId,
        clothWear: tbl.clothWear, clothSpeed: tbl.clothSpeed,
        player1Name: meta.player1Name, player2Name: meta.player2Name,
        score1: meta.score1, score2: meta.score2, raceTo: meta.raceTo,
        shotClockSec: meta.shotClockSec, shotClockPct: meta.shotClockPct,
      };
    });
  });

  const venueFleet = computed(() => {
    void virtualClock.value;
    void eventHistory.value.length;
    if (!context.value) return [];
    return Array.from(context.value.venues.values()).map((v) => {
      const tableCount = 'size' in v.tables ? v.tables.size : v.tables.length;
      const impl = v as unknown as { getOccupancy?(): number };
      const currentOccupancy = typeof impl.getOccupancy === 'function' ? impl.getOccupancy() : 0;
      return {
        id: v.id, name: v.name, capacity: v.capacity,
        currentOccupancy, ambientNoiseDb: v.ambientNoiseLevel ?? v.noiseLevel ?? 45,
        tableCount,
      };
    });
  });

  const activeAgents = computed(() => {
    void virtualClock.value;
    void eventHistory.value.length;
    if (!context.value) return [];
    return Array.from(context.value.agents.values()).map((a) => {
      const snap = a.getStateSnapshot?.();
      const p = a as unknown as { fargoRate?: number; apaLevel?: number; shotSpeedSec?: number; stamina?: number; tilt?: number };
      return {
        id: a.id, name: a.name, role: a.role,
        status: snap?.status ?? 'IDLE', currentTableId: snap?.activeTableId ?? null,
        fargoRate: p.fargoRate ?? 500, apaLevel: p.apaLevel ?? 5,
        shotSpeedSec: p.shotSpeedSec ?? 25, stamina: p.stamina ?? 1.0, tilt: p.tilt ?? 0.0,
      };
    });
  });

  const isSimulating = computed<boolean>(() =>
    playbackState.value === 'RUNNING' || playbackState.value === 'STEPPING'
  );

  /** Cancels active timers, listeners, and runner loops */
  function clearSubscriptions(): void {
    for (const fn of teardownFns) {
      try { fn(); } catch { /* ignore */ }
    }
    teardownFns = [];
    if (realtimeRunner.value) realtimeRunner.value.destroy();
  }

  /** Attaches a pre-built SimulationContext to runners, listeners, and Dexie persistence */
  async function attachContext(ctx: SimulationContext, cfg: SwarmSimulationInitConfig = {}): Promise<void> {
    clearSubscriptions();
    lastError.value = null;

    const id = cfg.id ?? `sim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const seed = cfg.seed ?? 42;
    const startTime = cfg.startVirtualTime ?? ctx.currentTimestamp ?? 0;

    currentSimulationId.value = id;
    simulationName.value = cfg.name ?? `Simulation ${id}`;
    simulationFormat.value = cfg.format ?? 'single_elimination';
    simulationSeed.value = seed;
    virtualClock.value = startTime;
    speedMultiplier.value = cfg.speedMultiplier ?? 1;
    playbackState.value = 'IDLE';
    eventHistory.value = [];
    liveTableMeta.value = {};
    liveActivityLog.value = [];

    context.value = ctx;
    metrics.value = { ...ctx.metrics };

    const rt = new RealtimeRunner({ context: ctx, initialSpeed: speedMultiplier.value });
    const st = new StepRunner({ context: ctx });
    realtimeRunner.value = rt;
    stepRunner.value = st;

    const unsubTick = rt.onTick((tick) => {
      virtualClock.value = tick.virtualTimestamp;
      if (context.value) metrics.value = { ...context.value.metrics };
    });
    const unsubEvent = rt.onEvent((event) => {
      eventHistory.value = [event, ...eventHistory.value.slice(0, 49)];
    });
    const unsubState = rt.onStateChange((state) => { playbackState.value = state; });
    teardownFns.push(unsubTick, unsubEvent, unsubState);

    await persistSimulation({
      id, name: simulationName.value, format: simulationFormat.value, seed, status: 'IDLE',
      virtualClock: startTime, config: { ...cfg }, metrics: { ...metrics.value },
      createdAt: Date.now(), updatedAt: Date.now(),
    });
    logger.info(`[SwarmStore] Initialized simulation ${id} (seed=${seed})`);
  }

  /** Initializes a new simulation session with engine context and runner bridges */
  async function initSimulation(cfg: SwarmSimulationInitConfig = {}): Promise<void> {
    const id = cfg.id ?? `sim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const seed = cfg.seed ?? 42;
    const startTime = cfg.startVirtualTime ?? 0;

    const ctx = createSimulationContext({ seed, startVirtualTime: startTime, instanceId: id, debug: cfg.debug ?? false });
    const tables = [];
    for (let i = 1; i <= (cfg.tableCount ?? 4); i++) {
      const tbl = createTableEntity({ id: `tbl-${i}`, venueId: 'v-primary', tableNumber: i, size: '9ft' });
      ctx.registerTable(tbl);
      tables.push(tbl);
    }
    ctx.registerVenue(createVenueEnvironment({ id: 'v-primary', name: 'Primary Billiards Hall', capacity: 64, tables }));

    ctx.registerAgent(createPlayerAgent('p1', 'Player 1', { fargoRate: 700 }));
    ctx.registerAgent(createPlayerAgent('p2', 'Player 2', { fargoRate: 650 }));

    // Seed initial event so queue is non-empty for real-time playback
    ctx.scheduleAt('TOURNAMENT_SCHEDULE_ANNOUNCED', 'tbl-1', startTime + 1000, { seed });

    await attachContext(ctx, { ...cfg, id, seed, startVirtualTime: startTime });
  }

  /** Starts real-time simulation execution */
  function startRealtime(): void {
    if (!realtimeRunner.value || playbackState.value === 'COMPLETED') return;
    realtimeRunner.value.play();
    playbackState.value = 'RUNNING';
  }

  /** Pauses the active runner and syncs status to Dexie */
  function pause(): void {
    if (!realtimeRunner.value) return;
    realtimeRunner.value.pause();
    playbackState.value = 'PAUSED';
    if (currentSimulationId.value) {
      persistSimulation({
        id: currentSimulationId.value, name: simulationName.value, format: simulationFormat.value,
        seed: simulationSeed.value, status: 'PAUSED', virtualClock: virtualClock.value,
        config: {}, metrics: { ...metrics.value }, createdAt: Date.now(), updatedAt: Date.now(),
      }).catch((err) => logger.warn('[SwarmStore] Failed to sync pause state to Dexie', err));
    }
  }

  /** Advances simulation by discrete steps */
  function step(count: number = 1): StepResult | null {
    if (!context.value) return null;
    if (playbackState.value === 'RUNNING') pause();
    playbackState.value = 'STEPPING';
    let lastResult: StepResult | null = null;

    try {
      if (stepRunner.value) {
        const res = stepRunner.value.stepN(count);
        for (const evt of res.events) eventHistory.value = [evt, ...eventHistory.value.slice(0, 49)];
        lastResult = {
          event: res.events[res.events.length - 1] ?? null, currentTimestamp: res.currentTimestamp,
          spawnedEvents: [], queueSize: context.value.eventQueue.size(),
        };
      } else {
        for (let i = 0; i < count; i++) {
          lastResult = context.value.step();
          if (lastResult.event) eventHistory.value = [lastResult.event, ...eventHistory.value.slice(0, 49)];
          if (context.value.eventQueue.isEmpty()) break;
        }
      }
      virtualClock.value = context.value.currentTimestamp;
      metrics.value = { ...context.value.metrics };
      playbackState.value = context.value.eventQueue.isEmpty() ? 'COMPLETED' : 'PAUSED';
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : String(err);
      playbackState.value = 'PAUSED';
    }
    return lastResult;
  }

  /** Updates simulation speed multiplier */
  function setSpeed(multiplier: ValidSpeedMultiplier): void {
    speedMultiplier.value = multiplier;
    if (realtimeRunner.value) realtimeRunner.value.setSpeed(multiplier);
  }

  /** Captures and persists an immutable world state snapshot */
  async function saveSnapshot(label: string = 'manual'): Promise<SimulationContextSnapshot | null> {
    if (!context.value || !currentSimulationId.value) return null;
    isPersisting.value = true;
    try {
      const snap = context.value.createSnapshot({ label });
      latestSnapshot.value = snap;
      await persistSnapshot({
        id: `snap_${currentSimulationId.value}_${snap.timestamp}_${Date.now()}`,
        simulationId: currentSimulationId.value, snapshotId: snap.snapshotId, label,
        virtualTimestamp: snap.timestamp, snapshot: snap, createdAt: Date.now(),
      });
      return snap;
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : 'Snapshot capture failed';
      return null;
    } finally {
      isPersisting.value = false;
    }
  }

  /** Restores a snapshot into the live simulation context */
  async function loadSnapshot(snapshotRecordId: string): Promise<boolean> {
    if (!context.value) return false;
    if (playbackState.value === 'RUNNING') pause();

    isPersisting.value = true;
    try {
      const snaps = await listSnapshots(currentSimulationId.value ?? '');
      const record = snaps.find((s) => s.id === snapshotRecordId || s.snapshotId === snapshotRecordId);
      if (!record) throw new Error(`Snapshot ${snapshotRecordId} not found`);
      const snapPayload = record.snapshot as SimulationContextSnapshot;
      context.value.restoreSnapshot(snapPayload);
      virtualClock.value = snapPayload.timestamp;
      metrics.value = { ...snapPayload.metrics };
      latestSnapshot.value = snapPayload;
      playbackState.value = 'PAUSED';
      return true;
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : 'Snapshot restoration failed';
      return false;
    } finally {
      isPersisting.value = false;
    }
  }

  /** Saves current session manifest */
  async function saveSession(name?: string): Promise<void> {
    if (!currentSimulationId.value) return;
    if (name) simulationName.value = name;
    await persistSimulation({
      id: currentSimulationId.value, name: simulationName.value, format: simulationFormat.value,
      seed: simulationSeed.value, status: playbackState.value, virtualClock: virtualClock.value,
      config: {}, metrics: { ...metrics.value }, monteCarloResults: monteCarloResults.value ?? undefined,
      createdAt: Date.now(), updatedAt: Date.now(),
    });
  }

  /** Loads a saved simulation session by ID */
  async function loadSession(id: string): Promise<boolean> {
    try {
      const record = await fetchSimulation(id);
      if (!record) return false;
      await initSimulation({
        id: record.id, name: record.name, format: record.format, seed: record.seed,
        startVirtualTime: record.virtualClock,
      });
      playbackState.value = record.status;
      virtualClock.value = record.virtualClock;
      metrics.value = { ...(record.metrics as unknown as SimulationMetrics) };
      if (record.monteCarloResults) monteCarloResults.value = record.monteCarloResults as MonteCarloSummary;
      return true;
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : 'Failed to load session';
      return false;
    }
  }

  /** Executes an asynchronous Monte Carlo statistical sweep */
  async function runMonteCarlo(config: MonteCarloConfig): Promise<MonteCarloSummary | null> {
    isLoading.value = true;
    playbackState.value = 'RUNNING';
    monteCarloProgress.value = {
      completedIterations: 0, totalIterations: config.iterations, percent: 0,
      elapsedWallClockMs: 0, estimatedTimeRemainingMs: 0,
    };
    try {
      const runner = new MonteCarloRunner(config.rootSeed ?? simulationSeed.value);
      const summary = await runner.run({
        ...config,
        onProgress: (prog) => {
          monteCarloProgress.value = prog;
          if (config.onProgress) config.onProgress(prog);
        },
      });
      monteCarloResults.value = summary;
      playbackState.value = 'COMPLETED';
      if (currentSimulationId.value) {
        await persistSimulation({
          id: currentSimulationId.value, name: simulationName.value, format: simulationFormat.value,
          seed: simulationSeed.value, status: 'COMPLETED', virtualClock: virtualClock.value,
          config: { iterations: config.iterations }, metrics: { ...metrics.value },
          monteCarloResults: summary, createdAt: Date.now(), updatedAt: Date.now(),
        });
      }
      return summary;
    } catch (err) {
      lastError.value = err instanceof Error ? err.message : 'Monte Carlo execution failed';
      playbackState.value = 'PAUSED';
      return null;
    } finally {
      isLoading.value = false;
    }
  }

  /** Resets simulation session and releases resources */
  function resetSimulation(): void {
    clearSubscriptions();
    currentSimulationId.value = null;
    simulationName.value = 'Uninitialized Simulation';
    playbackState.value = 'IDLE';
    virtualClock.value = 0;
    eventHistory.value = [];
    liveTableMeta.value = {};
    liveActivityLog.value = [];
    latestSnapshot.value = null;
    monteCarloResults.value = null;
    monteCarloProgress.value = null;
    context.value = null;
    realtimeRunner.value = null;
    stepRunner.value = null;
  }

  /** Opens the drill-down stats inspector drawer for a specific tab/entity. */
  function openInspector(tab: InspectorTab = 'AGENT', entityId: string | null = null): void {
    selectedInspectorTab.value = tab;
    selectedEntityId.value = entityId;
    isInspectorOpen.value = true;
  }

  /** Closes the drill-down stats inspector drawer. */
  function closeInspector(): void {
    isInspectorOpen.value = false;
  }

  return {
    context, realtimeRunner, stepRunner,
    currentSimulationId, simulationName, simulationFormat, simulationSeed,
    playbackState, virtualClock, speedMultiplier, eventHistory,
    liveTableMeta, liveActivityLog,
    latestSnapshot, metrics, monteCarloProgress, monteCarloResults,
    isLoading, isPersisting, lastError,
    formattedVirtualClock, activeTables, venueFleet, activeAgents, isSimulating,
    selectedInspectorTab, selectedEntityId, isInspectorOpen,
    openInspector, closeInspector,
    attachContext, initSimulation, startRealtime, pause, step, setSpeed,
    saveSnapshot, loadSnapshot, saveSession, loadSession,
    runMonteCarlo, resetSimulation,
  };
});
