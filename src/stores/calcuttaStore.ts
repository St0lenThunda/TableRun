/**
 * @file calcuttaStore.ts
 * @description Pinia state management store for the TableRun Calcutta Auction Ledger.
 * Governs auction lots, live bidding blocks, player buy-backs (50% rule),
 * and Calcutta payout tracking against bracket finishing positions.
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  CalcuttaLot,
  CalcuttaConfig,
  CalcuttaSummary,
  CalcuttaLotStatus,
} from '../types/calcutta';
import { calculateCalcuttaPurse } from '../engine/calcutta/calcuttaCalculator';
import { useBracketStore } from './bracketStore';
import { usePayoutStore } from './payoutStore';
import { useOwnerStore } from './ownerStore';
import { logger } from '../utils/logger';
import { t as translate } from '../i18n';

const STORAGE_KEY = 'tablerun_calcutta_state';

const DEFAULT_CONFIG: CalcuttaConfig = {
  houseCutPercentage: 0,
  roundToBill: 5,
  scheduleType: 'AUTO',
};

export const useCalcuttaStore = defineStore('calcutta', () => {
  const bracketStore = useBracketStore();
  const payoutStore = usePayoutStore();

  // ==========================================
  // STATE (SSOT)
  // ==========================================

  /** Financial configuration settings for the Calcutta auction */
  const config = ref<CalcuttaConfig>({ ...DEFAULT_CONFIG });

  /** Array of competitor auction lots */
  const lots = ref<CalcuttaLot[]>([]);

  /** Index of the lot currently on the auction block */
  const activeLotIndex = ref<number>(0);

  /** Interactive sandbox demo mode (allows trying Calcutta without purchasing the addon) */
  const isDemoMode = ref<boolean>(false);

  const isEntitled = computed<boolean>(() => useOwnerStore().isCalcuttaEntitled);
  const canOperate = computed<boolean>(() => isEntitled.value || isDemoMode.value);

  /** Calcutta dialog visibility */
  const isModalOpen = ref<boolean>(false);

  /** Active navigation tab */
  const activeTab = ref<'AUCTION' | 'ROSTER' | 'PAYOUTS'>('AUCTION');

  /** List of placement ranks whose Calcutta prize has been paid out */
  const disbursedTierPlaces = ref<number[]>([]);

  // ==========================================
  // COMPUTED PROPERTIES
  // ==========================================

  /**
   * The competitor lot currently on the auction block.
   */
  const activeLot = computed<CalcuttaLot | null>(() => {
    if (lots.value.length === 0) return null;
    const safeIdx = Math.max(0, Math.min(lots.value.length - 1, activeLotIndex.value));
    return lots.value[safeIdx] || null;
  });

  /**
   * Complete summary of the Calcutta purse, deductions, and tiered bidder/player payouts.
   */
  const summary = computed<CalcuttaSummary>(() => {
    const placements = payoutStore.verifiedPlacements;
    const rawSummary = calculateCalcuttaPurse(lots.value, config.value, placements);

    // Annotate disbursement flags
    const liveTiers = rawSummary.tiers.map((tier) => ({
      ...tier,
      isDisbursed: disbursedTierPlaces.value.includes(tier.place),
    }));

    return {
      ...rawSummary,
      tiers: liveTiers,
    };
  });

  // ==========================================
  // ACTIONS / METHODS
  // ==========================================

  /**
   * Synchronizes auction lots from the active tournament player roster.
   * Preserves existing bids if the lot already existed.
   */
  function syncFromRoster(): void {
    const players = bracketStore.players;
    if (players.length === 0) return;

    const existingMap = new Map(lots.value.map((l) => [l.playerId, l]));

    lots.value = players.map((p, idx) => {
      const existing = existingMap.get(p.id);
      if (existing) {
        return {
          ...existing,
          playerName: p.name,
          rating: p.fargoRate ?? null,
          seed: p.seed ?? idx + 1,
        };
      }

      return {
        playerId: p.id,
        playerName: p.name,
        rating: p.fargoRate ?? null,
        seed: p.seed ?? idx + 1,
        highestBid: 0,
        highestBidderName: '',
        playerEquity: 0,
        status: 'UPCOMING' as CalcuttaLotStatus,
      };
    });

    saveToStorage();
    logger.info(`[CalcuttaStore] Synchronized ${lots.value.length} lots from tournament roster.`);
  }

  /**
   * Records a winning bid on the active lot and advances to the next competitor.
   *
   * @param bid - Final bid amount in dollars
   * @param bidderName - Name or paddle number of the winning bidder
   * @param playerTook50 - Whether the player exercised their 50% buy-back option
   */
  function recordWinningBid(bid: number, bidderName: string, playerTook50: boolean): void {
    if (!activeLot.value) return;

    const currentLot = activeLot.value;
    currentLot.highestBid = Math.max(0, bid);
    currentLot.highestBidderName = bidderName.trim() || translate('calcutta.auctioneer.anonymousBidder');
    currentLot.playerEquity = playerTook50 ? 0.5 : 0;
    currentLot.status = 'SOLD';

    logger.info(`[CalcuttaStore] Lot SOLD: ${currentLot.playerName} for $${bid} to ${bidderName}.`);

    // Advance to next upcoming lot if available
    nextLot();
    saveToStorage();
  }

  /**
   * Marks the active lot as PASSED (no bids) and advances to the next lot.
   */
  function passActiveLot(): void {
    if (!activeLot.value) return;

    activeLot.value.status = 'PASSED';
    nextLot();
    saveToStorage();
  }

  /**
   * Navigates to the next lot in sequence.
   */
  function nextLot(): void {
    if (activeLotIndex.value < lots.value.length - 1) {
      activeLotIndex.value += 1;
    }
  }

  /**
   * Navigates to the previous lot in sequence.
   */
  function previousLot(): void {
    if (activeLotIndex.value > 0) {
      activeLotIndex.value -= 1;
    }
  }

  /**
   * Directly jumps to a specific lot by player ID.
   *
   * @param playerId - Target player ID
   */
  function selectLot(playerId: string): void {
    const idx = lots.value.findIndex((l) => l.playerId === playerId);
    if (idx >= 0) {
      activeLotIndex.value = idx;
    }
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
    saveToStorage();
  }

  /**
   * Updates partial or full financial configuration settings.
   *
   * @param updates - Partial configuration properties
   */
  function updateConfig(updates: Partial<CalcuttaConfig>): void {
    config.value = {
      ...config.value,
      ...updates,
    };
    saveToStorage();
  }

  /**
   * Opens the Calcutta modal dialog.
   *
   * @param tab - Target tab
   */
  function openModal(tab: 'AUCTION' | 'ROSTER' | 'PAYOUTS' = 'AUCTION'): void {
    if (lots.value.length === 0) {
      syncFromRoster();
    }
    activeTab.value = tab;
    isModalOpen.value = true;
  }

  /**
   * Closes the Calcutta modal dialog.
   */
  function closeModal(): void {
    isModalOpen.value = false;
  }

  /**
   * Saves state to localStorage.
   */
  function saveToStorage(): void {
    if (isDemoMode.value) return;
    try {
      const payload = {
        config: config.value,
        lots: lots.value,
        disbursedTierPlaces: disbursedTierPlaces.value,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      logger.warn('[CalcuttaStore] Failed to save state to localStorage:', e);
    }
  }

  /**
   * Loads persisted state from localStorage.
   */
  function loadFromStorage(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.config) config.value = { ...DEFAULT_CONFIG, ...parsed.config };
        if (parsed.lots) lots.value = parsed.lots;
        if (parsed.disbursedTierPlaces) disbursedTierPlaces.value = parsed.disbursedTierPlaces;
      }
    } catch (e) {
      logger.warn('[CalcuttaStore] Failed to load state from localStorage:', e);
    }
  }

  /**
   * Toggles interactive sandbox Demo Mode for the Calcutta Auction addon.
   * Entering demo mode seeds sample auction lots without overwriting real persisted data.
   */
  function toggleDemoMode(forced?: boolean): void {
    const next = typeof forced === 'boolean' ? forced : !isDemoMode.value;
    isDemoMode.value = next;
    if (next) {
      lots.value = [
        { playerId: 'demo-1', playerName: 'Shane Van Boening', rating: 785, seed: 1, highestBid: 180, highestBidderName: 'Mike D.', playerEquity: 0.5, status: 'SOLD' },
        { playerId: 'demo-2', playerName: 'Joshua Filler', rating: 770, seed: 2, highestBid: 150, highestBidderName: 'Sarah K.', playerEquity: 0, status: 'SOLD' },
        { playerId: 'demo-3', playerName: 'Fedor Gorst', rating: 765, seed: 3, highestBid: 140, highestBidderName: 'Self-Bought', playerEquity: 1, status: 'SOLD' },
        { playerId: 'demo-4', playerName: 'Jayson Shaw', rating: 750, seed: 4, highestBid: 0, highestBidderName: '', playerEquity: 0, status: 'UPCOMING' },
        { playerId: 'demo-5', playerName: 'Tyler Styer', rating: 710, seed: 5, highestBid: 0, highestBidderName: '', playerEquity: 0, status: 'UPCOMING' },
        { playerId: 'demo-6', playerName: 'Skyler Woodward', rating: 725, seed: 6, highestBid: 0, highestBidderName: '', playerEquity: 0, status: 'UPCOMING' },
      ];
      activeLotIndex.value = 3;
    } else {
      lots.value = [];
      activeLotIndex.value = 0;
      disbursedTierPlaces.value = [];
      loadFromStorage();
    }
  }

  // Load configuration on initialization
  loadFromStorage();

  return {
    // State
    config,
    lots,
    activeLotIndex,
    isModalOpen,
    activeTab,
    disbursedTierPlaces,
    isDemoMode,
    // Computeds
    activeLot,
    summary,
    isEntitled,
    canOperate,
    // Actions
    syncFromRoster,
    recordWinningBid,
    passActiveLot,
    nextLot,
    previousLot,
    selectLot,
    toggleDisbursed,
    updateConfig,
    openModal,
    closeModal,
    toggleDemoMode,
    saveToStorage,
    loadFromStorage,
  };
});
