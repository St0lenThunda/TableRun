/**
 * @file payoutStore.ts
 * @description Pinia state management store for the TableRun Financial & Payout Ledger.
 * Bridges bracket progression, tournament player rosters, and financial purse computations
 * to provide real-time payout distributions, cash disbursement tracking, and late-night chop agreements.
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { getWinnersBracketStandings, getSurvivingChopPlayers } from '../engine/bracket';
import type {
  PayoutConfig,
  PayoutSummary,
  PayoutTier,
  ChopAgreement,
  ChopType,
} from '../types/payout';
import {
  calculatePayoutPurse,
  calculateChop,
  extractPlacementsFromMatches,
  assignProvisionalTierPlayers,
} from '../engine/payout/payoutCalculator';
import { useBracketStore } from './bracketStore';
import { logger } from '../utils/logger';

/** Storage key for persisting financial configurations across browser reloads */
const STORAGE_KEY = 'tablerun_payout_config';

/** Default baseline configuration for typical weekly bar/club tournaments */
const DEFAULT_CONFIG: PayoutConfig = {
  entryFee: 20,
  addedMoney: 0,
  venueGreenFeePerPlayer: 0,
  adminFeePercentage: 0,
  roundToBill: 5,
  scheduleType: 'AUTO',
};

export const usePayoutStore = defineStore('payout', () => {
  const bracketStore = useBracketStore();

  // ==========================================
  // STATE (SSOT)
  // ==========================================

  /** Financial payout configuration settings */
  const config = ref<PayoutConfig>({ ...DEFAULT_CONFIG });

  /** Modal visibility state */
  const isModalOpen = ref<boolean>(false);

  /** Active navigation tab in the payout ledger dialog */
  const activeTab = ref<'SETUP' | 'LEDGER' | 'CHOP'>('LEDGER');

  /** List of placement ranks whose prize money has been physically handed to the player */
  const disbursedTierPlaces = ref<number[]>([]);

  /** Active prize pool chop agreement, if negotiated */
  const chopAgreement = ref<ChopAgreement | null>(null);

  /** Player IDs marked paid under an active chop agreement */
  const chopPaidPlayerIds = ref<string[]>([]);

  /** Current surviving Winners bracket players and their position */
  const winnersBracketStandings = computed(() =>
    getWinnersBracketStandings(bracketStore.matches, bracketStore.players),
  );

  // ==========================================
  // COMPUTED PROPERTIES
  // ==========================================

  /**
   * Verified placements extracted directly from the tournament bracket DAG matches.
   * Maps rank (e.g. 1, 2, 3, 5) to the player(s) who finished in that position.
   */
  const verifiedPlacements = computed<Record<number, { id: string; name: string }[]>>(() => {
    const format = bracketStore.activeTournament?.format || 'DOUBLE_ELIMINATION';
    return extractPlacementsFromMatches(bracketStore.matches, format);
  });

  /**
   * Complete financial purse summary with live tournament player counts,
   * computed prize tiers, attached placement winners, and cash disbursement flags.
   */
  const summary = computed<PayoutSummary>(() => {
    const count = bracketStore.players.length;
    const rawSummary = calculatePayoutPurse(count, config.value);
    const format = bracketStore.activeTournament?.format || 'DOUBLE_ELIMINATION';

    const tiersWithPlayers = assignProvisionalTierPlayers(
      rawSummary.tiers,
      bracketStore.matches,
      bracketStore.players,
      format,
      verifiedPlacements.value,
    );

    // Merge disbursement status into populated tiers
    const liveTiers: PayoutTier[] = tiersWithPlayers.map((tier) => ({
      ...tier,
      isDisbursed: disbursedTierPlaces.value.includes(tier.place),
    }));

    return {
      ...rawSummary,
      tiers: liveTiers,
      chopAgreement: chopAgreement.value,
    };
  });

  /**
   * Surviving players eligible for a chop calculation.
   * Checks finalists in Double or Single elimination.
   */
  const chopEligiblePlayers = computed(() => {
    const format = bracketStore.activeTournament?.format || 'DOUBLE_ELIMINATION';
    const matches = bracketStore.matches;

    if (format === 'DOUBLE_ELIMINATION') {
      const gf1 = matches.find((m) => m.code === 'GF-1');
      if (gf1 && gf1.player1.player && gf1.player2.player) {
        return [
          {
            playerId: gf1.player1.player.id,
            playerName: gf1.player1.player.name,
            bracketLife: 'WINNERS_CHAMP' as const,
          },
          {
            playerId: gf1.player2.player.id,
            playerName: gf1.player2.player.name,
            bracketLife: 'LOSERS_CHAMP' as const,
          },
        ];
      }
    } else {
      // Single elimination final match
      const finalMatch = matches.find((m) => !m.nextMatchId);
      if (finalMatch && finalMatch.player1.player && finalMatch.player2.player) {
        return [
          {
            playerId: finalMatch.player1.player.id,
            playerName: finalMatch.player1.player.name,
            bracketLife: 'ALIVE' as const,
          },
          {
            playerId: finalMatch.player2.player.id,
            playerName: finalMatch.player2.player.name,
            bracketLife: 'ALIVE' as const,
          },
        ];
      }
    }

    // Fall back to surviving (non-eliminated) players when finals haven't formed yet
    return getSurvivingChopPlayers(bracketStore.matches, bracketStore.players, format);
  });

  // ==========================================
  // ACTIONS / METHODS
  // ==========================================

  /**
   * Updates partial or full financial configuration settings.
   *
   * @param updates - Partial configuration properties
   */
  function updateConfig(updates: Partial<PayoutConfig>): void {
    config.value = {
      ...config.value,
      ...updates,
    };
    saveToStorage();
    logger.info('[PayoutStore] Financial config updated:', config.value);
  }

  /**
   * Toggles the cash disbursement status for a specific finishing rank.
   *
   * @param place - Finishing rank (e.g. 1 for 1st place)
   */
  function toggleDisbursed(place: number): void {
    const idx = disbursedTierPlaces.value.indexOf(place);
    if (idx >= 0) {
      disbursedTierPlaces.value.splice(idx, 1);
    } else {
      disbursedTierPlaces.value.push(place);
    }
  }

  /**
   * Computes and records an agreed tournament prize chop.
   *
   * @param chopType - EQUAL or POSITION_WEIGHTED
   */
  function executeChop(chopType: ChopType): void {
    const eligible = chopEligiblePlayers.value;
    if (eligible.length === 0) return;

    // Remaining pot is either the net prize purse or the undisbursed portion
    const remainingPot = summary.value.netPrizePurse;
    const agreement = calculateChop(remainingPot, eligible, chopType, config.value.roundToBill);
    chopAgreement.value = agreement;
    chopPaidPlayerIds.value = [];
    logger.info('[PayoutStore] Chop agreement finalized:', agreement);
  }

  /**
   * Toggles payment disbursement for a player in an active chop split.
   * When all split players are marked paid, marks the tournament COMPLETED.
   */
  async function toggleChopPlayerPaid(playerId: string): Promise<void> {
    if (!chopAgreement.value?.isActive) return;
    const idx = chopPaidPlayerIds.value.indexOf(playerId);
    if (idx >= 0) {
      chopPaidPlayerIds.value.splice(idx, 1);
    } else {
      chopPaidPlayerIds.value.push(playerId);
    }

    const allPaid =
      chopAgreement.value.players.length > 0 &&
      chopAgreement.value.players.every((p) => chopPaidPlayerIds.value.includes(p.playerId));
    if (allPaid) {
      await bracketStore.completeTournamentFromSplit();
    }
  }

  /**
   * Clears the current chop agreement, reverting to original bracket payouts.
   */
  function clearChop(): void {
    chopAgreement.value = null;
    chopPaidPlayerIds.value = [];
    logger.info('[PayoutStore] Chop agreement cleared.');
  }

  /**
   * Applies a remote chop agreement snapshot received via syncService.
   *
   * @param agreement - Synced chop agreement or null
   */
  function applyRemoteChopAgreement(agreement: ChopAgreement | null | undefined): void {
    if (agreement === undefined) return;
    chopAgreement.value = agreement;
  }

  /**
   * Opens the payout modal dialog.
   *
   * @param tab - Optional specific tab to focus on open
   */
  function openModal(tab: 'SETUP' | 'LEDGER' | 'CHOP' = 'LEDGER'): void {
    activeTab.value = tab;
    isModalOpen.value = true;
  }

  /**
   * Closes the payout modal dialog.
   */
  function closeModal(): void {
    isModalOpen.value = false;
  }

  /**
   * Saves the current config to localStorage.
   */
  function saveToStorage(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config.value));
    } catch (e) {
      logger.warn('[PayoutStore] Failed to save config to localStorage:', e);
    }
  }

  /**
   * Loads persisted config from localStorage.
   */
  function loadFromStorage(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        config.value = { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
        logger.info('[PayoutStore] Loaded config from localStorage:', config.value);
      }
    } catch (e) {
      logger.warn('[PayoutStore] Failed to parse saved config from localStorage:', e);
    }
  }

  // Load configuration on initialization
  loadFromStorage();

  return {
    // State
    config,
    isModalOpen,
    activeTab,
    disbursedTierPlaces,
    chopAgreement,
    chopPaidPlayerIds,
    // Computeds
    summary,
    verifiedPlacements,
    chopEligiblePlayers,
    winnersBracketStandings,
    // Actions
    updateConfig,
    toggleDisbursed,
    toggleChopPlayerPaid,
    executeChop,
    clearChop,
    applyRemoteChopAgreement,
    openModal,
    closeModal,
    loadFromStorage,
    saveToStorage,
  };
});
