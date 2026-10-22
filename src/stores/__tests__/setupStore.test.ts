import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSetupStore } from '../setupStore'

describe('Setup Store (Tournament Creation Modal)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('initializes with isOpen = false', () => {
    const store = useSetupStore()
    expect(store.isOpen).toBe(false)
  })

  it('opens and closes the modal correctly', () => {
    const store = useSetupStore()

    store.openModal()
    expect(store.isOpen).toBe(true)

    store.closeModal()
    expect(store.isOpen).toBe(false)
  })

  it('toggles modal visibility', () => {
    const store = useSetupStore()
    expect(store.isOpen).toBe(false)

    store.toggleModal()
    expect(store.isOpen).toBe(true)

    store.toggleModal()
    expect(store.isOpen).toBe(false)
  })
})
