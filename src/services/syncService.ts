/**
 * @file syncService.ts
 * @description Real-time cross-tab and cross-device synchronization service.
 *
 * Architecture:
 * 1. BroadcastChannel: Provides instant, zero-latency cross-tab/cross-window event streaming
 *    for directors and viewers open on the same machine.
 * 2. Server-Sent Events (SSE) & Local HTTP Relay: Broadcasts real-time state changes to mobile
 *    phones, tablets, and overhead TVs connected over the venue Wi-Fi / LAN.
 * 3. Local-First Dexie Persistence: Automatically caches received state on viewers so a page
 *    refresh retains the latest scores without resetting the tournament.
 */

import { watch } from 'vue';
import { db, type BilliardTable } from '../db';
import { randomUuid } from '../utils/randomId';
import { logger } from '../utils/logger';
import { normalizeLocale, type SupportedLocale } from '../i18n';
import { useBracketStore } from '../stores/bracketStore';
import { useTableStore } from '../stores/tableStore';
import { useDisplayStore } from '../stores/displayStore';
import { usePayoutStore } from '../stores/payoutStore';
import { useLeagueStore } from '../stores/leagueStore';
import type { ChampMatchSheet } from '../packages/champs-league/types';
import type { Tournament, Match, Player } from '../types/bracket';
import type { ChopAgreement } from '../types/payout';
import {
  getActiveChannelId, getChannelSecret, setOwnChannelId,
  setLeagueModeChannelActive, toPublicTournament, CHANNEL_QUERY_PARAM,
} from './syncChannel';

/** Payload structure transferred during real-time sync events */
export interface SyncPayload {
  type: 'STATE_UPDATE' | 'RESET_TOURNAMENT' | 'PING';
  senderId: string;
  timestamp: string;
  channel?: string;
  tournamentId?: string;
  fixtureId?: string;
  data?: {
    tournament: Tournament | null;
    matches: Match[];
    players: Player[];
    tables: BilliardTable[];
    chopAgreement?: ChopAgreement | null;
    netPrizePurse?: number;
    champsSheet?: ChampMatchSheet;
    liveChampsSheets?: ChampMatchSheet[];
    leagueKitId?: string;
    isLeagueRoom?: boolean;
    /** Explicit Bar TV (`#display`) language configured by the venue or director */
    displayLocale?: SupportedLocale;
  };
  auth?: {
    creatorPin?: string;
    creatorToken?: string;
  };
}

const clientId = `client_${randomUuid()}`;
let broadcastChannel: BroadcastChannel | null = null;
let sseSource: EventSource | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let pollIntervalTimer: ReturnType<typeof setInterval> | null = null;
let isApplyingRemoteUpdate = false;
let isInitialized = false;
let isPollingInFlight = false;
let lastKnownTimestamp = '';
const ACTIVE_POLL_INTERVAL_MS = 1500;
const BACKGROUND_POLL_INTERVAL_MS = 6000;

let sseChannel = '';

function connectSseStream(channel: string): void {
  if (typeof EventSource === 'undefined') return;
  if (sseSource && sseChannel === channel) return;
  if (sseSource) {
    sseSource.close();
    sseSource = null;
  }
  sseChannel = channel;
  try {
    sseSource = new EventSource(`/api/sync/stream?channel=${encodeURIComponent(channel)}`);

    sseSource.onmessage = (event) => {
      try {
        const payload: SyncPayload = JSON.parse(event.data);
        if (payload.type !== 'PING' && payload.timestamp) {
          lastKnownTimestamp = payload.timestamp;
        }
        handleIncomingMessage(payload);
      } catch (parseErr) {
        logger.warn('[SyncHub] Failed to parse SSE event message', parseErr);
      }
    };

    sseSource.onerror = () => {
      if (!pollIntervalTimer) {
        logger.info('[SyncHub] SSE stream inactive, activating adaptive HTTP delta polling');
        startPolling();
      }
    };

    logger.info(`[SyncHub] EventSource SSE connected to channel: ${channel}`);
  } catch (err) {
    logger.warn('[SyncHub] Failed to connect SSE stream, activating polling', err);
    if (!pollIntervalTimer) startPolling();
  }
}

