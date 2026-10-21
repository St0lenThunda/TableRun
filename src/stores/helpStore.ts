/**
 * @file helpStore.ts
 * @description Pinia state management store for Help, Support, and Feedback modal.
 * Coordinates modal visibility, request categories, and tournament telemetry bundling.
 */

import { defineStore } from 'pinia';
import { ref } from 'vue';

/**
 * Designated support and feedback recipient email address.
 * Pre-filled into mailto links and automated diagnostic ticket headers.
 */
export const SUPPORT_EMAIL = 'antonio.moses79+tablerunsupport@gmail.com';

export type HelpCategory = 'SUGGESTION' | 'PROBLEM' | 'QUESTION';

export interface SupportTicket {
  id: string;
  category: HelpCategory;
  nameOrContact: string;
  subject: string;
  message: string;
  tournamentInfo?: Record<string, unknown> | null;
  createdAt: string;
}

export const useHelpStore = defineStore('help', () => {
  const isOpen = ref<boolean>(false);
  const selectedCategory = ref<HelpCategory>('SUGGESTION');

  /**
   * Opens the help and support modal with an optional pre-selected category.
   */
  function openModal(category: HelpCategory = 'SUGGESTION'): void {
    selectedCategory.value = category;
    isOpen.value = true;
  }

  /**
   * Closes the help and support modal.
   */
  function closeModal(): void {
    isOpen.value = false;
  }

  /**
   * Toggles the help and support modal visibility.
   */
  function toggleModal(category?: HelpCategory): void {
    if (category) {
      selectedCategory.value = category;
    }
    isOpen.value = !isOpen.value;
  }

  return {
    isOpen,
    selectedCategory,
    openModal,
    closeModal,
    toggleModal,
  };
});
