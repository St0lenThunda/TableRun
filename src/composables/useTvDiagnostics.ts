/**
 * @file useTvDiagnostics.ts
 * @description Composable that gathers and provides real-time diagnostic telemetry
 * for the 4K Bar TV Signage Kiosk and secondary display screens.
 *
 * Provides venue directors and AV technicians with immediate visibility into:
 * 1. Channel Slug & Origin (URL Query parameter vs LocalStorage fallback)
 * 2. Real-Time Sync Stream Status (SSE vs Adaptive HTTP Delta Polling)
 * 3. Host LAN IP Address & Relay Endpoint
 * 4. Active Tournament & Bracket Progress (Format, Discipline, Matches, Tables)
 * 5. Display Environment (Resolution, Device Pixel Ratio, Fullscreen, User Agent)
 * 6. Local-First Dexie Database Record Counts
 */

import { ref, computed, onMounted, onUnmounted, getCurrentInstance } from 'vue';
import { getActiveChannelId, CHANNEL_QUERY_PARAM, regenerateOwnChannelId } from '../services/syncChannel';
import { getSyncTelemetry, fetchRemoteTournamentState, type SyncTelemetry } from '../services/syncService';
import { useBracketStore } from '../stores/bracketStore';
import { useTableStore } from '../stores/tableStore';
import { useDisplayStore } from '../stores/displayStore';
import { useAppI18n } from '../i18n';
import { db } from '../db';
import { logger } from '../utils/logger';

/**
 * Counts of local-first Dexie IndexedDB records displayed in the diagnostic storage card.
 */
export interface DexieRecordCounts {
  tournaments: number;
  matches: number;
  players: number;
  tables: number;
}

/**
 * Composable providing live sync telemetry, tournament summary metrics,
 * hardware environment info, and diagnostic report actions for `#display`.
 *
 * @returns Reactive telemetry state and diagnostic action handlers
 */
