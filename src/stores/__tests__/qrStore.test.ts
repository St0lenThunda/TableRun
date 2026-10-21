import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useQrStore } from '../qrStore'

describe('QR Share Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('initializes with modal closed and empty customHost', () => {
    const store = useQrStore()
    expect(store.isOpen).toBe(false)
    expect(store.customHost).toBe('')
  })

  it('opens and closes the QR share modal', () => {
    const store = useQrStore()

    store.openModal()
    expect(store.isOpen).toBe(true)

    store.closeModal()
    expect(store.isOpen).toBe(false)
  })

  it('toggles modal visibility', () => {
    const store = useQrStore()

    store.toggleModal()
    expect(store.isOpen).toBe(true)

    store.toggleModal()
    expect(store.isOpen).toBe(false)
  })
})
