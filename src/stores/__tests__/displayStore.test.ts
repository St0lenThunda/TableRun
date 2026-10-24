import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDisplayStore } from '../displayStore'

describe('Display Store (TV & Player Modes)', () => {
  let originalWindow: typeof globalThis.window

  beforeEach(() => {
    setActivePinia(createPinia())
    originalWindow = globalThis.window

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
})