export function useTvDiagnostics() {
  const bracketStore = useBracketStore();
  const tableStore = useTableStore();
  const displayStore = useDisplayStore();
  const { t } = useAppI18n();

  const syncTelemetry = ref<SyncTelemetry>(getSyncTelemetry());
  const networkIp = ref<string>(t('display.diagDetecting'));
  const isRefreshing = ref<boolean>(false);
  const copyFeedback = ref<string | null>(null);
  const dexieCounts = ref<DexieRecordCounts>({
    tournaments: 0,
    matches: 0,
    players: 0,
    tables: 0,
  });

  let telemetryInterval: ReturnType<typeof setInterval> | null = null;

  /** Active channel slug currently watched or broadcasted by this display */
  const activeSlug = computed<string>(() => getActiveChannelId());

  /** Origin of the active slug: explicitly passed in query string or stored in local storage */
  const slugSource = computed<'URL_QUERY' | 'LOCAL_STORAGE'>(() => {
    if (typeof window !== 'undefined') {
      const fromUrl = new URLSearchParams(window.location.search).get(CHANNEL_QUERY_PARAM);
      if (fromUrl) return 'URL_QUERY';
    }
    return 'LOCAL_STORAGE';
  });

  /** Human-readable connection status indicator */
  const connectionStatus = computed<{
    label: string;
    variant: 'success' | 'warning' | 'info' | 'danger';
    detail: string;
  }>(() => {
    if (syncTelemetry.value.hasSseConnection) {
      return {
        label: t('display.diagSseActive'),
        variant: 'success',
        detail: t('display.diagSseDetail'),
      };
    }
    if (syncTelemetry.value.isPollingActive) {
      return {
        label: t('display.diagPollingActive'),
        variant: 'info',
        detail: t('display.diagPollingDetail'),
      };
    }
    if (syncTelemetry.value.isInitialized) {
      return {
        label: t('display.diagInitializing'),
        variant: 'warning',
        detail: t('display.diagInitDetail'),
      };
    }
    return {
      label: t('display.diagOffline'),
      variant: 'danger',
      detail: t('display.diagOfflineDetail'),
    };
  });

  /** Structured summary of the active tournament and bracket state */
  const tournamentSummary = computed(() => {
    const active = bracketStore.activeTournament;
    const na = t('display.diagNa');
    return {
      hasActiveTournament: !!active,
      name: active?.name ?? t('display.diagNoTournament'),
      id: active?.id ?? na,
      discipline: active?.discipline ?? na,
      format: active?.format ?? na,
      raceTo: active?.defaultRaceTo ?? na,
      handicapType: active?.handicapType ?? 'NONE',
      totalMatches: bracketStore.matches.length,
      completedMatches: bracketStore.completedMatchesCount,
      inProgressMatches: bracketStore.inProgressMatches.length,
      readyQueueCount: bracketStore.readyQueue.length,
      totalPlayers: bracketStore.players.length,
      champion: bracketStore.champion ? bracketStore.champion.name : null,
      progressPercent: bracketStore.progressPercent,
    };
  });

  /** Structured summary of the table allocator shelf */
  const tableSummary = computed(() => {
    return {
      total: tableStore.tables.length,
      active: tableStore.tables.filter((tbl) => tbl.currentMatchId !== null).length,
      open: tableStore.openTableCount,
    };
  });

  /** Hardware and display viewport telemetry */
  const displayEnvironment = computed(() => {
    if (typeof window === 'undefined') {
      return {
        viewport: 'SSR',
        screen: 'SSR',
        pixelRatio: 1,
        isFullscreen: false,
        userAgent: 'Node.js',
      };
    }
    return {
      viewport: `${window.innerWidth} × ${window.innerHeight} px`,
      screen: `${window.screen.width} × ${window.screen.height} px`,
      pixelRatio: `${window.devicePixelRatio.toFixed(2)}x`,
      isFullscreen: displayStore.isFullscreen,
      userAgent: navigator.userAgent,
    };
  });

  /**
   * Refreshes local Dexie record counts for storage health diagnostics.
   */
  async function refreshDexieCounts(): Promise<void> {
    try {
      const [tCount, mCount, pCount, tblCount] = await Promise.all([
        db.tournaments.count(),
        db.matches.count(),
        db.players.count(),
        db.billiardTables.count(),
      ]);
      dexieCounts.value = {
        tournaments: tCount,
        matches: mCount,
        players: pCount,
        tables: tblCount,
      };
    } catch (err) {
      logger.warn('[TvDiagnostics] Failed to fetch Dexie record counts:', err);
    }
  }

  /**
   * Fetches the local server LAN IP address for QR codes and diagnostics.
   */
  async function fetchNetworkIp(): Promise<void> {
    try {
      const res = await fetch('/api/sync/network-ip');
      if (res.ok) {
        const data = (await res.json()) as { ip: string };
        networkIp.value = data.ip;
      } else {
        networkIp.value = t('display.diagLocalhost');
      }
    } catch {
      networkIp.value = typeof window !== 'undefined' ? window.location.hostname : t('common.offline');
    }
  }

  /**
   * Triggers an immediate network sync poll and updates telemetry state.
   */
  async function forceResync(): Promise<void> {
    isRefreshing.value = true;
    try {
      await fetchRemoteTournamentState();
      syncTelemetry.value = getSyncTelemetry();
      await refreshDexieCounts();
      logger.info('[TvDiagnostics] Forced remote tournament state synchronization complete.');
    } finally {
      setTimeout(() => {
        isRefreshing.value = false;
      }, 500);
    }
  }

  /**
   * Formats and copies a complete diagnostic JSON report to the clipboard.
   */
  async function copyDiagnosticsReport(): Promise<boolean> {
    const report = {
      timestamp: new Date().toISOString(),
      channel: {
        slug: activeSlug.value,
        source: slugSource.value,
      },
      network: {
        hostIp: networkIp.value,
        status: connectionStatus.value.label,
        telemetry: syncTelemetry.value,
      },
      tournament: tournamentSummary.value,
      tables: tableSummary.value,
      display: displayEnvironment.value,
      dexieCache: dexieCounts.value,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      copyFeedback.value = t('display.diagCopiedFeedback');
      setTimeout(() => {
        copyFeedback.value = null;
      }, 3000);
      return true;
    } catch {
      copyFeedback.value = t('display.diagClipboardError');
      setTimeout(() => {
        copyFeedback.value = null;
      }, 3000);
      return false;
    }
  }

  /**
   * Unlinks the current channel slug and resets the screen so it can be re-paired.
   */
  function unlinkScreenChannel(): void {
    const newSlug = regenerateOwnChannelId();
    logger.info(`[TvDiagnostics] Unlinked channel slug, generated new slug: ${newSlug}`);
    if (typeof window !== 'undefined') {
      window.location.href = `${window.location.origin}${window.location.pathname}#display`;
    }
  }

  /** Starts real-time 1.5s interval updating the telemetry snapshot while dialog is active */
  function startTelemetryMonitoring(): void {
    syncTelemetry.value = getSyncTelemetry();
    refreshDexieCounts().catch(() => {});
    fetchNetworkIp().catch(() => {});

    if (telemetryInterval) clearInterval(telemetryInterval);
    telemetryInterval = setInterval(() => {
      syncTelemetry.value = getSyncTelemetry();
    }, 1500);
  }

  function stopTelemetryMonitoring(): void {
    if (telemetryInterval) {
      clearInterval(telemetryInterval);
      telemetryInterval = null;
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      startTelemetryMonitoring();
    });

    onUnmounted(() => {
      stopTelemetryMonitoring();
    });
  }

  return {
    activeSlug,
    slugSource,
    syncTelemetry,
    connectionStatus,
    networkIp,
    isRefreshing,
    copyFeedback,
    dexieCounts,
    tournamentSummary,
    tableSummary,
    displayEnvironment,
    forceResync,
    copyDiagnosticsReport,
    unlinkScreenChannel,
    startTelemetryMonitoring,
    stopTelemetryMonitoring,
  };
}
