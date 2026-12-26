/**
 * @file useTvDiagnostics.test.ts
 * @description Unit tests for useTvDiagnostics composable:
 * channel slug detection, connection status categorization, tournament summary metrics,
 * table allocation shelf telemetry, and diagnostic JSON report generation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTvDiagnostics } from '../useTvDiagnostics';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';

describe('useTvDiagnostics Composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('exposes active channel slug and detects storage origin', () => {
    const { activeSlug, slugSource } = useTvDiagnostics();

    expect(activeSlug.value).toBeDefined();
    expect(typeof activeSlug.value).toBe('string');
    expect(activeSlug.value.length).toBeGreaterThan(0);
    expect(slugSource.value).toBe('LOCAL_STORAGE');
  });

  it('computes connection status details appropriately based on telemetry', () => {
    const { connectionStatus, syncTelemetry } = useTvDiagnostics();

    // Default or mock test environment state
    expect(connectionStatus.value).toHaveProperty('label');
    expect(connectionStatus.value).toHaveProperty('variant');
    expect(connectionStatus.value).toHaveProperty('detail');

    // Simulate SSE connection
    syncTelemetry.value.hasSseConnection = true;
    expect(connectionStatus.value.label).toBe('SSE STREAM ACTIVE');
    expect(connectionStatus.value.variant).toBe('success');

    // Simulate fallback HTTP polling
    syncTelemetry.value.hasSseConnection = false;
    syncTelemetry.value.isPollingActive = true;
    expect(connectionStatus.value.label).toContain('HTTP DELTA POLLING');
    expect(connectionStatus.value.variant).toBe('info');
  });

  it('summarizes tournament state, progress percent, and match metrics', async () => {
    const bracketStore = useBracketStore();
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3);

    const { tournamentSummary } = useTvDiagnostics();

    expect(tournamentSummary.value.hasActiveTournament).toBe(true);
    expect(tournamentSummary.value.name).toContain('8-Ball');
    expect(tournamentSummary.value.format).toBe('DOUBLE_ELIMINATION');
    expect(tournamentSummary.value.discipline).toBe('8-BALL');
    expect(tournamentSummary.value.totalPlayers).toBe(8);
    expect(tournamentSummary.value.totalMatches).toBeGreaterThan(0);
    expect(tournamentSummary.value.progressPercent).toBe(0);
  });

  it('summarizes venue table allocations', async () => {
    const tableStore = useTableStore();
    await tableStore.initTables();

    const { tableSummary } = useTvDiagnostics();

    expect(tableSummary.value.total).toBe(tableStore.tables.length);
    expect(tableSummary.value.open).toBe(tableStore.tables.length);
    expect(tableSummary.value.active).toBe(0);
  });

  it('formats and copies a complete diagnostic JSON report to the clipboard', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const { copyDiagnosticsReport, copyFeedback } = useTvDiagnostics();

    const success = await copyDiagnosticsReport();
    expect(success).toBe(true);
    expect(writeTextMock).toHaveBeenCalledOnce();
    expect(copyFeedback.value).toContain('copied to clipboard');

    const serializedReport = JSON.parse(writeTextMock.mock.calls[0][0]);
    expect(serializedReport).toHaveProperty('timestamp');
    expect(serializedReport).toHaveProperty('channel');
    expect(serializedReport).toHaveProperty('tournament');
    expect(serializedReport).toHaveProperty('tables');
    expect(serializedReport).toHaveProperty('display');
  });

  it('manages telemetry monitoring interval cleanly', () => {
    const { startTelemetryMonitoring, stopTelemetryMonitoring } = useTvDiagnostics();

    expect(() => {
      startTelemetryMonitoring();
      stopTelemetryMonitoring();
    }).not.toThrow();
  });
});
