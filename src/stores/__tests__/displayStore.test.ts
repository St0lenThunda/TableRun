import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDisplayStore } from '../displayStore'

describe('Display Store (TV & Player Modes)', () => {
  let originalWindow: typeof globalThis.window
  let originalLocalStorage: Storage | undefined

  beforeEach(() => {
    setActivePinia(createPinia())
    originalWindow = globalThis.window
    originalLocalStorage = globalThis.localStorage

    const storeMap = new Map<string, string>()
    const mockLocalStorage = {
      getItem: (key: string) => storeMap.get(key) ?? null,
      setItem: (key: string, value: string) => storeMap.set(key, String(value)),
      removeItem: (key: string) => storeMap.delete(key),
      clear: () => storeMap.clear(),
      length: 0,
      key: () => null,
    } as unknown as Storage

    Object.defineProperty(globalThis, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    })

    const target = new EventTarget()
    const mockWindow = {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
      location: { hash: '', pathname: '/', search: '' },
      history: { replaceState: vi.fn() },
    }

    // @ts-expect-error Mocking window in Node test environment
    globalThis.window = mockWindow
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.window = originalWindow
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        writable: true,
        configurable: true,
      })
    }
  })

  it('initializes with default false states', () => {
    const store = useDisplayStore()
    expect(store.isTvMode).toBe(false)
    expect(store.isPlayerMode).toBe(false)
    expect(store.isLandingMode).toBe(false)
    expect(store.isFullscreen).toBe(false)
  })

  it('toggles TV mode and deactivates player & landing modes', () => {
    const store = useDisplayStore()

    store.toggleLandingMode(true)
    expect(store.isLandingMode).toBe(true)

    store.toggleTvMode(true)
    expect(store.isTvMode).toBe(true)
    expect(store.isPlayerMode).toBe(false)
    expect(store.isLandingMode).toBe(false)
  })

  it('toggles player mode and deactivates TV & landing modes', () => {
    const store = useDisplayStore()

    store.toggleLandingMode(true)
    expect(store.isLandingMode).toBe(true)

    store.togglePlayerMode(true)
    expect(store.isPlayerMode).toBe(true)
    expect(store.isTvMode).toBe(false)
    expect(store.isLandingMode).toBe(false)

    store.togglePlayerMode(false)
    expect(store.isPlayerMode).toBe(false)
  })

  it('toggles landing mode and deactivates TV & player modes', () => {
    const store = useDisplayStore()

    store.toggleTvMode(true)
    expect(store.isTvMode).toBe(true)

    store.toggleLandingMode(true)
    expect(store.isLandingMode).toBe(true)
    expect(store.isTvMode).toBe(false)
    expect(store.isPlayerMode).toBe(false)

    store.toggleLandingMode(false)
    expect(store.isLandingMode).toBe(false)
  })

  it('routes to Landing Page at root URL and Director Bracket on #bracket', () => {
    const store = useDisplayStore()

    // 1. Root URL (no hash) should activate Landing Mode
    window.location.hash = ''
    store.initDisplayRoute()
    expect(store.isLandingMode).toBe(true)
    expect(store.isTvMode).toBe(false)
    expect(store.isPlayerMode).toBe(false)

    // 2. #bracket hash should deactivate Landing Mode for director bracket
    window.location.hash = '#bracket'
    window.dispatchEvent(new Event('hashchange'))
    expect(store.isLandingMode).toBe(false)

    // 3. toggleLandingMode(true) should return to landing mode at root
    store.toggleLandingMode(true)
    expect(store.isLandingMode).toBe(true)
  })

  it('manages mobile navigation drawer state cleanly', () => {
    const store = useDisplayStore()
    expect(store.isMobileMenuOpen).toBe(false)

    // Toggle open
    store.toggleMobileMenu()
    expect(store.isMobileMenuOpen).toBe(true)

    // Toggle close
    store.toggleMobileMenu()
    expect(store.isMobileMenuOpen).toBe(false)

    // Forced state
    store.toggleMobileMenu(true)
    expect(store.isMobileMenuOpen).toBe(true)

    store.closeMobileMenu()
    expect(store.isMobileMenuOpen).toBe(false)

    // Mode transitions should auto-close mobile menu
    store.toggleMobileMenu(true)
    expect(store.isMobileMenuOpen).toBe(true)
    store.togglePlayerMode(true)
    expect(store.isMobileMenuOpen).toBe(false)

    store.toggleMobileMenu(true)
    store.toggleTvMode(true)
    expect(store.isMobileMenuOpen).toBe(false)

    store.toggleMobileMenu(true)
    store.toggleLandingMode(true)
    expect(store.isMobileMenuOpen).toBe(false)
  })

  it('manages real-time display telemetry diagnostics modal state', () => {
    const store = useDisplayStore()
    expect(store.isDiagnosticsOpen).toBe(false)

    store.openDiagnostics()
    expect(store.isDiagnosticsOpen).toBe(true)

    store.closeDiagnostics()
    expect(store.isDiagnosticsOpen).toBe(false)

    store.toggleDiagnostics()
    expect(store.isDiagnosticsOpen).toBe(true)

    store.toggleDiagnostics()
    expect(store.isDiagnosticsOpen).toBe(false)
  })

  it('toggles TV commercial ads marquee visibility with persistence', () => {
    const store = useDisplayStore()
    // Default is visible (true)
    expect(store.isTvAdsVisible).toBe(true)

    store.toggleTvAds()
    expect(store.isTvAdsVisible).toBe(false)

    store.toggleTvAds(true)
    expect(store.isTvAdsVisible).toBe(true)

    store.toggleTvAds(false)
    expect(store.isTvAdsVisible).toBe(false)
  })

  it('manages mobile director floor commander mode and persistence', () => {
    const store = useDisplayStore()
    // Default mode is FLOOR for fast room operations on mobile
    expect(store.mobileDirectorMode).toBe('FLOOR')

    store.setMobileDirectorMode('BRACKET')
    expect(store.mobileDirectorMode).toBe('BRACKET')
    expect(localStorage.getItem('tablerun_mobile_director_mode')).toBe('BRACKET')

    store.setMobileDirectorMode('FLOOR')
    expect(store.mobileDirectorMode).toBe('FLOOR')
    expect(localStorage.getItem('tablerun_mobile_director_mode')).toBe('FLOOR')

    store.toggleMobileDirectorMode()
    expect(store.mobileDirectorMode).toBe('BRACKET')
    store.toggleMobileDirectorMode()
    expect(store.mobileDirectorMode).toBe('FLOOR')
  })

  it('manages TV broadcast signage feed between Tournament and League', () => {
    const store = useDisplayStore()
    expect(store.tvDisplayFeed).toBe('AUTO')
    expect(store.effectiveTvFeed).toBe('TOURNAMENT')

    store.setTvDisplayFeed('LEAGUE')
    expect(store.tvDisplayFeed).toBe('LEAGUE')
    expect(store.effectiveTvFeed).toBe('LEAGUE')
    expect(localStorage.getItem('tablerun_tv_display_feed')).toBe('LEAGUE')

    store.toggleTvDisplayFeed()
    expect(store.tvDisplayFeed).toBe('TOURNAMENT')
    expect(store.effectiveTvFeed).toBe('TOURNAMENT')

    store.toggleTvDisplayFeed()
    expect(store.tvDisplayFeed).toBe('LEAGUE')
  })

  it('manages TV overscan safe inset modes and cycling', () => {
    const store = useDisplayStore()
    expect(store.tvOverscanMode).toBe('AUTO')

    store.setTvOverscanMode('MINIMAL')
    expect(store.tvOverscanMode).toBe('MINIMAL')
    expect(localStorage.getItem('tablerun_tv_overscan_mode')).toBe('MINIMAL')

    store.cycleTvOverscanMode()
    expect(store.tvOverscanMode).toBe('SAFE')

    store.cycleTvOverscanMode()
    expect(store.tvOverscanMode).toBe('NONE')

    store.cycleTvOverscanMode()
    expect(store.tvOverscanMode).toBe('AUTO')
  })
})

