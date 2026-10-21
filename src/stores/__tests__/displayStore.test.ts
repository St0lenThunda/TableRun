import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDisplayStore } from '../displayStore'

describe('Display Store (TV & Player Modes)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('initializes with default false states', () => {
    const store = useDisplayStore()
    expect(store.isTvMode).toBe(false)
    expect(store.isPlayerMode).toBe(false)
    expect(store.isFullscreen).toBe(false)
  })

  it('toggles TV mode and deactivates player mode', () => {
    const store = useDisplayStore()

    store.togglePlayerMode(true)
    expect(store.isPlayerMode).toBe(true)
    expect(store.isTvMode).toBe(false)

    store.toggleTvMode(true)
    expect(store.isTvMode).toBe(true)
    expect(store.isPlayerMode).toBe(false)
  })

  it('toggles player mode and deactivates TV mode', () => {
    const store = useDisplayStore()

    store.toggleTvMode(true)
    expect(store.isTvMode).toBe(true)

    store.togglePlayerMode(true)
    expect(store.isPlayerMode).toBe(true)
    expect(store.isTvMode).toBe(false)

    store.togglePlayerMode(false)
    expect(store.isPlayerMode).toBe(false)
  })
})
