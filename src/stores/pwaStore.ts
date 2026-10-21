import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { logger } from '../utils/logger'

/**
 * Interface representing the BeforeInstallPromptEvent in modern browsers.
 * This standard browser event is fired when a Progressive Web App meets
 * installation criteria (valid manifest, service worker, icons, HTTPS/localhost).
 */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

/**
 * PWA Management Store
 *
 * Coordinates Progressive Web App capabilities for TableRun:
 * 1. Online / Offline connectivity detection (with Dexie local fallback assurance).
 * 2. BeforeInstallPrompt handling for 1-click home screen installation on iOS/Android/Desktop.
 * 3. Standalone mode detection (checking if TableRun is running as an installed app).
 * 4. Service Worker lifecycle notifications (Offline Ready & New Version Available).
 */
export const usePwaStore = defineStore('pwa', () => {
  // =========================================================================
  // State
  // =========================================================================

  /**
   * Real-time network connectivity status.
   * Pool halls frequently suffer from cellar Wi-Fi drops; tracking this gives
   * the tournament director confidence that local Dexie IndexedDB remains active.
   */
  const isOnline = ref<boolean>(
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  )

  /**
   * Whether the browser has fired a `beforeinstallprompt` event and is ready
   * to prompt the user to install TableRun as a standalone app.
   */
  const isInstallable = ref<boolean>(false)

  /**
   * Whether TableRun is currently running inside standalone / PWA display mode.
   */
  const isInstalled = ref<boolean>(false)

  /**
   * Stored browser installation prompt event to trigger upon user interaction.
   */
  const deferredPrompt = shallowRef<BeforeInstallPromptEvent | null>(null)

  /**
   * Indicates whether the Service Worker has pre-cached all assets and is ready
   * to operate 100% offline.
   */
  const isOfflineReady = ref<boolean>(false)

  /**
   * Indicates whether a new version of TableRun has been compiled and is ready
   * to activate on page reload.
   */
  const needRefresh = ref<boolean>(false)

  /**
   * Update trigger callback function provided by Workbox / vite-plugin-pwa.
   */
  const updateSW = shallowRef<(() => Promise<void>) | null>(null)

  // =========================================================================
  // Actions
  // =========================================================================

  /**
   * Initializes network and installation event listeners.
   * Safe to call multiple times or in SSR/Node testing environments.
   */
  function init(): void {
    if (typeof window === 'undefined') return

    // 1. Detect Standalone Display Mode (iOS safari or standard web app)
    const isStandaloneDisplay =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in window.navigator && (window.navigator as unknown as { standalone?: boolean }).standalone === true)

    if (isStandaloneDisplay) {
      isInstalled.value = true
      isInstallable.value = false
      logger.info('TableRun running in standalone PWA application mode.')
    }

    // 2. Network connectivity listeners
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // 3. PWA Install prompt listener
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener)

    // 4. App installed confirmation listener
    window.addEventListener('appinstalled', handleAppInstalled)
  }

  /**
   * Handles browser transition to online state.
   */
  function handleOnline(): void {
    isOnline.value = true
    logger.info('Network connection restored. Online mode active.')
  }

  /**
   * Handles browser transition to offline state.
   */
  function handleOffline(): void {
    isOnline.value = false
    logger.warn('Network connection lost. Running in 100% offline Local-First mode (Dexie IndexedDB).')
  }

  /**
   * Captures the `beforeinstallprompt` event to enable custom in-app install triggers.
   */
  function handleBeforeInstallPrompt(event: BeforeInstallPromptEvent): void {
    // Prevent default mini-infobar on mobile devices
    event.preventDefault()
    deferredPrompt.value = event
    isInstallable.value = true
    logger.info('TableRun is installable as a Progressive Web App.')
  }

  /**
   * Handles successful installation of the PWA.
   */
  function handleAppInstalled(): void {
    deferredPrompt.value = null
    isInstallable.value = false
    isInstalled.value = true
    logger.info('TableRun has been successfully installed on this device.')
  }

  /**
   * Prompts the user to install TableRun as a native desktop or mobile application.
   * Must be triggered by a direct user gesture (e.g., button click).
   *
   * @returns Promise resolving to 'accepted' | 'dismissed' | null
   */
  async function promptInstall(): Promise<'accepted' | 'dismissed' | null> {
    if (!deferredPrompt.value) {
      logger.warn('No installation prompt available.')
      return null
    }

    try {
      await deferredPrompt.value.prompt()
      const choice = await deferredPrompt.value.userChoice
      logger.info(`User installation choice: ${choice.outcome}`)

      if (choice.outcome === 'accepted') {
        deferredPrompt.value = null
        isInstallable.value = false
        isInstalled.value = true
      }

      return choice.outcome
    } catch (err) {
      logger.error('Failed to trigger PWA installation prompt:', err)
      return null
    }
  }

  /**
   * Triggers the service worker update and reloads the active application.
   */
  async function reloadApp(): Promise<void> {
    if (updateSW.value) {
      await updateSW.value()
    } else if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  /**
   * Dismisses the new version notification banner.
   */
  function dismissRefresh(): void {
    needRefresh.value = false
  }

  /**
   * Registers the Workbox update callbacks.
   */
  function setSwCallbacks(callbacks: {
    offlineReady?: boolean
    needRefresh?: boolean
    updateServiceWorker?: () => Promise<void>
  }): void {
    if (callbacks.offlineReady !== undefined) isOfflineReady.value = callbacks.offlineReady
    if (callbacks.needRefresh !== undefined) needRefresh.value = callbacks.needRefresh
    if (callbacks.updateServiceWorker) updateSW.value = callbacks.updateServiceWorker
  }

  return {
    isOnline,
    isInstallable,
    isInstalled,
    isOfflineReady,
    needRefresh,
    init,
    promptInstall,
    reloadApp,
    dismissRefresh,
    setSwCallbacks,
  }
})
