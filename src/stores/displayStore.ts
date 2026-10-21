/**
 * @file displayStore.ts
 * @description Pinia state management store for Bar TV Signage and Mobile Player Portal views.
 * Coordinates display mode switching, browser fullscreen API integration, and URL hash routing (#display, #player).
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDisplayStore = defineStore('display', () => {
  const isTvMode = ref<boolean>(false)
  const isPlayerMode = ref<boolean>(false)
  const isFullscreen = ref<boolean>(false)

  /**
   * Toggles the application into or out of Bar TV Signage Kiosk Mode (#display).
   */
  function toggleTvMode(forcedState?: boolean): void {
    if (typeof forcedState === 'boolean') {
      isTvMode.value = forcedState
    } else {
      isTvMode.value = !isTvMode.value
    }

    if (isTvMode.value) {
      isPlayerMode.value = false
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
    if (typeof forcedState === 'boolean') {
      isPlayerMode.value = forcedState
    } else {
      isPlayerMode.value = !isPlayerMode.value
    }

    if (isPlayerMode.value) {
      isTvMode.value = false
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
   */
  function initDisplayRoute(): void {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash
      isTvMode.value = hash === '#display'
      if (hash === '#player') {
        isPlayerMode.value = true
      } else if (!hash && window.innerWidth < 768) {
        // Automatically default mobile viewer devices to the read-only Player Portal
        isPlayerMode.value = true
        window.location.hash = 'player'
      } else {
        isPlayerMode.value = false
      }

      window.addEventListener('hashchange', () => {
        const currentHash = window.location.hash
        isTvMode.value = currentHash === '#display'
        isPlayerMode.value = currentHash === '#player'
      })

      document.addEventListener('fullscreenchange', () => {
        isFullscreen.value = !!document.fullscreenElement
      })
    }
  }

  return {
    isTvMode,
    isPlayerMode,
    isFullscreen,
    toggleTvMode,
    togglePlayerMode,
    toggleFullscreen,
    initDisplayRoute,
  }
})