/**
 * Ensures devices inside the League Night Suite (#league) immediately converge onto
 * the shared venue league channel and begin bi-directional SSE + active HTTP polling.
 */
export async function ensureLeagueSyncConnected(): Promise<boolean> {
  setLeagueModeChannelActive(true);
  const channel = getActiveChannelId();
  if (!isInitialized) {
    initSyncService();
  } else {
    if (sseChannel !== channel) {
      lastKnownTimestamp = '';
      connectSseStream(channel);
    }
    if (!pollIntervalTimer && !import.meta.env?.VITEST) {
      startPolling(ACTIVE_POLL_INTERVAL_MS);
    }
  }
  return await fetchRemoteTournamentState();
}

/**
 * Initializes cross-tab and cross-device synchronization listeners and store subscribers.
 */
export function initSyncService(): void {
  if (isInitialized) return;
  isInitialized = true;

  // 1. Initialize Native BroadcastChannel (supported in all modern browsers)
  if (typeof BroadcastChannel !== 'undefined' && !broadcastChannel) {
    try {
      broadcastChannel = new BroadcastChannel('tablerun_sync');
      broadcastChannel.onmessage = (event: MessageEvent<SyncPayload>) => {
        handleIncomingMessage(event.data);
      };
      logger.info(`[SyncHub] BroadcastChannel initialized with client ID: ${clientId}`);
    } catch (err) {
      logger.warn('[SyncHub] Failed to initialize BroadcastChannel', err);
    }
  }

  // 2. Initialize SSE connection to local dev server / Wi-Fi relay
  if (typeof EventSource !== 'undefined' && !sseSource) {
    connectSseStream(getActiveChannelId());
  }

  // Always maintain adaptive delta polling in real browser runtimes so mobile phones
  // receive updates within 1.5s even if SSE buffers or suspends
  if (typeof window !== 'undefined' && !import.meta.env?.VITEST && !pollIntervalTimer) {
    startPolling(ACTIVE_POLL_INTERVAL_MS);
  }

  try {
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();
    const payoutStore = usePayoutStore();
    const champsStore = useLeagueStore();
    const displayStore = useDisplayStore();
    bracketStore.$subscribe(() => { triggerDebouncedBroadcast(); });
    tableStore.$subscribe(() => { triggerDebouncedBroadcast(); });
    payoutStore.$subscribe(() => { triggerDebouncedBroadcast(); });
    champsStore.$subscribe(() => { triggerDebouncedBroadcast(); });
    watch(
      () => [displayStore.tvDisplayLocale, displayStore.syncedVenueDisplayLocale] as const,
      ([tvLocale, venueLocale]) => {
        if ((tvLocale ?? venueLocale) !== null) {
          triggerDebouncedBroadcast();
        }
      },
      { flush: 'sync' },
    );
  } catch (storeErr) {
    logger.warn('[SyncHub] Store subscription skipped (test/ssr environment)', storeErr);
  }
}

/**
 * Debounces store mutations to prevent rapid broadcast storms.
 */
function triggerDebouncedBroadcast(): void {
  if (isApplyingRemoteUpdate) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    broadcastStateUpdate();
  }, 60);
}

/**
 * Processes incoming sync messages from either BroadcastChannel or SSE.
 *
 * @param payload - Incoming message payload
 */
