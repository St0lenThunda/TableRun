/**
 * @file sponsorStore.ts
 * @description Pinia state management store for venue sponsorships, advertising assets,
 * and master demonstration features in TableRun.
 *
 * Adheres to the Anti-Programmatic Doctrine:
 * 1. 100% offline persistence via localStorage and Base64 asset storage.
 * 2. Unidirectional reactive state feeding Bar TV Kiosk and Mobile Player Portal.
 * 3. Centralized master Demo Mode toggle to showcase realistic tournament sponsorships.
 */

import { defineStore } from 'pinia';
import { randomUuid } from '../utils/randomId';
import { ref, computed } from 'vue';
import type { VenueSponsor, SponsorZone } from '../types/sponsor';

const STORAGE_KEY_SPONSORS = 'tablerun_venue_sponsors';
const STORAGE_KEY_DEMO_MODE = 'tablerun_demo_mode_active';

/**
 * High-converting, realistic demo sponsors tailored for pool halls and sports bars.
 */
export const PRESET_DEMO_SPONSORS: Omit<VenueSponsor, 'id' | 'createdAt'>[] = [
  {
    businessName: "Fast Freddy's Cue Repair",
    tagline: 'On-Site Shaft Cleaning & Tip Retipping Tonight! Text for fast service.',
    category: 'CUE_REPAIR',
    contactInfo: '(555) 234-5678',
    promoCode: 'TIP10',
    targetUrl: 'https://fastfreddycues.demo',
    presetIcon: 'Wrench',
    zone: 'ALL',
    durationSeconds: 12,
    addedMoneyContribution: 50,
    isActive: true,
  },
  {
    businessName: "Tony's Brick Oven Pizza",
    tagline: 'Late-Night Pizza & Wings delivered straight to your tournament table.',
    category: 'FOOD_DRINK',
    contactInfo: '(555) 876-5432',
    promoCode: 'RUN15',
    targetUrl: 'https://tonyspizza.demo',
    presetIcon: 'Pizza',
    zone: 'PLAYER_PORTAL',
    durationSeconds: 14,
    addedMoneyContribution: 0,
    isActive: true,
  },
  {
    businessName: 'Predator & McDermott Cues',
    tagline: "Official Cue Gear Partner — $150 added to tonight's tournament purse!",
    category: 'CUSTOM_CUES',
    contactInfo: '(800) 555-CUES',
    promoCode: 'CHAMPION',
    targetUrl: 'https://predatorcues.demo',
    presetIcon: 'Trophy',
    zone: 'TV_HEADER',
    durationSeconds: 15,
    addedMoneyContribution: 150,
    isActive: true,
  },
  {
    businessName: 'Venue Taproom & Grill',
    tagline: 'Tournament Special: $5 Draft Pitchers & 20% off App Platter with bracket pass.',
    category: 'VENUE_SPECIALS',
    contactInfo: 'Ask Bartender',
    promoCode: 'TABLE5',
    presetIcon: 'Beer',
    zone: 'TV_TICKER',
    durationSeconds: 10,
    addedMoneyContribution: 0,
    isActive: true,
  },
  {
    businessName: 'Apex Auto & Tire Care',
    tagline: 'Proud Local League Sponsor — 10% off brake jobs for TableRun players.',
    category: 'TRADES_AUTO',
    contactInfo: '(555) 432-1098',
    promoCode: 'CUESPORTS',
    targetUrl: 'https://apexauto.demo',
    presetIcon: 'Car',
    zone: 'TV_GRID_CARD',
    durationSeconds: 12,
    addedMoneyContribution: 50,
    isActive: true,
  },
];

