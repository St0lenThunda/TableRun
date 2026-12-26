/**
 * @file useTvPairing.ts
 * @description Composable that manages TV Screen Rendezvous Pairing.
 *
 * Eliminates the need to type long URLs or channel IDs on Smart TV remotes:
 * 1. An unpaired TV displays a 6-digit code (e.g. '849-201') and camera QR code.
 * 2. The Director enters the 6-digit code on their phone (or scans the QR code).
 * 3. The server links the code to the Director's channel.
 * 4. The TV receives the paired channel and immediately launches the 4K Bar TV scoreboard.
 */

import { ref, computed, onUnmounted, getCurrentInstance } from 'vue';
import { getActiveChannelId, getChannelSecret, setOwnChannelId } from '../services/syncChannel';
import { reconnectSyncChannel, broadcastStateUpdate } from '../services/syncService';
import { useDisplayStore } from '../stores/displayStore';
import { useLeagueStore } from '../stores/leagueStore';
import { t as translate } from '../i18n';
import { logger } from '../utils/logger';

// Shared Singleton State (SSOT) across Director modals and TV kiosk screens
const isPairModalOpen = ref<boolean>(false);
const pairingCode = ref<string | null>(null);
const expiresAt = ref<number | null>(null);
const isRequestingCode = ref<boolean>(false);
const pairedChannel = ref<string | null>(null);
const pairedFeed = ref<'TOURNAMENT' | 'LEAGUE' | null>(null);
const pairStatus = ref<'IDLE' | 'PENDING' | 'PAIRED' | 'EXPIRED'>('IDLE');
let pollInterval: ReturnType<typeof setInterval> | null = null;

// Director Phone State
const inputCode = ref<string>('');
const isClaiming = ref<boolean>(false);
const claimError = ref<string | null>(null);
const claimSuccess = ref<boolean>(false);
const preferredFeed = ref<'TOURNAMENT' | 'LEAGUE' | null>(null);

/**
 * Composable managing TV screen 6-digit pairing state and director claim actions.
 *
 * @returns Reactive pairing code state, polling lifecycle controls, and claim actions
 */