export async function handleIncomingMessage(payload: SyncPayload): Promise<void> {
  if (!payload || payload.senderId === clientId) {
    // Ignore messages generated by this exact browser tab to avoid redundant loops
    return;
  }

  if (payload.timestamp) {
    lastKnownTimestamp = payload.timestamp;
  }

  const bracketStore = useBracketStore();
  const tableStore = useTableStore();

  if (payload.type === 'RESET_TOURNAMENT') {
    logger.info('[SyncHub] Received remote RESET_TOURNAMENT signal');
    isApplyingRemoteUpdate = true;
    try {
      bracketStore.activeTournament = null;
      bracketStore.matches = [];
      bracketStore.players = [];
      bracketStore.notificationMessage = 'Tournament reset by director.';
      await db.matches.clear();
      await db.tournaments.clear();
    } catch (err) {
      logger.error('[SyncHub] Error applying remote reset', err);
    } finally {
      isApplyingRemoteUpdate = false;
    }
    return;
  }

  if (payload.type === 'STATE_UPDATE' && payload.data) {
    const { tournament, matches, players, tables } = payload.data;
    logger.info(
      `[SyncHub] Applying remote STATE_UPDATE: ${matches?.length ?? 0} matches, ${tables?.length ?? 0} tables.`
    );

    isApplyingRemoteUpdate = true;
    try {
      // 1. Update in-memory reactive stores
      bracketStore.applyRemoteSnapshot({ tournament, matches, players });
      if (tables) {
        tableStore.applyRemoteTables(tables);
      }
      if (payload.data.chopAgreement !== undefined) {
        try {
          usePayoutStore().applyRemoteChopAgreement(payload.data.chopAgreement);
        } catch {
          // Ignore if payoutStore is unavailable in isolated tests
        }
      }
      if (payload.data.champsSheet) {
        const champsStore = useLeagueStore();
        if (typeof champsStore.syncRemoteSheet === 'function') {
          champsStore.syncRemoteSheet(payload.data.champsSheet);
        }
        if (!tournament) {
          try {
            const displayStore = useDisplayStore();
            if (displayStore.tvDisplayFeed === 'AUTO') {
              displayStore.setTvDisplayFeed('LEAGUE');
            }
          } catch {
            // Ignore if displayStore is unavailable
          }
        }
      }
      if (payload.data.liveChampsSheets && Array.isArray(payload.data.liveChampsSheets)) {
        const champsStore = useLeagueStore();
        if (typeof champsStore.syncRemoteSheet === 'function') {
          for (const s of payload.data.liveChampsSheets) {
            champsStore.syncRemoteSheet(s);
          }
        }
      }
      if (payload.data.displayLocale !== undefined) {
        const incomingDisplayLocale = normalizeLocale(payload.data.displayLocale);
        if (incomingDisplayLocale) {
          try {
            useDisplayStore().setSyncedVenueDisplayLocale(incomingDisplayLocale);
          } catch {
            // Ignore if displayStore is unavailable
          }
        }
      }

      // 2. Cache in local Dexie so viewers survive page refreshes
      if (tournament) await db.tournaments.put(tournament);
      if (matches && matches.length > 0) await db.matches.bulkPut(matches);
      if (players && players.length > 0) await db.players.bulkPut(players);
      if (tables && tables.length > 0) await db.billiardTables.bulkPut(tables);
    } catch (err) {
      logger.error('[SyncHub] Error applying remote snapshot to Dexie', err);
    } finally {
      isApplyingRemoteUpdate = false;
    }
  }
}

/**
 * Broadcasts the current tournament and table state to all mobile viewers and secondary screens.
 * Called automatically by store subscribers or manually when critical changes occur.
 */
