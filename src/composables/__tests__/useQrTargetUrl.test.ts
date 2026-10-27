import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useQrTargetUrl } from '../useQrTargetUrl'

describe('useQrTargetUrl Composable', () => {
  let originalWindow: typeof globalThis.window
  let originalDevLanIp: unknown

  beforeEach(() => {
    originalWindow = globalThis.window
    originalDevLanIp = (globalThis as Record<string, unknown>).__DEV_LAN_IP__

    // Set up a mock window object representing localhost development
    globalThis.window = {
      location: {
        protocol: 'http:',
        hostname: 'localhost',
        port: '5173',
        pathname: '/',
        origin: 'http://localhost:5173',
        search: '',
        hash: '',
        host: 'localhost:5173',
        href: 'http://localhost:5173/',
        ancestorOrigins: {} as DOMStringList,
        assign: vi.fn(),
        reload: vi.fn(),
        replace: vi.fn(),
      },
    } as unknown as Window & typeof globalThis

    // Default mock __DEV_LAN_IP__ to '10.0.0.192'
    ;(globalThis as Record<string, unknown>).__DEV_LAN_IP__ = '10.0.0.192'
  })

  afterEach(() => {
    globalThis.window = originalWindow
    ;(globalThis as Record<string, unknown>).__DEV_LAN_IP__ = originalDevLanIp
    vi.restoreAllMocks()
  })

  it('correctly detects localhost environment', () => {
    const { isLocalhost } = useQrTargetUrl()
    expect(isLocalhost.value).toBe(true)
  })

  it('automatically substitutes local LAN IP instead of localhost in targetUrl', () => {
    const { targetUrl, isUsingAutoLan, autoLanIp } = useQrTargetUrl()

    expect(autoLanIp.value).toBe('10.0.0.192')
    expect(isUsingAutoLan.value).toBe(true)
    // Should target the LAN IP so phones can connect across Wi-Fi
    expect(targetUrl.value).toContain('http://10.0.0.192:5173')
    expect(targetUrl.value).toContain('#player')
  })

  it('prioritizes manual override over auto LAN IP', () => {
    const { targetUrl, overrideHost, isUsingAutoLan } = useQrTargetUrl()

    overrideHost.value = '192.168.1.100'
    expect(isUsingAutoLan.value).toBe(false)
    expect(targetUrl.value).toContain('http://192.168.1.100:5173')
    expect(targetUrl.value).not.toContain('10.0.0.192')
  })

  it('resets to auto LAN IP when resetToAutoLan is called', () => {
    const { targetUrl, overrideHost, resetToAutoLan, isUsingAutoLan } = useQrTargetUrl()

    overrideHost.value = '192.168.1.50'
    expect(isUsingAutoLan.value).toBe(false)

    resetToAutoLan()
    expect(overrideHost.value).toBe('')
    expect(isUsingAutoLan.value).toBe(true)
    expect(targetUrl.value).toContain('http://10.0.0.192:5173')
  })

  it('uses standard window.location.origin when running on production domain', () => {
    globalThis.window = {
      location: {
        protocol: 'https:',
        hostname: 'tablerun.app',
        port: '',
        pathname: '/',
        origin: 'https://tablerun.app',
        search: '',
        hash: '',
        host: 'tablerun.app',
        href: 'https://tablerun.app/',
        ancestorOrigins: {} as DOMStringList,
        assign: vi.fn(),
        reload: vi.fn(),
        replace: vi.fn(),
      },
    } as unknown as Window & typeof globalThis

    const { targetUrl, isLocalhost, isUsingAutoLan } = useQrTargetUrl()

    expect(isLocalhost.value).toBe(false)
    expect(isUsingAutoLan.value).toBe(false)
    expect(targetUrl.value).toContain('https://tablerun.app')
    expect(targetUrl.value).not.toContain('10.0.0.192')
  })

  it('accurately synchronizes channelSlug with localStorage and reflects it in targetUrl', () => {
    const map = new Map<string, string>()
    map.set('tablerun_channel_id', 'speed-felt-pocket-88')

    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => map.set(k, v),
        removeItem: (k: string) => map.delete(k),
        clear: () => map.clear(),
        length: 1,
        key: () => null,
      },
      configurable: true,
      writable: true,
    })

    const { channelSlug, targetUrl, refreshChannelSlug } = useQrTargetUrl()
    refreshChannelSlug()

    expect(channelSlug.value).toBe('speed-felt-pocket-88')
    expect(targetUrl.value).toContain('?channel=speed-felt-pocket-88#player')

    // Simulate updating localStorage
    map.set('tablerun_channel_id', 'crisp-ferrule-strike-42')
    refreshChannelSlug()

    expect(channelSlug.value).toBe('crisp-ferrule-strike-42')
    expect(targetUrl.value).toContain('?channel=crisp-ferrule-strike-42#player')
  })

  it('copies channel slug to clipboard and sets isSlugCopied flag', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        clipboard: {
          writeText: writeTextMock,
        },
      },
      configurable: true,
      writable: true,
    })

    const { channelSlug, isSlugCopied, handleCopySlug } = useQrTargetUrl()
    await handleCopySlug()

    expect(writeTextMock).toHaveBeenCalledWith(channelSlug.value)
    expect(isSlugCopied.value).toBe(true)
  })
})

