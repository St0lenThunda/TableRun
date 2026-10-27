/**
 * @file useQrTargetUrl.ts
 * @description Composable that orchestrates URL resolution and QR generation for player phone brackets.
 *
 * In local development, mobile phones scanning a QR code pointing to 'localhost' cannot connect,
 * because 'localhost' on the phone loops back to the phone itself.
 * This composable automatically discovers and substitutes the host computer's local Wi-Fi IP
 * (e.g. 10.0.0.192:5173) so phones on the venue or home network connect instantly.
 */

import { ref, computed, onMounted, onUnmounted, getCurrentInstance } from 'vue'
import QRCode from 'qrcode'
import { buildChannelShareUrl, getOwnChannelId } from '../services/syncChannel'
import { logger } from '../utils/logger'

/**
 * Standard QR Code rendering configuration options.
 */
const QR_CODE_OPTIONS: QRCode.QRCodeToDataURLOptions = {
  width: 400,
  margin: 2,
  color: {
    dark: '#0a0e17',
    light: '#ffffff',
  },
  errorCorrectionLevel: 'M',
}

/**
 * Duration in milliseconds to display the 'Copied!' confirmation state.
 */
const COPY_FEEDBACK_DURATION_MS = 2000

export function useQrTargetUrl() {
  const qrDataUrl = ref<string>('')
  const isCopied = ref<boolean>(false)
  const isSlugCopied = ref<boolean>(false)
  const overrideHost = ref<string>('')
  const isEditingHost = ref<boolean>(false)
  const fetchedLanIp = ref<string | null>(null)

  /**
   * Reactive channel slug read directly from localStorage ('tablerun_channel_id').
   * Guarantees 100% parity between localStorage and the generated QR code.
   */
  const channelSlug = ref<string>(getOwnChannelId())

  /**
   * Synchronizes channelSlug with localStorage.
   */
  function refreshChannelSlug(): void {
    const current = getOwnChannelId()
    if (current && current !== channelSlug.value) {
      channelSlug.value = current
    }
  }

  /**
   * Identifies if the host machine's LAN IP was injected at compile time or fetched dynamically.
   */
  const autoLanIp = computed<string | null>(() => {
    if (typeof __DEV_LAN_IP__ !== 'undefined' && __DEV_LAN_IP__) {
      return __DEV_LAN_IP__
    }
    return fetchedLanIp.value
  })

  /**
   * Checks whether the current browser session is running on a loopback host.
   */
  const isLocalhost = computed<boolean>(() => {
    if (typeof window === 'undefined') return false
    const host = window.location.hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0'
  })

  /**
   * True if the QR code is actively using the automatically detected LAN IP
   * rather than localhost or a manual override.
   */
  const isUsingAutoLan = computed<boolean>(() => {
    return isLocalhost.value && !overrideHost.value.trim() && !!autoLanIp.value
  })

  /**
   * Computes the base URL encoded into the QR code for player phones.
   * Guaranteed to use the exact channel slug currently in localStorage.
   */
  const targetUrl = computed<string>(() => {
    const slug = channelSlug.value || getOwnChannelId()

    if (typeof window === 'undefined') {
      return `http://localhost:5173/?channel=${slug}#player`
    }

    const protocol = window.location.protocol
    const port = window.location.port ? `:${window.location.port}` : ''
    const pathname = window.location.pathname

    // Case 1: Manual user override has highest priority
    if (overrideHost.value.trim()) {
      const sanitized = overrideHost.value
        .trim()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '')
      const base = `${protocol}//${sanitized}${port}${pathname}`
      return buildChannelShareUrl(base, 'player', slug)
    }

    // Case 2: On localhost, automatically use the host computer's LAN IP so phones can connect
    if (isLocalhost.value && autoLanIp.value) {
      const base = `${protocol}//${autoLanIp.value}${port}${pathname}`
      return buildChannelShareUrl(base, 'player', slug)
    }

    // Case 3: Standard production host or browser's active origin
    const base = `${window.location.origin}${pathname}`
    return buildChannelShareUrl(base, 'player', slug)
  })

  /**
   * Generates a high-contrast 2D matrix QR code Data URL for display on screen.
   */
  async function generateQrCode(): Promise<void> {
    refreshChannelSlug()
    try {
      qrDataUrl.value = await QRCode.toDataURL(targetUrl.value, QR_CODE_OPTIONS)
    } catch (err) {
      logger.error('Failed to generate QR code data URL:', err)
    }
  }

  /**
   * Copies the current player share URL to the system clipboard.
   */
  async function handleCopyLink(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(targetUrl.value)
        isCopied.value = true
        setTimeout(() => {
          isCopied.value = false
        }, COPY_FEEDBACK_DURATION_MS)
      }
    } catch (err) {
      logger.error('Failed to copy player link to clipboard:', err)
    }
  }

  /**
   * Copies the raw channel slug to the system clipboard.
   */
  async function handleCopySlug(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(channelSlug.value)
        isSlugCopied.value = true
        setTimeout(() => {
          isSlugCopied.value = false
        }, COPY_FEEDBACK_DURATION_MS)
      }
    } catch (err) {
      logger.error('Failed to copy channel slug to clipboard:', err)
    }
  }

  /**
   * Downloads the generated QR matrix as a branded PNG file for physical printing.
   *
   * @param tournamentName - The active tournament title for the filename slug
   */
  function handleDownloadImage(tournamentName: string = 'tablerun'): void {
    if (!qrDataUrl.value || typeof document === 'undefined') return
    const anchor = document.createElement('a')
    anchor.href = qrDataUrl.value
    const slug = tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    anchor.download = `${slug}-player-qr.png`
    anchor.click()
  }

  /**
   * Resets any manual host override and returns to the auto-discovered LAN IP.
   */
  function resetToAutoLan(): void {
    overrideHost.value = ''
    isEditingHost.value = false
  }

  /**
   * In development, optionally queries the sync relay for the live network IP
   * in case the host computer joined a new Wi-Fi network after Vite started.
   */
  async function checkLiveNetworkIp(): Promise<void> {
    if (!isLocalhost.value) return
    try {
      const res = await fetch('/api/sync/network-ip')
      if (res.ok) {
        const data = (await res.json()) as { ip?: string | null }
        if (data.ip) {
          fetchedLanIp.value = data.ip
        }
      }
    } catch {
      // Endpoint is dev-server only; silently ignored in production
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      checkLiveNetworkIp()
      refreshChannelSlug()
      if (typeof window !== 'undefined') {
        window.addEventListener('storage', refreshChannelSlug)
        window.addEventListener('focus', refreshChannelSlug)
        window.addEventListener('tablerun:channel-changed', refreshChannelSlug)
      }
    })

    onUnmounted(() => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', refreshChannelSlug)
        window.removeEventListener('focus', refreshChannelSlug)
        window.removeEventListener('tablerun:channel-changed', refreshChannelSlug)
      }
    })
  }

  return {
    qrDataUrl,
    isCopied,
    isSlugCopied,
    overrideHost,
    isEditingHost,
    autoLanIp,
    isLocalhost,
    isUsingAutoLan,
    targetUrl,
    channelSlug,
    generateQrCode,
    handleCopyLink,
    handleCopySlug,
    handleDownloadImage,
    resetToAutoLan,
    checkLiveNetworkIp,
    refreshChannelSlug,
  }
}
