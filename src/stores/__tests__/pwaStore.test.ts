import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePwaStore, type BeforeInstallPromptEvent } from '../pwaStore'

describe('PWA Store', () => {
  let originalWindow: typeof globalThis.window

  beforeEach(() => {
    setActivePinia(createPinia())
    originalWindow = globalThis.window

    // Polyfill window and EventTarget for Node test environment
    const target = new EventTarget()
    const mockWindow = {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
      location: { reload: vi.fn() },
      navigator: { onLine: true },
    }

    // @ts-expect-error Mocking window in Node environment
    globalThis.window = mockWindow
  })

  afterEach(() => {
    globalThis.window = originalWindow
    vi.restoreAllMocks()
  })

  it('initializes with default online state and not installed', () => {
    const store = usePwaStore()
    expect(store.isOnline).toBe(true)
    expect(store.isInstallable).toBe(false)
    expect(store.isInstalled).toBe(false)
    expect(store.isOfflineReady).toBe(false)
    expect(store.needRefresh).toBe(false)
  })

  it('updates connectivity state when online and offline events fire', () => {
    const store = usePwaStore()
    store.init()

    // Simulate going offline
    window.dispatchEvent(new Event('offline'))
    expect(store.isOnline).toBe(false)

    // Simulate returning online
    window.dispatchEvent(new Event('online'))
    expect(store.isOnline).toBe(true)
  })

  it('captures beforeinstallprompt event and marks app as installable', () => {
    const store = usePwaStore()
    store.init()

    // Mock BeforeInstallPromptEvent
    const mockEvent = new Event('beforeinstallprompt') as unknown as BeforeInstallPromptEvent
    const promptMock = vi.fn().mockResolvedValue(undefined)
    const preventDefaultMock = vi.fn()

    Object.assign(mockEvent, {
      preventDefault: preventDefaultMock,
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    })

    window.dispatchEvent(mockEvent as unknown as Event)

    expect(preventDefaultMock).toHaveBeenCalled()
    expect(store.isInstallable).toBe(true)
  })

  it('handles promptInstall when user accepts installation', async () => {
    const store = usePwaStore()
    store.init()

    const promptMock = vi.fn().mockResolvedValue(undefined)
    const mockEvent = new Event('beforeinstallprompt') as unknown as BeforeInstallPromptEvent
    Object.assign(mockEvent, {
      preventDefault: vi.fn(),
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    })

    window.dispatchEvent(mockEvent as unknown as Event)
    expect(store.isInstallable).toBe(true)

    const outcome = await store.promptInstall()
    expect(outcome).toBe('accepted')
    expect(promptMock).toHaveBeenCalled()
    expect(store.isInstallable).toBe(false)
    expect(store.isInstalled).toBe(true)
  })

  it('handles promptInstall when user dismisses installation', async () => {
    const store = usePwaStore()
    store.init()

    const promptMock = vi.fn().mockResolvedValue(undefined)
    const mockEvent = new Event('beforeinstallprompt') as unknown as BeforeInstallPromptEvent
    Object.assign(mockEvent, {
      preventDefault: vi.fn(),
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }),
    })

    window.dispatchEvent(mockEvent as unknown as Event)

    const outcome = await store.promptInstall()
    expect(outcome).toBe('dismissed')
    expect(promptMock).toHaveBeenCalled()
    expect(store.isInstalled).toBe(false)
  })

  it('handles appinstalled event', () => {
    const store = usePwaStore()
    store.init()

    window.dispatchEvent(new Event('appinstalled'))
    expect(store.isInstalled).toBe(true)
    expect(store.isInstallable).toBe(false)
  })

  it('registers service worker callbacks and dismisses refresh', () => {
    const store = usePwaStore()
    const mockUpdateSW = vi.fn().mockResolvedValue(undefined)

    store.setSwCallbacks({
      offlineReady: true,
      needRefresh: true,
      updateServiceWorker: mockUpdateSW,
    })

    expect(store.isOfflineReady).toBe(true)
    expect(store.needRefresh).toBe(true)

    store.dismissRefresh()
    expect(store.needRefresh).toBe(false)
  })

  it('triggers application reload when requested', async () => {
    const store = usePwaStore()
    const mockUpdateSW = vi.fn().mockResolvedValue(undefined)

    store.setSwCallbacks({
      updateServiceWorker: mockUpdateSW,
    })

    await store.reloadApp()
    expect(mockUpdateSW).toHaveBeenCalled()
  })
})
