/**
 * @file swarmReportEngine.ts
 * @description Pure engine helpers for generating Swarm Simulation Ending Reports
 * and Edge-Case Debug injection presets.
 */

import type { SimulationContext } from './core/contracts/context';
import type { SimulationEvent } from './core/types';

export interface SwarmEndingReport {
  status: 'COMPLETED' | 'IN_PROGRESS' | 'IDLE';
  format: string;
  seed: number;
  virtualDurationMs: number;
  virtualDurationLabel: string;
  eventsProcessed: number;
  pendingQueueCount: number;
  racksSimulated: number;
  matchesCompleted: number;
  shotClockFouls: number;
  disputesArbitrated: number;
  maintenanceCount: number;
  tableCount: number;
  availableTableCount: number;
  eventTypeCounts: Record<string, number>;
  recentHistory: SimulationEvent[];
}

export interface EdgeCasePreset {
  id: string;
  label: string;
  description: string;
  eventType: string;
  payload: Record<string, unknown>;
}

export const EDGE_CASE_PRESETS: EdgeCasePreset[] = [
  {
    id: 'table_breakdown',
    label: 'Table Breakdown',
    description: 'Marks Table 1 for maintenance to test match relocation.',
    eventType: 'TABLE_MAINTENANCE_START',
    payload: { reason: 'Cloth tear / spilled drink' },
  },
  {
    id: 'noise_spike',
    label: '88 dB Noise Spike',
    description: 'Simulates a loud bar rush affecting player focus.',
    eventType: 'VENUE',
    payload: { noiseDb: 88, note: 'Crowded sports bar spike' },
  },
  {
    id: 'shot_clock_foul',
    label: 'Shot Clock Foul',
    description: 'Injects a slow-play 30s expiration foul into the queue.',
    eventType: 'SHOT_CLOCK',
    payload: { foul: true, reason: 'Shot clock expired' },
  },
  {
    id: 'captain_dispute',
    label: 'Captain Dispute',
    description: 'Triggers a mid-match rules dispute for arbitration.',
    eventType: 'DISPUTE',
    payload: { reason: 'Ball-in-hand foul disagreement' },
  },
];

/**
 * Formats virtual milliseconds into a human-readable `Xh Ym Zs` label.
 */
export function formatVirtualDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

/**
 * Builds a structured ending & debugging report from a SimulationContext.
 */
export function buildSwarmEndingReport(
  ctx: SimulationContext | null,
  format: string,
  seed: number,
  playbackState: string,
): SwarmEndingReport {
  if (!ctx) {
    return {
      status: 'IDLE',
      format,
      seed,
      virtualDurationMs: 0,
      virtualDurationLabel: '0s',
      eventsProcessed: 0,
      pendingQueueCount: 0,
      racksSimulated: 0,
      matchesCompleted: 0,
      shotClockFouls: 0,
      disputesArbitrated: 0,
      maintenanceCount: 0,
      tableCount: 0,
      availableTableCount: 0,
      eventTypeCounts: {},
      recentHistory: [],
    };
  }

  const history = ctx.getRecentHistory(200);
  const eventTypeCounts: Record<string, number> = {};
  let maintenanceCount = 0;

  for (const ev of history) {
    eventTypeCounts[ev.type] = (eventTypeCounts[ev.type] ?? 0) + 1;
    if (ev.type === 'TABLE_MAINTENANCE_START' || ev.type === 'TABLE_MAINTENANCE_TRIGGERED') {
      maintenanceCount++;
    }
  }

  const tables = ctx
    .getAllVenues()
    .flatMap((v) => (Array.isArray(v.tables) ? v.tables : Array.from(v.tables.values())));
  const availableTableCount = tables.filter((t) => (t.status ?? t.state) === 'AVAILABLE').length;
  const metrics = ctx.metrics;
  const pendingQueueCount = ctx.eventQueue.size();

  const status: SwarmEndingReport['status'] =
    playbackState === 'COMPLETED' || (metrics.eventsProcessed > 0 && pendingQueueCount === 0)
      ? 'COMPLETED'
      : metrics.eventsProcessed > 0
        ? 'IN_PROGRESS'
        : 'IDLE';

  return {
    status,
    format,
    seed,
    virtualDurationMs: ctx.elapsedVirtualMs,
    virtualDurationLabel: formatVirtualDuration(ctx.elapsedVirtualMs),
    eventsProcessed: metrics.eventsProcessed,
    pendingQueueCount,
    racksSimulated: metrics.racksSimulated,
    matchesCompleted: metrics.matchesCompleted,
    shotClockFouls: metrics.shotClockFouls,
    disputesArbitrated: metrics.disputesArbitrated,
    maintenanceCount,
    tableCount: tables.length,
    availableTableCount,
    eventTypeCounts,
    recentHistory: [...history].reverse(),
  };
}
