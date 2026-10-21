import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * QR Code Share Store
 *
 * Coordinates the player phone bracket QR code modal:
 * - Controls modal visibility.
 * - Manages custom host/IP override if director wants to specify their venue Wi-Fi IP.
 */
export const useQrStore = defineStore('qr', () => {
  const isOpen = ref<boolean>(false)
  const customHost = ref<string>('')

  function openModal(): void {
    isOpen.value = true
  }

  function closeModal(): void {
    isOpen.value = false
  }

  function toggleModal(): void {
    isOpen.value = !isOpen.value
  }

  return {
    isOpen,
    customHost,
    openModal,
    closeModal,
    toggleModal,
  }
})
