/**
 * @file displayStore.ts
 * @description Pinia state management store for Bar TV Signage and Mobile Player Portal views.
 * Coordinates display mode switching, browser fullscreen API integration, and URL hash routing (#display, #player).
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import {
  DEVICE_LOCALE_STORAGE_KEY,
  TV_DISPLAY_LOCALE_STORAGE_KEY,
  normalizeLocale,
  readUrlLangParam,
  resolveDeviceLocale,
  resolveEffectiveLocale,
  syncI18nLocale,
  type SupportedLocale,
} from '../i18n'

export type MobileDirectorViewMode = 'FLOOR' | 'BRACKET';
export type TvOverscanMode = 'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE';
export type TvDisplayFeed = 'TOURNAMENT' | 'LEAGUE' | 'AUTO';
export type TvTableLayout = 'PAGED_2' | 'GRID_ALL';

export const useDisplayStore = defineStore('display', () => {
  const isTvMode = ref<boolean>(false)
  const isPlayerMode = ref<boolean>(false)
  const isLandingMode = ref<boolean>(false)
  const isOwnerMode = ref<boolean>(false)
  const isFullscreen = ref<boolean>(false)
  const isMobileMenuOpen = ref<boolean>(false)
  const isDiagnosticsOpen = ref<boolean>(false)

  function readStoredTvDisplayLocale(): SupportedLocale | null {
    if (typeof localStorage === 'undefined') return null
    try {
      return normalizeLocale(localStorage.getItem(TV_DISPLAY_LOCALE_STORAGE_KEY))
    } catch {
      return null
    }
  }

  const deviceLocale = ref<SupportedLocale>(resolveDeviceLocale())
  const tvDisplayLocale = ref<SupportedLocale | null>(readStoredTvDisplayLocale())
  const syncedVenueDisplayLocale = ref<SupportedLocale | null>(null)
  const urlLangOverride = ref<SupportedLocale | null>(
    typeof window !== 'undefined' && window.location
      ? readUrlLangParam(window.location.search, window.location.hash)
      : null
  )

  /**
   * Active effective locale for the current route (`#display` uses Bar TV precedence;
   * all personal views use `deviceLocale`).
   */
  const effectiveLocale = computed<SupportedLocale>(() =>
    resolveEffectiveLocale({
      isTvMode: isTvMode.value,
      deviceLocale: deviceLocale.value,
      tvDisplayLocale: tvDisplayLocale.value,
      venueDisplayLocale: syncedVenueDisplayLocale.value,
      urlLang: urlLangOverride.value,
    })
  )

  watch(
    effectiveLocale,
    (next) => {
      syncI18nLocale(next)
    },
    { immediate: true, flush: 'sync' }
  )

  /**
   * Sets the personal device locale and persists it to `tablerun_device_locale`.
   *
   * @param locale - Target personal device locale (`'en'` or `'es'`)
   */
  function setDeviceLocale(locale: SupportedLocale): void {
    deviceLocale.value = locale
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(DEVICE_LOCALE_STORAGE_KEY, locale)
      } catch {
        // Ignore storage exceptions
      }
    }
    syncI18nLocale(effectiveLocale.value)
  }

  /**
   * Sets an explicit local Bar TV (`#display`) stick override in `tablerun_tv_display_locale`
   * without touching personal `tablerun_device_locale`.
   *
   * @param locale - Target TV display locale or `null` to clear the stick override
   */
  function setTvDisplayLocale(locale: SupportedLocale | null): void {
    tvDisplayLocale.value = locale
    if (typeof localStorage !== 'undefined') {
      try {
        if (locale) {
          localStorage.setItem(TV_DISPLAY_LOCALE_STORAGE_KEY, locale)
        } else {
          localStorage.removeItem(TV_DISPLAY_LOCALE_STORAGE_KEY)
        }
      } catch {
        // Ignore storage exceptions
      }
    }
    syncI18nLocale(effectiveLocale.value)
  }

  /**
   * Updates the synced venue default `#display` locale received from `VenueProfile`
   * or `syncService` without overwriting `tablerun_tv_display_locale` or `tablerun_device_locale`.
   *
   * @param locale - Venue display locale or `null` when unconfigured
   */
  function setSyncedVenueDisplayLocale(locale: SupportedLocale | null): void {
    syncedVenueDisplayLocale.value = locale
    syncI18nLocale(effectiveLocale.value)
  }

  // Reactive detection of mobile phone viewport (<768px)
  const isMobileViewport = ref<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )

  const STORAGE_KEY_DIRECTOR_MODE = 'tablerun_mobile_director_mode'
  // Mobile director default view: 'FLOOR' for fast room operations, 'BRACKET' for full tree canvas
  const mobileDirectorMode = ref<MobileDirectorViewMode>(
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEY_DIRECTOR_MODE) as MobileDirectorViewMode) || 'FLOOR'
      : 'FLOOR'
  )

  /**
   * Sets the active mobile director view mode and persists to localStorage.
   */
  function setMobileDirectorMode(mode: MobileDirectorViewMode): void {
    mobileDirectorMode.value = mode
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_DIRECTOR_MODE, mode)
      } catch {
        // Ignore storage exceptions
      }
    }
  }

  /**
   * Toggles between 'FLOOR' and 'BRACKET' modes on mobile viewports.
   */
  function toggleMobileDirectorMode(): void {
    setMobileDirectorMode(mobileDirectorMode.value === 'FLOOR' ? 'BRACKET' : 'FLOOR')
  }

  const STORAGE_KEY_TV_ADS = 'tablerun_tv_ads_visible'
  const STORAGE_KEY_TV_OVERSCAN = 'tablerun_tv_overscan_mode'
  const STORAGE_KEY_TV_FEED = 'tablerun_tv_display_feed'
  const STORAGE_KEY_TV_TABLE_LAYOUT = 'tablerun_tv_table_layout'

  // Persisted state for 3D commercial ads & league honors marquee on Bar TV (#display)
  const isTvAdsVisible = ref<boolean>(
    typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_KEY_TV_ADS) !== 'false'
      : true
  )

  // Persisted table layout mode for overhead Bar TV (#display): 'PAGED_2' (2-Up Jumbo) or 'GRID_ALL'
  const tvTableLayout = ref<TvTableLayout>(
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEY_TV_TABLE_LAYOUT) as TvTableLayout) || 'PAGED_2'
      : 'PAGED_2'
  )

  // Pause flag for 7-second carousel rotation (Spacebar toggle on TV remote)
  const isTvRotationPaused = ref<boolean>(false)

  // Persisted overscan safe-margin mode for TV displays ('AUTO', 'NONE', 'MINIMAL', 'SAFE')
  const tvOverscanMode = ref<TvOverscanMode>(
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEY_TV_OVERSCAN) as TvOverscanMode) || 'AUTO'
      : 'AUTO'
  )

  // Active broadcast signage feed for Bar TVs: 'TOURNAMENT' bracket, 'LEAGUE' night, or 'AUTO'
  const tvDisplayFeed = ref<TvDisplayFeed>(
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEY_TV_FEED) as TvDisplayFeed) || 'AUTO'
      : 'AUTO'
  )

  /**
   * Sets the active broadcast signage feed and persists to localStorage.
   */
  function setTvDisplayFeed(feed: TvDisplayFeed): void {
    tvDisplayFeed.value = feed
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_TV_FEED, feed)
      } catch {
        // Fallback gracefully
      }
    }
  }

  /**
   * Toggles between 'TOURNAMENT' and 'LEAGUE' broadcast signage feeds on Bar TVs.
   */
  function toggleTvDisplayFeed(): void {
    const nextFeed: TvDisplayFeed = effectiveTvFeed.value === 'LEAGUE' ? 'TOURNAMENT' : 'LEAGUE'
    setTvDisplayFeed(nextFeed)
  }

  /**
   * Sets the active overhead Bar TV table layout ('PAGED_2' or 'GRID_ALL').
   */
  function setTvTableLayout(layout: TvTableLayout): void {
    tvTableLayout.value = layout
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_TV_TABLE_LAYOUT, layout)
      } catch {
        // Ignore storage exceptions
      }
    }
  }

  /**
   * Toggles between 'PAGED_2' (2-Up Jumbo) and 'GRID_ALL' table layouts on Bar TVs.
   */
  function toggleTvTableLayout(): void {
    setTvTableLayout(tvTableLayout.value === 'PAGED_2' ? 'GRID_ALL' : 'PAGED_2')
  }

  /**
   * Toggles or sets pause state for the 7-second 2-table carousel rotation.
   */
  function toggleTvRotationPause(forcedState?: boolean): void {
    if (typeof forcedState === 'boolean') {
      isTvRotationPaused.value = forcedState
    } else {
      isTvRotationPaused.value = !isTvRotationPaused.value
    }
  }

  /**
   * Resolves the effective broadcast feed to render on Bar TVs.
   * If set explicitly to 'TOURNAMENT' or 'LEAGUE', respects the explicit choice.
   * If 'AUTO', defaults to 'TOURNAMENT' if an active tournament is running, otherwise 'LEAGUE'.
   */
  const effectiveTvFeed = computed<'TOURNAMENT' | 'LEAGUE'>(() => {
    if (tvDisplayFeed.value === 'LEAGUE') return 'LEAGUE'
    if (tvDisplayFeed.value === 'TOURNAMENT') return 'TOURNAMENT'
    // 'AUTO' fallback: check if tournament is loaded
    return 'TOURNAMENT'
  })

  /**
   * Sets the TV overscan safe margin compensation mode.
   *
   * @param mode - 'AUTO' (adaptive), 'NONE' (0%), 'MINIMAL' (2.5%), or 'SAFE' (5% SMPTE RP 2046)
   */
  function setTvOverscanMode(mode: TvOverscanMode): void {
    tvOverscanMode.value = mode
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_TV_OVERSCAN, mode)
      } catch {
        // Fallback gracefully if storage is restricted
      }
    }
  }

  /**
   * Cycles through available TV overscan compensation modes: AUTO -> MINIMAL -> SAFE -> NONE -> AUTO.
   */
  function cycleTvOverscanMode(): void {
    const sequence: TvOverscanMode[] = ['AUTO', 'MINIMAL', 'SAFE', 'NONE']
    const currentIndex = sequence.indexOf(tvOverscanMode.value)
    const nextIndex = (currentIndex + 1) % sequence.length
    setTvOverscanMode(sequence[nextIndex])
  }

  /**
   * Toggles the 3D rotating commercial showcase marquee on the Bar TV display (#display).
   *
   * @param forceState - Optional explicit boolean state.
   */
  function toggleTvAds(forceState?: boolean): void {
    if (typeof forceState === 'boolean') {
      isTvAdsVisible.value = forceState
    } else {
      isTvAdsVisible.value = !isTvAdsVisible.value
    }

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_TV_ADS, isTvAdsVisible.value ? 'true' : 'false')
      } catch {
        // Fallback gracefully if storage is restricted
      }
    }
  }

  /**
   * Opens the real-time display telemetry and diagnostics modal.
   */
  function openDiagnostics(): void {
    isDiagnosticsOpen.value = true
  }

  /**
   * Closes the display telemetry and diagnostics modal.
   */
  function closeDiagnostics(): void {
    isDiagnosticsOpen.value = false
  }

  /**
   * Toggles the display telemetry and diagnostics modal open or closed.
   */
  function toggleDiagnostics(): void {
    isDiagnosticsOpen.value = !isDiagnosticsOpen.value
  }

  /**
   * Toggles the mobile eight-ball hamburger menu open or closed.
   */
  function toggleMobileMenu(forcedState?: boolean): void {
    if (typeof forcedState === 'boolean') {
      isMobileMenuOpen.value = forcedState
    } else {
      isMobileMenuOpen.value = !isMobileMenuOpen.value
    }
  }

  /**
   * Explicitly closes the mobile eight-ball menu drawer.
   */
  function closeMobileMenu(): void {
    isMobileMenuOpen.value = false
  }

  /**
   * Toggles the application into or out of Bar TV Signage Kiosk Mode (#display).
   */
  function toggleTvMode(forcedState?: boolean): void {
    closeMobileMenu()
    if (typeof forcedState === 'boolean') {
      isTvMode.value = forcedState
    } else {
      isTvMode.value = !isTvMode.value
    }

    if (isTvMode.value) {
      isPlayerMode.value = false
      isLandingMode.value = false
      isOwnerMode.value = false
    }

    // Sync URL hash for kiosk auto-launching (e.g., http://localhost:5173/#display)
    if (typeof window !== 'undefined') {
      if (isTvMode.value) {
        window.location.hash = 'display'
      } else if (window.location.hash === '#display') {
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
  }

  /**
   * Toggles the application into or out of the Mobile Player Portal (#player).
   */
  function togglePlayerMode(forcedState?: boolean): void {
    closeMobileMenu()
    if (typeof forcedState === 'boolean') {
      isPlayerMode.value = forcedState
    } else {
      isPlayerMode.value = !isPlayerMode.value
    }

    if (isPlayerMode.value) {
      isTvMode.value = false
      isLandingMode.value = false
      isOwnerMode.value = false
    }

    // Sync URL hash for mobile player scanning (e.g., http://localhost:5173/#player)
    if (typeof window !== 'undefined') {
      if (isPlayerMode.value) {
        window.location.hash = 'player'
      } else if (window.location.hash === '#player') {
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
  }

  /**
   * Toggles the application into or out of the Landing & App Info view (root `/`).
   * When exiting landing mode (false), routes to the live director bracket (`#bracket`).
   * When entering landing mode (true), routes back to the root (`/`).
   */
  function toggleLandingMode(forcedState?: boolean): void {
    closeMobileMenu()
    if (typeof forcedState === 'boolean') {
      isLandingMode.value = forcedState
    } else {
      isLandingMode.value = !isLandingMode.value
    }

    if (isLandingMode.value) {
      isTvMode.value = false
      isPlayerMode.value = false
      isOwnerMode.value = false
    }

    // Sync URL: root `/` for landing page, `#bracket` for live tournament operations
    if (typeof window !== 'undefined') {
      if (isLandingMode.value) {
        // Clear hash to return to root URL (http://localhost:5173/)
        if (window.location.hash) {
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search)
          } else {
            window.location.hash = ''
          }
        }
      } else {
        // Navigating into live bracket operations
        window.location.hash = 'bracket'
      }
    }
  }

  /**
   * Toggles the application into or out of the Owner Admin Suite (#owner / #admin).
   */
  function toggleOwnerMode(forcedState?: boolean): void {
    closeMobileMenu()
    if (typeof forcedState === 'boolean') {
      isOwnerMode.value = forcedState
    } else {
      isOwnerMode.value = !isOwnerMode.value
    }

    if (isOwnerMode.value) {
      isTvMode.value = false
      isPlayerMode.value = false
      isLandingMode.value = false
    }

    if (typeof window !== 'undefined') {
      if (isOwnerMode.value) {
        window.location.hash = 'owner'
      } else if (window.location.hash === '#owner' || window.location.hash === '#admin') {
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
  }

  /**
   * Requests native browser fullscreen for venue monitors and overhead TVs.
   */
  async function toggleFullscreen(): Promise<void> {
    if (typeof document === 'undefined') return

    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen()
        isFullscreen.value = true
      } catch {
        // Fullscreen API may be blocked by browser permissions
      }
    } else {
      try {
        await document.exitFullscreen()
        isFullscreen.value = false
      } catch {
        // Ignore exit errors
      }
    }
  }

  /**
   * Initializes URL hash detection on load.
   * - Root URL ('') or '#landing' / '#about' defaults to the Landing Page.
   * - '#bracket' opens the Director Live Bracket view.
   * - '#display' opens Bar TV Signage Kiosk.
   * - '#player' opens Mobile Player Portal.
   */
  function initDisplayRoute(): void {
    if (typeof window !== 'undefined') {
      urlLangOverride.value = readUrlLangParam(window.location.search, window.location.hash)
      // Check query parameter for feed override: ?feed=league or ?feed=tournament (in search or hash)
      const urlParams = new URLSearchParams(window.location.search)
      let feedOverride = urlParams.get('feed')?.toLowerCase()
      if (!feedOverride && window.location.hash.includes('?')) {
        const hashParams = new URLSearchParams(window.location.hash.split('?')[1])
        feedOverride = hashParams.get('feed')?.toLowerCase()
      }
      if (feedOverride === 'league') {
        tvDisplayFeed.value = 'LEAGUE'
      } else if (feedOverride === 'tournament' || feedOverride === 'tourney') {
        tvDisplayFeed.value = 'TOURNAMENT'
      }

      function syncFromHash(rawHash: string): void {
        urlLangOverride.value = readUrlLangParam(window.location.search, rawHash)
        if (rawHash.includes('?')) {
          const hashParams = new URLSearchParams(rawHash.split('?')[1])
          const hashFeed = hashParams.get('feed')?.toLowerCase()
          if (hashFeed === 'league') {
            tvDisplayFeed.value = 'LEAGUE'
          } else if (hashFeed === 'tournament' || hashFeed === 'tourney') {
            tvDisplayFeed.value = 'TOURNAMENT'
          }
        }
        const baseHash = rawHash.split('?')[0]
        isTvMode.value = baseHash === '#display'
        isPlayerMode.value = baseHash === '#player'
        isOwnerMode.value = baseHash === '#owner' || baseHash === '#admin'

        if (baseHash === '#bracket' || baseHash === '#league') {
          isLandingMode.value = false
          if (baseHash === '#bracket') setMobileDirectorMode('BRACKET')
        } else if (baseHash === '#floor') {
          isLandingMode.value = false
          setMobileDirectorMode('FLOOR')
        } else if (baseHash === '#display' || baseHash === '#player' || baseHash === '#owner' || baseHash === '#admin') {
          isLandingMode.value = false
        } else {
          isLandingMode.value = true
        }
      }

      syncFromHash(window.location.hash)
      window.addEventListener('hashchange', () => syncFromHash(window.location.hash))

      // Track viewport width dynamically for mobile responsiveness
      window.addEventListener('resize', () => {
        isMobileViewport.value = window.innerWidth < 768
      })

      if (typeof document !== 'undefined') {
        document.addEventListener('fullscreenchange', () => {
          isFullscreen.value = !!document.fullscreenElement
        })
      }
    }
  }

  return {
    isTvMode,
    isPlayerMode,
    isLandingMode,
    isOwnerMode,
    isFullscreen,
    isMobileMenuOpen,
    isDiagnosticsOpen,
    isMobileViewport,
    mobileDirectorMode,
    setMobileDirectorMode,
    toggleMobileDirectorMode,
    toggleMobileMenu,
    closeMobileMenu,
    toggleTvMode,
    togglePlayerMode,
    toggleLandingMode,
    toggleOwnerMode,
    toggleFullscreen,
    openDiagnostics,
    closeDiagnostics,
    toggleDiagnostics,
    isTvAdsVisible,
    toggleTvAds,
    tvOverscanMode,
    setTvOverscanMode,
    cycleTvOverscanMode,
    tvDisplayFeed,
    effectiveTvFeed,
    setTvDisplayFeed,
    toggleTvDisplayFeed,
    tvTableLayout,
    setTvTableLayout,
    toggleTvTableLayout,
    isTvRotationPaused,
    toggleTvRotationPause,
    deviceLocale,
    tvDisplayLocale,
    syncedVenueDisplayLocale,
    urlLangOverride,
    effectiveLocale,
    setDeviceLocale,
    setTvDisplayLocale,
    setSyncedVenueDisplayLocale,
    initDisplayRoute,
  }
})