export function useTvPairing() {
  /**
   * Formats a 6-digit code with a middle hyphen for scannability across a bar (e.g. '849 - 201').
   */
  const formattedCode = computed<string>(() => {
    if (!pairingCode.value || pairingCode.value.length !== 6) return '------';
    return `${pairingCode.value.slice(0, 3)} - ${pairingCode.value.slice(3)}`;
  });

  /**
   * TV calls this to request a fresh 6-digit pairing code from the server.
   */
  async function requestPairCode(): Promise<void> {
    isRequestingCode.value = true;
    pairStatus.value = 'PENDING';
    try {
      const res = await fetch('/api/sync/pair-request', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { code: string; expiresAt: number };
        pairingCode.value = data.code;
        expiresAt.value = data.expiresAt;
        startPolling();
      } else {
        pairStatus.value = 'EXPIRED';
      }
    } catch (err) {
      logger.error('[TvPairing] Failed to request pair code:', err);
      pairStatus.value = 'EXPIRED';
    } finally {
      isRequestingCode.value = false;
    }
  }

  /**
   * TV polls every 1.5 seconds to see if the Director has claimed this code.
   */
  function startPolling(): void {
    stopPolling();
    pollInterval = setInterval(async () => {
      if (!pairingCode.value) return;
      try {
        const res = await fetch(`/api/sync/pair-status?code=${pairingCode.value}`);
        if (res.ok) {
          const data = (await res.json()) as {
            status: 'PENDING' | 'PAIRED' | 'EXPIRED';
            channel?: string;
            feed?: 'TOURNAMENT' | 'LEAGUE';
          };
          if (data.status === 'PAIRED' && data.channel) {
            if (data.feed === 'LEAGUE' || data.feed === 'TOURNAMENT') {
              pairedFeed.value = data.feed;
              try {
                const displayStore = useDisplayStore();
                displayStore.setTvDisplayFeed(data.feed);
              } catch {
                // Ignore if Pinia is not initialized in test context
              }
            }
            // Set channel BEFORE status so watchers on pairStatus have guaranteed access to pairedChannel
            pairedChannel.value = data.channel;
            pairStatus.value = 'PAIRED';
            setOwnChannelId(data.channel);
            stopPolling();
            logger.info(`[TvPairing] Screen paired! Connecting to channel: ${data.channel}`);
            await reconnectSyncChannel(data.channel);
          } else if (data.status === 'EXPIRED') {
            pairStatus.value = 'EXPIRED';
            stopPolling();
          } else {
            pairStatus.value = data.status;
          }
        }
      } catch (err) {
        logger.warn('[TvPairing] Poll error:', err);
      }
    }, 1500);
  }

  function stopPolling(): void {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
  }

  /**
   * Director phone submits a 6-digit code to pair a TV screen.
   *
   * @param code - 6-digit numeric string from the TV screen
   * @param targetChannel - Optional channel ID (defaults to active tournament channel)
   * @param targetFeed - Optional explicit TV broadcast feed ('TOURNAMENT' | 'LEAGUE')
   * @returns True when the pairing claim succeeded
   */
  async function claimPairCode(
    code: string,
    targetChannel?: string,
    targetFeed?: 'TOURNAMENT' | 'LEAGUE',
  ): Promise<boolean> {
    const cleanCode = code.replace(/[-\s]/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      claimError.value = translate('display.pairInvalidCodeError');
      return false;
    }

    const channel = targetChannel || getActiveChannelId();
    let resolvedFeed = targetFeed || preferredFeed.value || undefined;
    if (!resolvedFeed) {
      try {
        const champsStore = useLeagueStore();
        if (champsStore.isOpen) {
          resolvedFeed = 'LEAGUE';
        }
      } catch {
        // Ignore if Pinia is not active
      }
    }

    const secret = getChannelSecret(channel);
    isClaiming.value = true;
    claimError.value = null;
    claimSuccess.value = false;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (secret) {
        headers.Authorization = `Bearer ${secret}`;
      }
      const res = await fetch('/api/sync/pair-claim', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code: cleanCode,
          channel,
          ...(resolvedFeed ? { feed: resolvedFeed } : {}),
        }),
      });

      if (res.ok) {
        claimSuccess.value = true;
        inputCode.value = '';
        // Broadcast current tournament/league state immediately so paired screen receives it without delay
        broadcastStateUpdate().catch(() => {});
        setTimeout(() => {
          isPairModalOpen.value = false;
          claimSuccess.value = false;
        }, 1500);
        return true;
      } else {
        const errData = (await res.json()) as { error?: string };
        claimError.value = errData.error || translate('display.pairCodeNotFoundError');
        return false;
      }
    } catch {
      claimError.value = translate('display.pairNetworkError');
      return false;
    } finally {
      isClaiming.value = false;
    }
  }

  function openPairModal(feed?: 'TOURNAMENT' | 'LEAGUE'): void {
    claimError.value = null;
    claimSuccess.value = false;
    inputCode.value = '';
    preferredFeed.value = feed ?? null;
    isPairModalOpen.value = true;
  }

  function closePairModal(): void {
    isPairModalOpen.value = false;
    claimError.value = null;
    preferredFeed.value = null;
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      stopPolling();
    });
  }

  return {
    // TV State
    pairingCode,
    formattedCode,
    expiresAt,
    isRequestingCode,
    pairedChannel,
    pairedFeed,
    pairStatus,
    requestPairCode,
    stopPolling,

    // Director State
    inputCode,
    isClaiming,
    claimError,
    claimSuccess,
    claimPairCode,
    isPairModalOpen,
    openPairModal,
    closePairModal,
  };
}