export const useSponsorStore = defineStore('sponsor', () => {
  const sponsors = ref<VenueSponsor[]>([]);
  const isDemoMode = ref<boolean>(false);
  const isManagerOpen = ref<boolean>(false);
  const activeManagerTab = ref<'inventory' | 'create'>('inventory');
  const editingSponsorId = ref<string | null>(null);

  // Rotation indices for display surfaces
  const headerRotationIndex = ref<number>(0);
  const tickerRotationIndex = ref<number>(0);
  const gridRotationIndex = ref<number>(0);
  const portalRotationIndex = ref<number>(0);

  /**
   * Initializes store state from localStorage.
   */
  function init(): void {
    if (typeof window === 'undefined') return;

    try {
      const storedDemo = localStorage.getItem(STORAGE_KEY_DEMO_MODE);
      if (storedDemo !== null) {
        isDemoMode.value = storedDemo === 'true';
      }

      const storedSponsors = localStorage.getItem(STORAGE_KEY_SPONSORS);
      if (storedSponsors) {
        sponsors.value = JSON.parse(storedSponsors);
      } else if (isDemoMode.value) {
        loadDemoSponsors();
      }
    } catch {
      // Fallback silently if storage unavailable
    }
  }

  /**
   * Saves active sponsors list to localStorage.
   */
  function saveToStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY_SPONSORS, JSON.stringify(sponsors.value));
      localStorage.setItem(STORAGE_KEY_DEMO_MODE, isDemoMode.value ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Master Demo Mode Toggle.
   * Toggles demonstration mode across all surfaces (TV, Player Portal, Modals).
   * Automatically populates demo sponsors if none exist.
   *
   * @param forceState - Optional explicit boolean state.
   */
  function toggleDemoMode(forceState?: boolean): void {
    if (typeof forceState === 'boolean') {
      isDemoMode.value = forceState;
    } else {
      isDemoMode.value = !isDemoMode.value;
    }

    if (isDemoMode.value && sponsors.value.length === 0) {
      loadDemoSponsors();
    }

    saveToStorage();
  }

  // Active Filtered Computed Lists
  const activeSponsors = computed<VenueSponsor[]>(() => {
    return sponsors.value.filter((s) => s.isActive);
  });

  const headerSponsors = computed<VenueSponsor[]>(() => {
    return activeSponsors.value.filter((s) => s.zone === 'ALL' || s.zone === 'TV_HEADER');
  });

  const gridCardSponsors = computed<VenueSponsor[]>(() => {
    return activeSponsors.value.filter((s) => s.zone === 'ALL' || s.zone === 'TV_GRID_CARD');
  });

  const tickerSponsors = computed<VenueSponsor[]>(() => {
    return activeSponsors.value.filter((s) => s.zone === 'ALL' || s.zone === 'TV_TICKER');
  });

  const playerPortalSponsors = computed<VenueSponsor[]>(() => {
    return activeSponsors.value.filter((s) => s.zone === 'ALL' || s.zone === 'PLAYER_PORTAL');
  });

  // Active Rotating Sponsor Targets
  const activeHeaderSponsor = computed<VenueSponsor | null>(() => {
    if (headerSponsors.value.length === 0) return null;
    const idx = headerRotationIndex.value % headerSponsors.value.length;
    return headerSponsors.value[idx];
  });

  const activeTickerSponsor = computed<VenueSponsor | null>(() => {
    if (tickerSponsors.value.length === 0) return null;
    const idx = tickerRotationIndex.value % tickerSponsors.value.length;
    return tickerSponsors.value[idx];
  });

  const activeGridSponsor = computed<VenueSponsor | null>(() => {
    if (gridCardSponsors.value.length === 0) return null;
    const idx = gridRotationIndex.value % gridCardSponsors.value.length;
    return gridCardSponsors.value[idx];
  });

  const activePlayerPortalSponsor = computed<VenueSponsor | null>(() => {
    if (playerPortalSponsors.value.length === 0) return null;
    const idx = portalRotationIndex.value % playerPortalSponsors.value.length;
    return playerPortalSponsors.value[idx];
  });

  /**
   * Advances the rotation of a specific zone.
   */
  function rotateNext(zone: SponsorZone): void {
    if (zone === 'TV_HEADER') {
      headerRotationIndex.value++;
    } else if (zone === 'TV_TICKER') {
      tickerRotationIndex.value++;
    } else if (zone === 'TV_GRID_CARD') {
      gridRotationIndex.value++;
    } else if (zone === 'PLAYER_PORTAL') {
      portalRotationIndex.value++;
    }
  }

  /**
   * Opens the Sponsor and Ad Asset Manager modal.
   */
  function openManager(tab: 'inventory' | 'create' = 'inventory'): void {
    activeManagerTab.value = tab;
    editingSponsorId.value = null;
    isManagerOpen.value = true;
  }

  /**
   * Closes the Sponsor and Ad Asset Manager modal.
   */
  function closeManager(): void {
    isManagerOpen.value = false;
    editingSponsorId.value = null;
  }

  /**
   * Adds a new sponsor asset.
   */
  function addSponsor(data: Omit<VenueSponsor, 'id' | 'createdAt'>): VenueSponsor {
    const newSponsor: VenueSponsor = {
      ...data,
      id: `sp_${randomUuid()}`,
      createdAt: Date.now(),
    };
    sponsors.value.unshift(newSponsor);
    saveToStorage();
    return newSponsor;
  }

  /**
   * Updates an existing sponsor.
   */
  function updateSponsor(id: string, updates: Partial<VenueSponsor>): void {
    const index = sponsors.value.findIndex((s) => s.id === id);
    if (index !== -1) {
      sponsors.value[index] = { ...sponsors.value[index], ...updates };
      saveToStorage();
    }
  }

  /**
   * Deletes a sponsor by ID.
   */
  function deleteSponsor(id: string): void {
    sponsors.value = sponsors.value.filter((s) => s.id !== id);
    saveToStorage();
  }

  /**
   * Toggles a sponsor's active status.
   */
  function toggleSponsorActive(id: string): void {
    const target = sponsors.value.find((s) => s.id === id);
    if (target) {
      target.isActive = !target.isActive;
      saveToStorage();
    }
  }

  /**
   * Populates the store with realistic cue-sports demo sponsors.
   */
  function loadDemoSponsors(): void {
    const timestamp = Date.now();
    sponsors.value = PRESET_DEMO_SPONSORS.map((preset, index) => ({
      ...preset,
      id: `demo_${timestamp}_${index}`,
      createdAt: timestamp - index * 1000,
    }));
    saveToStorage();
  }

  /**
   * Clears all sponsors from memory and storage.
   */
  function clearAllSponsors(): void {
    sponsors.value = [];
    saveToStorage();
  }

  // Initialize on load
  init();

  return {
    sponsors,
    isDemoMode,
    isManagerOpen,
    activeManagerTab,
    editingSponsorId,
    activeSponsors,
    headerSponsors,
    gridCardSponsors,
    tickerSponsors,
    playerPortalSponsors,
    activeHeaderSponsor,
    activeTickerSponsor,
    activeGridSponsor,
    activePlayerPortalSponsor,
    init,
    toggleDemoMode,
    openManager,
    closeManager,
    addSponsor,
    updateSponsor,
    deleteSponsor,
    toggleSponsorActive,
    loadDemoSponsors,
    clearAllSponsors,
    rotateNext,
  };
});
