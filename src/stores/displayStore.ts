/**
 * @file displayStore.ts
 * @description Pinia state management store for Bar TV Signage and Mobile Player Portal views.
 * Coordinates display mode switching, browser fullscreen API integration, and URL hash routing (#display, #player).
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'

export type MobileDirectorViewMode = 'FLOOR' | 'BRACKET';

export const useDisplayStore = defineStore('display', () => {
  const isTvMode = ref<boolean>(false)
  const isPlayerMode = ref<boolean>(false)
  const isLandingMode = ref<boolean>(false)
  const isFullscreen = ref<boolean>(false)
  const isMobileMenuOpen = ref<boolean>(false)
  const isDiagnosticsOpen = ref<boolean>(false)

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

  // Persisted state for 3D commercial ads & league honors marquee on Bar TV (#display)
  const isTvAdsVisible = ref<boolean>(
    typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_KEY_TV_ADS) !== 'false'
      : true
  )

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
      const hash = window.location.hash
      isTvMode.value = hash === '#display'
      isPlayerMode.value = hash === '#player'

      // Root URL ('') or '#landing' / '#about' defaults to Landing Page!
      if (hash === '#bracket' || hash === '#league') {
        isLandingMode.value = false
        if (hash === '#bracket') {
          mobileDirectorMode.value = 'BRACKET'
        }
      } else if (hash === '#floor') {
        isLandingMode.value = false
        mobileDirectorMode.value = 'FLOOR'
      } else if (hash === '#display' || hash === '#player') {
        isLandingMode.value = false
      } else {
        isLandingMode.value = true
      }

      window.addEventListener('hashchange', () => {
        const currentHash = window.location.hash
        isTvMode.value = currentHash === '#display'
        isPlayerMode.value = currentHash === '#player'

        if (currentHash === '#bracket' || currentHash === '#league') {
          isLandingMode.value = false
          if (currentHash === '#bracket') {
            mobileDirectorMode.value = 'BRACKET'
          }
        } else if (currentHash === '#floor') {
          isLandingMode.value = false
          mobileDirectorMode.value = 'FLOOR'
        } else if (currentHash === '#display' || currentHash === '#player') {
          isLandingMode.value = false
        } else {
          isLandingMode.value = true
        }
      })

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
    toggleFullscreen,
    openDiagnostics,
    closeDiagnostics,
    toggleDiagnostics,
    isTvAdsVisible,
    toggleTvAds,
    initDisplayRoute,
  }
})