export async function broadcastStateUpdate(): Promise<void> {
  if (isApplyingRemoteUpdate) {
    // Skip broadcasting if we are currently reflecting a received remote message
    return;
  }

  const bracketStore = useBracketStore();
  const tableStore = useTableStore();
  const payoutStore = usePayoutStore();
  const champsStore = useLeagueStore();
  const channel = getActiveChannelId();
  const isReset = !bracketStore.activeTournament && !champsStore.activeSheet;

  // Sanitized tournament model stripped of creatorToken and creatorPin
  const publicTournament = toPublicTournament(bracketStore.activeTournament);

  // Only attach displayLocale when explicitly configured by the venue or TV stick,
  // preventing unconfigured player/captain phones from clobbering a venue's TV language.
  let configuredDisplayLocale: SupportedLocale | null = null;
  try {
    const displayStore = useDisplayStore();
    configuredDisplayLocale = displayStore.tvDisplayLocale ?? displayStore.syncedVenueDisplayLocale ?? null;
  } catch {
    // Ignore if displayStore is unavailable in isolated tests
  }

  const payload: SyncPayload = {
    type: isReset ? 'RESET_TOURNAMENT' : 'STATE_UPDATE',
    senderId: clientId,
    timestamp: new Date().toISOString(),
    channel,
    tournamentId: bracketStore.activeTournament?.id,
    fixtureId: champsStore.activeSheet?.fixtureId,
    data: isReset
      ? undefined
      : {
          tournament: publicTournament,
          matches: bracketStore.matches,
          players: bracketStore.players,
          tables: tableStore.tables,
          chopAgreement: payoutStore.chopAgreement,
          netPrizePurse: payoutStore.summary.netPrizePurse,
          champsSheet: champsStore.activeSheet,
          liveChampsSheets: Object.values(champsStore.liveSheets || {}),
          leagueKitId: champsStore.activeKitId,
          isLeagueRoom: Boolean(
            champsStore.activeSheet || Object.keys(champsStore.liveSheets || {}).length > 0,
          ),
          ...(configuredDisplayLocale ? { displayLocale: configuredDisplayLocale } : {}),
        },
  };

  // 1. Broadcast to other open tabs on this machine (public payload only)
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(JSON.parse(JSON.stringify(payload)));
    } catch (err) {
      logger.warn('[SyncHub] BroadcastChannel publish failed', err);
    }
  }

  lastKnownTimestamp = payload.timestamp;

  // 2. Publish to local network relay server or Netlify Function
  if (typeof fetch !== 'undefined') {
    try {
      const secret = getChannelSecret(channel);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (secret) {
        headers['Authorization'] = `Bearer ${secret}`;
      }

      // Attach private credentials so backend can verify claims securely
      const networkPayload: SyncPayload = {
        ...payload,
        auth: bracketStore.activeTournament
          ? {
              creatorPin: bracketStore.activeTournament.creatorPin,
              creatorToken: bracketStore.activeTournament.creatorToken,
            }
          : undefined,
      };

      await fetch('/api/sync/publish', {
        method: 'POST',
        headers,
        body: JSON.stringify(networkPayload),
      });
    } catch {
      // Offline / standalone PWA mode without backend server: fails gracefully
    }
  }
}

/**
 * Broadcasts an explicit tournament reset event across tabs and to network viewers.
 */
export async function broadcastReset(): Promise<void> {
  const channel = getActiveChannelId();
  const payload: SyncPayload = {
    type: 'RESET_TOURNAMENT',
    senderId: clientId,
    timestamp: new Date().toISOString(),
    channel,
  };

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(payload);
    } catch (err) {
      logger.warn('[SyncHub] BroadcastChannel reset failed', err);
    }
  }

  lastKnownTimestamp = payload.timestamp;

  if (typeof fetch !== 'undefined') {
    try {
      const secret = getChannelSecret(channel);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (secret) {
        headers['Authorization'] = `Bearer ${secret}`;
      }
      await fetch('/api/sync/publish', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
    } catch {
      // Offline fallback
    }
  }
}

/**
 * Polls the sync state endpoint. If a newer snapshot exists compared to lastKnownTimestamp,
 * it is automatically dispatched to handleIncomingMessage.
 *
 * @returns boolean - True if a modified snapshot was received and applied, false otherwise
 */
