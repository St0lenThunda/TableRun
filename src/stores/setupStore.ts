/**
 * @file setupStore.ts
 * @description Pinia state management store for the Tournament Setup Modal.
 * Provides a centralized, Single Source of Truth (SSOT) for opening, closing,
 * and querying the setup modal from anywhere in the app (Landing Page,
 * Director Header, or Overflow Menu) without circular dependencies or prop-drilling.
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useSetupStore = defineStore('setup', () => {
  /** Reactive state indicating whether the Tournament Setup modal is visible */
  const isOpen = ref<boolean>(false)

  /**
   * Opens the Tournament Setup modal dialog.
   * Can be triggered from landing page hero CTAs or the top director bar.
   */
  function openModal(): void {
    isOpen.value = true
  }

  /**
   * Closes the Tournament Setup modal dialog.
   */
  function closeModal(): void {
    isOpen.value = false
  }

  /**
   * Toggles the open/close state of the modal.
   */
  function toggleModal(): void {
    isOpen.value = !isOpen.value
  }

  return {
    isOpen,
    openModal,
    closeModal,
    toggleModal,
  }
})
