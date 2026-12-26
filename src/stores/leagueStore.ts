/**
 * @file leagueStore.ts
 * @description Agnostic League Coordinator Store.
 *
 * Bridges any registered `LeagueRuleKit` (`src/leagues/`) with the live match
 * scoresheet, multi-table fixture router, season stats, and sync pipeline.
 * Core components import `useLeagueStore` instead of coupling directly to
 * `src/packages/champs-league`.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { defineStore } from 'pinia';
import { ref, computed, toRef } from 'vue';
import {
  getLeagueKit,
  hasLeagueKit,
  getDefaultLeagueKit,
  getLocalizedLeagueKit,
  type LeagueRuleKit,
  type GenericLeagueConfig,
} from '../leagues';
import { useChampsLeagueStore } from '../packages/champs-league/stores/champsLeagueStore';
import { useChampsDuesStore } from '../packages/champs-league/stores/champsDuesStore';
import { setLeagueChannelId } from '../services/syncChannel';

const ACTIVE_KIT_STORAGE_KEY = 'tablerun_active_league_kit_id';
const ACTIVE_CONFIG_STORAGE_KEY = 'tablerun_active_league_config';

function readStoredKitId(): string {
  try {
    const raw = localStorage.getItem(ACTIVE_KIT_STORAGE_KEY);
    if (raw && hasLeagueKit(raw)) return raw;
  } catch {
    // Ignore storage errors in SSR/restricted contexts
  }
  return getDefaultLeagueKit().id;
}

function readStoredConfig(): GenericLeagueConfig | null {
  try {
    const raw = localStorage.getItem(ACTIVE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GenericLeagueConfig;
    if (parsed && typeof parsed.kitId === 'string' && typeof parsed.leagueName === 'string') {
      return parsed;
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

/**
 * Agnostic Pinia store coordinating the active league rule kit, setup wizard,
 * and live league scoresheet/fixture state.
 */
export const useLeagueStore = defineStore('league', () => {
  const champsStore = useChampsLeagueStore();
  const duesStore = useChampsDuesStore();

  const activeKitId = ref<string>(readStoredKitId());
  const activeLeagueConfig = ref<GenericLeagueConfig | null>(readStoredConfig());
  const isSetupModalOpen = ref<boolean>(false);

  /** Currently active LeagueRuleKit metadata & rules (localized reactively). */
  const activeKit = computed<LeagueRuleKit>(() => getLocalizedLeagueKit(getLeagueKit(activeKitId.value)));

  /** Display name for the active league (custom config name or kit name). */
  const activeLeagueName = computed<string>(
    () => activeLeagueConfig.value?.leagueName || activeKit.value.name,
  );

  /**
   * Switches the active league rule kit by ID.
   * @param kitId Registered kit ID (e.g. `'bca-8ball-standard'`).
   * @returns `true` if the kit exists and was activated.
   */
  function setLeagueKit(kitId: string): boolean {
    if (!hasLeagueKit(kitId)) return false;
    activeKitId.value = kitId;
    try {
      localStorage.setItem(ACTIVE_KIT_STORAGE_KEY, kitId);
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  /**
   * Applies a full zero-friction league configuration from the New League Wizard.
   * Sets the active kit, persists config, updates table count, and binds the sync channel.
   */
  function configureLeague(config: GenericLeagueConfig): void {
    if (hasLeagueKit(config.kitId)) {
      activeKitId.value = config.kitId;
      try {
        localStorage.setItem(ACTIVE_KIT_STORAGE_KEY, config.kitId);
      } catch {
        // Ignore storage errors
      }
    }
    activeLeagueConfig.value = config;
    try {
      localStorage.setItem(ACTIVE_CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
    if (typeof config.tableCount === 'number' && config.tableCount > 0) {
      champsStore.setVenueTableCount(config.tableCount);
    }
    if (config.channelId) {
      setLeagueChannelId(config.channelId);
    }
  }

  /**
   * Resets custom league configuration back to the default kit.
   */
  function resetLeagueConfig(): void {
    activeLeagueConfig.value = null;
    activeKitId.value = getDefaultLeagueKit().id;
    try {
      localStorage.removeItem(ACTIVE_CONFIG_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_KIT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function openSetupModal(): void {
    isSetupModalOpen.value = true;
  }

  function closeSetupModal(): void {
    isSetupModalOpen.value = false;
  }

  // ==========================================
  // Bridged Runtime State & Actions (via champsLeagueStore)
  // ==========================================
  const isOpen = toRef(champsStore, 'isOpen');
  const viewMode = toRef(champsStore, 'viewMode');
  const activeViewTab = toRef(champsStore, 'activeViewTab');
  const venueTableCount = toRef(champsStore, 'venueTableCount');
  const activeSheet = toRef(champsStore, 'activeSheet');
  const liveSheets = toRef(champsStore, 'liveSheets');
  const seasonStats = toRef(champsStore, 'seasonStats');
  const activeRackSelection = toRef(champsStore, 'activeRackSelection');
  const currentMatchup = computed(() => champsStore.currentMatchup);

  return {
    // Agnostic kit & config state
    activeKitId,
    activeKit,
    activeLeagueConfig,
    activeLeagueName,
    isSetupModalOpen,
    setLeagueKit,
    configureLeague,
    resetLeagueConfig,
    openSetupModal,
    closeSetupModal,

    // Bridged runtime state
    isOpen,
    viewMode,
    activeViewTab,
    venueTableCount,
    activeSheet,
    liveSheets,
    seasonStats,
    activeRackSelection,
    currentMatchup,

    // Bridged runtime actions
    openModal: champsStore.openModal,
    closeModal: champsStore.closeModal,
    setViewMode: champsStore.setViewMode,
    setActiveViewTab: champsStore.setActiveViewTab,
    setVenueTableCount: champsStore.setVenueTableCount,
    addLeagueTable: champsStore.addLeagueTable,
    removeLeagueTable: champsStore.removeLeagueTable,
    setSheetTableNumber: champsStore.setSheetTableNumber,
    reassignFixtureTable: champsStore.reassignFixtureTable,
    startNewScoresheet: champsStore.startNewScoresheet,
    switchActiveFixture: champsStore.switchActiveFixture,
    syncRemoteSheet: champsStore.syncRemoteSheet,
    loadDemoSheet: champsStore.loadDemoSheet,
    resetSheet: champsStore.resetSheet,
    updateRackScore: champsStore.updateRackScore,
    toggleBadge: champsStore.toggleBadge,
    signSheet: champsStore.signSheet,
    clearSignatures: champsStore.clearSignatures,
    submitOfficialMatch: champsStore.submitOfficialMatch,
    duesStore,
    $subscribe: champsStore.$subscribe.bind(champsStore),
  };
});