export async function pollSyncState(): Promise<boolean> {
  if (typeof fetch === 'undefined' || isPollingInFlight) return false;

  isPollingInFlight = true;
  try {
    const channel = getActiveChannelId();
    const query = new URLSearchParams({ channel });
    if (lastKnownTimestamp) {
      query.set('since', lastKnownTimestamp);
    }

    const res = await fetch(`/api/sync/state?${query.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return false;
    const body = await res.json();

    if (body && body.modified && body.snapshot) {
      if (body.snapshot.timestamp) {
        lastKnownTimestamp = body.snapshot.timestamp;
      }
      await handleIncomingMessage(body.snapshot);
      return true;
    }
    return false;
  } catch {
    // Network offline or unreachable: fails gracefully, retried on next interval
    return false;
  } finally {
    isPollingInFlight = false;
  }
}

/**
 * Adjusts polling cadence based on document visibility.
 * Reduces battery and network consumption when phone is locked or backgrounded.
 */
function handleVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    startPolling(BACKGROUND_POLL_INTERVAL_MS);
  } else {
    pollSyncState().catch(() => {});
    startPolling(ACTIVE_POLL_INTERVAL_MS);
  }
}

/**
 * Starts adaptive HTTP delta polling for remote tournament updates.
 * Essential for serverless deployments (Netlify) where persistent SSE connections are not supported.
 *
 * @param intervalMs - Polling frequency in milliseconds (default: 1500ms)
 */
export function startPolling(intervalMs: number = ACTIVE_POLL_INTERVAL_MS): void {
  stopPolling();

  pollSyncState().catch(() => {});

  pollIntervalTimer = setInterval(() => {
    pollSyncState().catch(() => {});
  }, intervalMs);

  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
}

/**
 * Stops the active polling loop and cleans up visibility listeners.
 */
export function stopPolling(): void {
  if (pollIntervalTimer) {
    clearInterval(pollIntervalTimer);
    pollIntervalTimer = null;
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
}

/**
 * Returns the current last known sync timestamp for diagnostics or testing.
 */
export function getLastKnownTimestamp(): string {
  return lastKnownTimestamp;
}

/**
 * Resets sync service state (primarily used in testing).
 */
export function resetSyncServiceForTesting(): void {
  stopPolling();
  lastKnownTimestamp = '';
  sseChannel = '';
  isInitialized = false;
  isApplyingRemoteUpdate = false;
  setLeagueModeChannelActive(false);
  if (sseSource) { sseSource.close(); sseSource = null; }
  if (broadcastChannel) { broadcastChannel.close(); broadcastChannel = null; }
}

/**
 * Fetches the active tournament snapshot from the network server, if available.
 * Useful when a mobile viewer opens the portal on Wi-Fi/cellular for the first time.
 */
export async function fetchRemoteTournamentState(): Promise<boolean> {
  const polled = await pollSyncState();
  if (polled) return true;

  if (typeof fetch === 'undefined') return false;

  try {
    const channel = getActiveChannelId();
    const res = await fetch(`/api/sync/state?channel=${encodeURIComponent(channel)}`);
    if (!res.ok) return false;
    const body = await res.json();
    if (body && body.snapshot && body.snapshot.data) {
      if (body.snapshot.timestamp) {
        lastKnownTimestamp = body.snapshot.timestamp;
      }
      await handleIncomingMessage(body.snapshot);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Reconnects real-time sync service to a new channel (e.g. after TV pairing).
 * Closes old streams, updates localStorage & query param, restarts SSE, and restores remote state.
 *
 * @param newChannel - Target cue-sports channel slug
 * @returns Promise<boolean> - True if tournament state was successfully restored
 */
export async function reconnectSyncChannel(newChannel: string): Promise<boolean> {
  logger.info(`[SyncHub] Reconnecting sync service to channel: ${newChannel}`);
  setOwnChannelId(newChannel);

  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.set(CHANNEL_QUERY_PARAM, newChannel);
    window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
  }

  resetSyncServiceForTesting();
  initSyncService();
  return await fetchRemoteTournamentState();
}

/** Real-time sync diagnostic telemetry snapshot for kiosk inspections */
export interface SyncTelemetry {
  clientId: string;
  isInitialized: boolean;
  hasSseConnection: boolean;
  isPollingActive: boolean;
  lastKnownTimestamp: string;
}

/**
 * Returns a live telemetry snapshot of sync health for TV diagnostic modals.
 */
export function getSyncTelemetry(): SyncTelemetry {
  const sseOpen = typeof EventSource !== 'undefined' && !!sseSource && sseSource.readyState === EventSource.OPEN;
  return {
    clientId,
    isInitialized,
    hasSseConnection: sseOpen,
    isPollingActive: !!pollIntervalTimer,
    lastKnownTimestamp,
  };
}

